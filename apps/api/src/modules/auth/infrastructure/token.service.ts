import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import type { JwtPayload } from '../domain/jwt-payload';
import {
  generateOpaqueToken,
  hashToken,
  newFamilyId,
  parseDurationToMs,
} from '../domain/password';

@Injectable()
export class TokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async issueAccessToken(payload: JwtPayload) {
    const accessTtl = this.config.get<string>('JWT_ACCESS_TTL', '15m');
    const accessToken = await this.jwt.signAsync(
      { ...payload },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: accessTtl as unknown as number,
      },
    );
    return {
      accessToken,
      expiresIn: Math.floor(parseDurationToMs(accessTtl) / 1000),
    };
  }

  async createRefreshToken(params: {
    userId: string;
    familyId?: string;
    userAgent?: string | null;
    ipAddress?: string | null;
  }) {
    const raw = generateOpaqueToken();
    const tokenHash = hashToken(raw);
    const refreshTtl = this.config.get<string>('JWT_REFRESH_TTL', '30d');
    const expiresAt = new Date(Date.now() + parseDurationToMs(refreshTtl));
    const familyId = params.familyId ?? newFamilyId();

    const created = await this.prisma.refreshToken.create({
      data: {
        userId: params.userId,
        tokenHash,
        familyId,
        expiresAt,
        userAgent: params.userAgent ?? null,
        ipAddress: params.ipAddress ?? null,
      },
    });

    return { id: created.id, refreshToken: raw, familyId, expiresAt };
  }

  async rotateRefreshToken(params: {
    refreshToken: string;
    userAgent?: string | null;
    ipAddress?: string | null;
  }) {
    const tokenHash = hashToken(params.refreshToken);
    const existing = await this.prisma.refreshToken.findFirst({
      where: { tokenHash },
      include: {
        user: {
          include: {
            roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
            officerProfile: true,
          },
        },
      },
    });

    if (!existing) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH',
        message: 'Sesión inválida',
      });
    }

    if (existing.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({
        code: 'REFRESH_REUSE',
        message: 'Se detectó reutilización de token. Sesión revocada por seguridad',
      });
    }

    if (existing.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException({
        code: 'REFRESH_EXPIRED',
        message: 'Sesión expirada',
      });
    }

    const user = existing.user;
    if (!user.isActive || user.deletedAt) {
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

    const next = await this.createRefreshToken({
      userId: user.id,
      familyId: existing.familyId,
      userAgent: params.userAgent,
      ipAddress: params.ipAddress,
    });

    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date(),
        replacedByTokenId: next.id,
      },
    });

    const access = await this.issueAccessToken({
      sub: user.id,
      orgId: user.organizationId,
      email: user.email,
      roles,
      permissions,
    });

    return {
      ...access,
      refreshToken: next.refreshToken,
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

  async revokeToken(refreshToken: string) {
    const tokenHash = hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
