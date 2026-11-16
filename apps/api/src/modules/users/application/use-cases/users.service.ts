import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { paginationSchema, SystemRole } from '@eventos-alfa/shared';
import { AuditService } from '../../../../infrastructure/audit/audit.service';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import type { AuthUser } from '../../../../common/types/auth-user';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    orgId: string,
    query: {
      page?: number | string;
      limit?: number | string;
      q?: string;
      role?: string;
    },
  ) {
    const { page, limit } = paginationSchema.parse(query);
    const q = query.q?.trim();
    const role = query.role?.trim();
    const where = {
      organizationId: orgId,
      deletedAt: null,
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' as const } },
              { email: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
      ...(role
        ? {
            roles: {
              some: { role: { code: role } },
            },
          }
        : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          isActive: true,
          emailVerifiedAt: true,
          createdAt: true,
          roles: { include: { role: { select: { id: true, code: true, name: true } } } },
        },
      }),
    ]);
    return {
      data: data.map((u) => ({
        ...u,
        roles: u.roles.map((r) => r.role),
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  async assignRoles(actor: AuthUser, userId: string, roleCodes: string[]) {
    if (!actor.roles.includes(SystemRole.ADMIN)) {
      throw new BadRequestException({
        code: 'ADMIN_ONLY',
        message: 'Solo administradores pueden asignar roles',
      });
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, organizationId: actor.organizationId, deletedAt: null },
    });
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'Usuario no encontrado',
      });
    }

    const roles = await this.prisma.role.findMany({
      where: {
        organizationId: actor.organizationId,
        code: { in: roleCodes },
      },
    });
    if (roles.length !== roleCodes.length) {
      throw new BadRequestException({
        code: 'INVALID_ROLES',
        message: 'Uno o más roles no existen',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId } });
      await tx.userRole.createMany({
        data: roles.map((r) => ({ userId, roleId: r.id })),
      });
    });

    await this.audit.log({
      organizationId: actor.organizationId,
      actorId: actor.id,
      entityType: 'User',
      entityId: userId,
      action: 'ASSIGN_ROLES',
      after: { roleCodes },
    });

    return this.list(actor.organizationId, { page: 1, limit: 1 }).then(async () => {
      const updated = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { roles: { include: { role: true } } },
      });
      return updated;
    });
  }

  async listRoles(orgId: string) {
    return this.prisma.role.findMany({
      where: { organizationId: orgId },
      include: {
        permissions: { include: { permission: true } },
      },
      orderBy: { code: 'asc' },
    });
  }

  /** Staff eligible as event supervisors (supervisor / recruiter / admin). */
  async listSupervisors(orgId: string) {
    const users = await this.prisma.user.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        isActive: true,
        roles: {
          some: {
            role: {
              code: {
                in: [SystemRole.SUPERVISOR, SystemRole.RECRUITER, SystemRole.ADMIN],
              },
            },
          },
        },
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        roles: { include: { role: { select: { code: true, name: true } } } },
      },
      orderBy: { fullName: 'asc' },
    });
    return users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      roles: u.roles.map((r) => r.role),
    }));
  }
}
