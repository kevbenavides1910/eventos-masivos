import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SystemRole } from '@eventos-alfa/shared';
import type { RegisterInput, LoginInput } from '@eventos-alfa/shared';
import { AuditService } from '../../../../infrastructure/audit/audit.service';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import { hashPassword, verifyPassword, generateOpaqueToken, hashToken } from '../../domain/password';
import { TokenService } from '../../infrastructure/token.service';
import { AuthMailService } from './auth-mail.service';

@Injectable()
export class RegisterUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly mail: AuthMailService,
  ) {}

  async execute(
    input: RegisterInput,
    meta?: { userAgent?: string; ipAddress?: string },
  ) {
    const orgSlug = this.config.get<string>('DEFAULT_ORG_SLUG', 'eventos-alfa');
    const org = await this.prisma.organization.findFirst({
      where: { slug: orgSlug, deletedAt: null },
    });
    if (!org) {
      throw new ConflictException({
        code: 'ORG_MISSING',
        message: 'Organización no configurada',
      });
    }

    const existing = await this.prisma.user.findFirst({
      where: { organizationId: org.id, email: input.email.toLowerCase(), deletedAt: null },
    });
    if (existing) {
      throw new ConflictException({
        code: 'EMAIL_TAKEN',
        message: 'El correo ya está registrado',
      });
    }

    const officerRole = await this.prisma.role.findFirst({
      where: { organizationId: org.id, code: SystemRole.OFFICER },
    });
    if (!officerRole) {
      throw new ConflictException({
        code: 'ROLE_MISSING',
        message: 'Rol de oficial no configurado',
      });
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.prisma.user.create({
      data: {
        organizationId: org.id,
        email: input.email.toLowerCase(),
        passwordHash,
        fullName: input.fullName,
        phone: input.phone,
        roles: { create: [{ roleId: officerRole.id }] },
      },
    });

    const verifyRaw = generateOpaqueToken(32);
    await this.prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(verifyRaw),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    await this.audit.log({
      organizationId: org.id,
      actorId: user.id,
      entityType: 'User',
      entityId: user.id,
      action: 'REGISTER',
      after: { email: user.email },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    await this.mail.sendRegisterReceived({
      id: user.id,
      organizationId: org.id,
      email: user.email,
      fullName: user.fullName,
    });
    await this.mail.sendVerification(
      {
        id: user.id,
        organizationId: org.id,
        email: user.email,
        fullName: user.fullName,
      },
      verifyRaw,
    );

    const roles = [SystemRole.OFFICER];
    const permissions = officerRole
      ? (
          await this.prisma.rolePermission.findMany({
            where: { roleId: officerRole.id },
            include: { permission: true },
          })
        ).map((rp) => rp.permission.code)
      : [];

    const access = await this.tokens.issueAccessToken({
      sub: user.id,
      orgId: org.id,
      email: user.email,
      roles,
      permissions,
    });
    const refresh = await this.tokens.createRefreshToken({
      userId: user.id,
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    });

    return {
      ...access,
      refreshToken: refresh.refreshToken,
      verificationToken: process.env.NODE_ENV === 'development' ? verifyRaw : undefined,
      user: {
        id: user.id,
        organizationId: org.id,
        email: user.email,
        fullName: user.fullName,
        emailVerified: false,
        roles,
        permissions,
        officerProfileId: null,
      },
    };
  }
}

@Injectable()
export class LoginUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly config: ConfigService,
  ) {}

  async execute(
    input: LoginInput,
    meta?: { userAgent?: string; ipAddress?: string },
  ) {
    const orgSlug = this.config.get<string>('DEFAULT_ORG_SLUG', 'eventos-alfa');
    const user = await this.prisma.user.findFirst({
      where: {
        email: input.email.toLowerCase(),
        deletedAt: null,
        organization: { slug: orgSlug, deletedAt: null },
      },
      include: {
        roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
        officerProfile: true,
      },
    });

    if (!user || !(await verifyPassword(user.passwordHash, input.password))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Correo o contraseña incorrectos',
      });
    }
    if (!user.isActive) {
      throw new UnauthorizedException({
        code: 'USER_INACTIVE',
        message: 'Usuario inactivo',
      });
    }

    const roles = user.roles.map((ur) => ur.role.code);
    const permissions = [
      ...new Set(
        user.roles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.code)),
      ),
    ];

    const access = await this.tokens.issueAccessToken({
      sub: user.id,
      orgId: user.organizationId,
      email: user.email,
      roles,
      permissions,
    });
    const refresh = await this.tokens.createRefreshToken({
      userId: user.id,
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    });

    return {
      ...access,
      refreshToken: refresh.refreshToken,
      user: {
        id: user.id,
        organizationId: user.organizationId,
        email: user.email,
        fullName: user.fullName,
        emailVerified: Boolean(user.emailVerifiedAt),
        roles,
        permissions,
        officerProfileId: user.officerProfile?.id ?? null,
      },
    };
  }
}
