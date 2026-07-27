import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OfficerStatus,
  type OfficerProfileInput,
  paginationSchema,
} from '@eventos-alfa/shared';
import { AuditService } from '../../../../infrastructure/audit/audit.service';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import type { AuthUser } from '../../../../common/types/auth-user';
import { AuthMailService } from '../../../auth/application/use-cases/auth-mail.service';
import { assertOfficerStatusTransition } from '../../domain/status-transitions';

@Injectable()
export class OfficersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly mail: AuthMailService,
  ) {}

  async createOrUpdateProfile(user: AuthUser, input: OfficerProfileInput) {
    const birthDate = new Date(input.birthDate);
    if (Number.isNaN(birthDate.getTime())) {
      throw new BadRequestException({
        code: 'INVALID_BIRTHDATE',
        message: 'Fecha de nacimiento inválida',
      });
    }

    const existing = await this.prisma.officerProfile.findUnique({
      where: { userId: user.id },
    });

    if (existing && existing.deletedAt) {
      throw new ConflictException({
        code: 'PROFILE_DELETED',
        message: 'Perfil eliminado',
      });
    }

    if (existing) {
      const updated = await this.prisma.officerProfile.update({
        where: { id: existing.id },
        data: {
          fullName: input.fullName,
          identification: input.identification,
          birthDate,
          email: input.email,
          phone: input.phone,
          address: input.address,
          bankName: input.bankName,
          bankAccountNumber: input.bankAccountNumber,
          sinpeNumber: input.sinpeNumber,
          emergencyContactName: input.emergencyContactName,
          emergencyContactPhone: input.emergencyContactPhone,
        },
      });
      await this.audit.log({
        organizationId: user.organizationId,
        actorId: user.id,
        entityType: 'OfficerProfile',
        entityId: updated.id,
        action: 'UPDATE_PROFILE',
      });
      return updated;
    }

    const dup = await this.prisma.officerProfile.findFirst({
      where: {
        organizationId: user.organizationId,
        identification: input.identification,
        deletedAt: null,
      },
    });
    if (dup) {
      throw new ConflictException({
        code: 'IDENTIFICATION_TAKEN',
        message: 'La identificación ya está registrada',
      });
    }

    const created = await this.prisma.officerProfile.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        fullName: input.fullName,
        identification: input.identification,
        birthDate,
        email: input.email,
        phone: input.phone,
        address: input.address,
        bankName: input.bankName,
        bankAccountNumber: input.bankAccountNumber,
        sinpeNumber: input.sinpeNumber,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
        status: OfficerStatus.PENDING,
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: OfficerStatus.PENDING,
            reason: 'Registro inicial de perfil',
            changedById: user.id,
          },
        },
      },
    });

    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'OfficerProfile',
      entityId: created.id,
      action: 'CREATE_PROFILE',
    });
    return created;
  }

  async list(orgId: string, query: { page?: number | string; limit?: number | string; status?: string; q?: string }) {
    const { page, limit } = paginationSchema.parse(query);
    const where = {
      organizationId: orgId,
      deletedAt: null,
      ...(query.status ? { status: query.status as OfficerStatus } : {}),
      ...(query.q
        ? {
            OR: [
              { fullName: { contains: query.q, mode: 'insensitive' as const } },
              { identification: { contains: query.q, mode: 'insensitive' as const } },
              { email: { contains: query.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.officerProfile.count({ where }),
      this.prisma.officerProfile.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  async getById(orgId: string, id: string) {
    const profile = await this.prisma.officerProfile.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
      include: {
        documents: { where: { deletedAt: null } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'OFFICER_NOT_FOUND',
        message: 'Oficial no encontrado',
      });
    }
    return profile;
  }

  async getMe(userId: string) {
    return this.prisma.officerProfile.findFirst({
      where: { userId, deletedAt: null },
      include: { documents: { where: { deletedAt: null } } },
    });
  }

  async changeStatus(
    actor: AuthUser,
    officerId: string,
    input: { status: OfficerStatus; reason: string; notes?: string },
  ) {
    const officer = await this.prisma.officerProfile.findFirst({
      where: { id: officerId, organizationId: actor.organizationId, deletedAt: null },
    });
    if (!officer) {
      throw new NotFoundException({
        code: 'OFFICER_NOT_FOUND',
        message: 'Oficial no encontrado',
      });
    }
    assertOfficerStatusTransition(officer.status as OfficerStatus, input.status);

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.officerProfile.update({
        where: { id: officer.id },
        data: { status: input.status },
      });
      await tx.officerStatusHistory.create({
        data: {
          officerId: officer.id,
          fromStatus: officer.status,
          toStatus: input.status,
          reason: input.reason,
          notes: input.notes,
          changedById: actor.id,
        },
      });
      return next;
    });

    await this.audit.log({
      organizationId: actor.organizationId,
      actorId: actor.id,
      entityType: 'OfficerProfile',
      entityId: officer.id,
      action: 'CHANGE_STATUS',
      before: { status: officer.status },
      after: { status: input.status, reason: input.reason },
    });

    if (
      input.status === OfficerStatus.APPROVED ||
      input.status === OfficerStatus.REJECTED
    ) {
      await this.mail.sendOfficerStatusMail(
        {
          id: officer.userId,
          organizationId: officer.organizationId,
          fullName: officer.fullName,
        },
        input.status === OfficerStatus.APPROVED,
      );
    }

    return updated;
  }

  async listDocuments(orgId: string, officerId: string) {
    await this.getById(orgId, officerId);
    return this.prisma.officerDocument.findMany({
      where: { officerId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async dossier(orgId: string, officerId: string) {
    const officer = await this.prisma.officerProfile.findFirst({
      where: { id: officerId, organizationId: orgId, deletedAt: null },
      include: {
        documents: { where: { deletedAt: null } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
        notes: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } },
        incidents: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } },
        applications: {
          include: { event: true },
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
      },
    });
    if (!officer) {
      throw new NotFoundException({
        code: 'OFFICER_NOT_FOUND',
        message: 'Oficial no encontrado',
      });
    }
    const counts = {
      documents: officer.documents.length,
      events: officer.applications.length,
      notes: officer.notes.length,
      incidents: officer.incidents.length,
      attendance: officer.attendanceCount,
      absences: officer.absenceCount,
      cancellations: officer.cancellationCount,
    };
    return { ...officer, counts };
  }
}
