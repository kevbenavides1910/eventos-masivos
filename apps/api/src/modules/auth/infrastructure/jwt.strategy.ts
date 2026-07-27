import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import type { AuthUser } from '../../../common/types/auth-user';
import type { JwtPayload } from '../domain/jwt-payload';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null, isActive: true },
      include: { officerProfile: { select: { id: true } } },
    });
    if (!user) {
      return {
        id: payload.sub,
        organizationId: payload.orgId,
        email: payload.email,
        fullName: '',
        emailVerified: false,
        roles: payload.roles,
        permissions: payload.permissions,
        officerProfileId: null,
      };
    }
    return {
      id: user.id,
      organizationId: user.organizationId,
      email: user.email,
      fullName: user.fullName,
      emailVerified: Boolean(user.emailVerifiedAt),
      roles: payload.roles,
      permissions: payload.permissions,
      officerProfileId: user.officerProfile?.id ?? null,
    };
  }
}
