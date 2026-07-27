import { Injectable } from '@nestjs/common';
import { paginationSchema } from '@eventos-alfa/shared';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    orgId: string,
    query: {
      page?: number | string;
      limit?: number | string;
      entityType?: string;
      entityId?: string;
    },
  ) {
    const { page, limit } = paginationSchema.parse(query);
    const where = {
      organizationId: orgId,
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.entityId ? { entityId: query.entityId } : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, fullName: true, email: true } },
        },
      }),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }
}
