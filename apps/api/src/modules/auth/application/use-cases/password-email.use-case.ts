import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../../domain/password';
import { TokenService } from '../../infrastructure/token.service';
import { AuthMailService } from './auth-mail.service';

@Injectable()
export class PasswordFlowsUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly mail: AuthMailService,
  ) {}

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
    });
    if (!user) {
      return { ok: true };
    }
    const raw = generateOpaqueToken(32);
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    await this.mail.sendPasswordReset(
      {
        id: user.id,
        organizationId: user.organizationId,
        email: user.email,
        fullName: user.fullName,
      },
      raw,
    );
    return {
      ok: true,
      resetToken: process.env.NODE_ENV === 'development' ? raw : undefined,
    };
  }

  async resetPassword(token: string, password: string) {
    const tokenHash = hashToken(token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });
    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException({
        code: 'INVALID_RESET_TOKEN',
        message: 'Token de restablecimiento inválido o expirado',
      });
    }
    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);
    await this.tokens.revokeAllForUser(record.userId);
    return { ok: true };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !(await verifyPassword(user.passwordHash, currentPassword))) {
      throw new UnauthorizedException({
        code: 'INVALID_PASSWORD',
        message: 'Contraseña actual incorrecta',
      });
    }
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
    await this.tokens.revokeAllForUser(userId);
    return { ok: true };
  }
}

@Injectable()
export class EmailVerificationUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: AuthMailService,
  ) {}

  async verify(token: string) {
    const tokenHash = hashToken(token);
    const record = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
    });
    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException({
        code: 'INVALID_VERIFY_TOKEN',
        message: 'Token de verificación inválido o expirado',
      });
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      }),
      this.prisma.emailVerificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);
    return { ok: true };
  }

  async resend(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException({ code: 'USER_NOT_FOUND', message: 'Usuario no encontrado' });
    }
    if (user.emailVerifiedAt) {
      return { ok: true, alreadyVerified: true };
    }
    const raw = generateOpaqueToken(32);
    await this.prisma.emailVerificationToken.create({
      data: {
        userId,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    await this.mail.sendVerification(
      {
        id: user.id,
        organizationId: user.organizationId,
        email: user.email,
        fullName: user.fullName,
      },
      raw,
    );
    return {
      ok: true,
      verificationToken: process.env.NODE_ENV === 'development' ? raw : undefined,
    };
  }
}
