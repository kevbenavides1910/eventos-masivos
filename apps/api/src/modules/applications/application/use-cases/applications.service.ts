import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import {
  ApplicationStatus,
  EventStatus,
  OfficerStatus,
  paginationSchema,
} from '@eventos-alfa/shared';
import type { Queue } from 'bullmq';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../../../infrastructure/audit/audit.service';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import type { AuthUser } from '../../../../common/types/auth-user';
import {
  assertCanApply,
  decideApplicationStatus,
  decidePromotionStatus,
} from '../../domain/cupos';
import {
  NOTIFICATION_QUEUE,
  REMINDER_QUEUE,
} from '../../../notifications/infrastructure/queue.constants';

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @InjectQueue(NOTIFICATION_QUEUE) private readonly notificationQueue: Queue,
    @InjectQueue(REMINDER_QUEUE) private readonly reminderQueue: Queue,
  ) {}

  async apply(user: AuthUser, eventId: string, notes?: string) {
    if (!user.officerProfileId) {
      throw new BadRequestException({
        code: 'NO_PROFILE',
        message: 'Debes completar tu perfil de oficial',
      });
    }

    const officer = await this.prisma.officerProfile.findFirst({
      where: { id: user.officerProfileId, deletedAt: null },
    });
    if (!officer) {
      throw new NotFoundException({
        code: 'OFFICER_NOT_FOUND',
        message: 'Perfil de oficial no encontrado',
      });
    }

    const gate = assertCanApply({
      officerStatus: officer.status as OfficerStatus,
      emailVerified: user.emailVerified,
    });
    if (!gate.ok) {
      throw new ForbiddenException({ code: gate.code, message: gate.message });
    }

    const application = await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;

        const event = await tx.event.findFirst({
          where: {
            id: eventId,
            organizationId: user.organizationId,
            deletedAt: null,
          },
        });
        if (!event || event.status !== EventStatus.ACTIVE) {
          throw new BadRequestException({
            code: 'EVENT_NOT_ACTIVE',
            message: 'El evento no está disponible para postulaciones',
          });
        }

        const existing = await tx.eventApplication.findUnique({
          where: {
            eventId_officerId: { eventId, officerId: officer.id },
          },
        });
        if (existing && existing.status !== ApplicationStatus.CANCELLED) {
          throw new ConflictException({
            code: 'ALREADY_APPLIED',
            message: 'Ya tienes una postulación para este evento',
          });
        }

        const confirmedCount = await tx.eventApplication.count({
          where: { eventId, status: ApplicationStatus.CONFIRMED },
        });

        const lastWaitlisted = await tx.eventApplication.findFirst({
          where: { eventId, status: ApplicationStatus.WAITLISTED },
          orderBy: { waitlistPosition: 'desc' },
        });
        const nextWaitlistPosition = (lastWaitlisted?.waitlistPosition ?? 0) + 1;

        const decision = decideApplicationStatus({
          confirmedCount,
          requiredOfficers: event.requiredOfficers,
          autoApprove: event.autoApproveApplications,
          nextWaitlistPosition,
        });

        if (existing) {
          return tx.eventApplication.update({
            where: { id: existing.id },
            data: {
              status: decision.status,
              waitlistPosition: decision.waitlistPosition,
              notes: notes ?? null,
              cancelledAt: null,
              decisionNotes: null,
              decidedAt: null,
            },
          });
        }

        return tx.eventApplication.create({
          data: {
            eventId,
            officerId: officer.id,
            status: decision.status,
            waitlistPosition: decision.waitlistPosition,
            notes: notes ?? null,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (application.status === ApplicationStatus.CONFIRMED) {
      await this.scheduleReminders(application.id, eventId);
      await this.notificationQueue.add('event-confirmed', {
        applicationId: application.id,
        userId: user.id,
        organizationId: user.organizationId,
      });
    }

    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'EventApplication',
      entityId: application.id,
      action: 'APPLY',
      after: { status: application.status },
    });

    return application;
  }

  async cancel(user: AuthUser, applicationId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const app = await tx.eventApplication.findFirst({
        where: { id: applicationId },
        include: { event: true, officer: true },
      });
      if (!app || app.event.organizationId !== user.organizationId) {
        throw new NotFoundException({
          code: 'APPLICATION_NOT_FOUND',
          message: 'Postulación no encontrada',
        });
      }

      const isOwner = app.officer.userId === user.id;
      const isStaff = user.permissions.includes('applications:confirm');
      if (!isOwner && !isStaff) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'No puedes cancelar esta postulación',
        });
      }

      if (
        app.status === ApplicationStatus.CANCELLED ||
        app.status === ApplicationStatus.ATTENDED ||
        app.status === ApplicationStatus.NO_SHOW
      ) {
        throw new BadRequestException({
          code: 'INVALID_STATUS',
          message: 'La postulación no se puede cancelar',
        });
      }

      const wasConfirmed = app.status === ApplicationStatus.CONFIRMED;

      const cancelled = await tx.eventApplication.update({
        where: { id: app.id },
        data: {
          status: ApplicationStatus.CANCELLED,
          cancelledAt: new Date(),
          waitlistPosition: null,
        },
      });

      await tx.officerProfile.update({
        where: { id: app.officerId },
        data: { cancellationCount: { increment: 1 } },
      });

      let promoted = null;
      if (wasConfirmed) {
        await tx.$executeRaw`SELECT id FROM "Event" WHERE id = ${app.eventId} FOR UPDATE`;
        const next = await tx.eventApplication.findFirst({
          where: { eventId: app.eventId, status: ApplicationStatus.WAITLISTED },
          orderBy: { waitlistPosition: 'asc' },
        });
        if (next) {
          const newStatus = decidePromotionStatus(app.event.autoApproveApplications);
          promoted = await tx.eventApplication.update({
            where: { id: next.id },
            data: {
              status: newStatus,
              waitlistPosition: null,
              decidedAt: new Date(),
            },
            include: { officer: true },
          });
          await this.repackWaitlist(tx, app.eventId);
        }
      }

      return { cancelled, promoted, eventId: app.eventId };
    });

    await this.cancelReminders(applicationId);

    if (result.promoted?.status === ApplicationStatus.CONFIRMED) {
      await this.scheduleReminders(result.promoted.id, result.eventId);
      await this.notificationQueue.add('event-confirmed', {
        applicationId: result.promoted.id,
        userId: result.promoted.officer.userId,
        organizationId: user.organizationId,
      });
    }

    return result.cancelled;
  }

  async confirm(user: AuthUser, applicationId: string, notes?: string) {
    return this.decide(user, applicationId, ApplicationStatus.CONFIRMED, notes);
  }

  async confirmBackup(user: AuthUser, applicationId: string, notes?: string) {
    return this.decide(user, applicationId, ApplicationStatus.CONFIRMED_BACKUP, notes);
  }

  async reject(user: AuthUser, applicationId: string, notes?: string) {
    return this.decide(user, applicationId, ApplicationStatus.REJECTED, notes);
  }

  /** Asigna un oficial aprobado al evento como titular o backup (desde el detalle del evento). */
  async assignOfficer(
    user: AuthUser,
    eventId: string,
    input: { officerId: string; role: 'TITULAR' | 'BACKUP'; notes?: string },
  ) {
    const targetStatus =
      input.role === 'TITULAR'
        ? ApplicationStatus.CONFIRMED
        : ApplicationStatus.CONFIRMED_BACKUP;

    const officer = await this.prisma.officerProfile.findFirst({
      where: {
        id: input.officerId,
        organizationId: user.organizationId,
        deletedAt: null,
        status: OfficerStatus.APPROVED,
      },
    });
    if (!officer) {
      throw new BadRequestException({
        code: 'OFFICER_NOT_AVAILABLE',
        message: 'Solo puedes asignar oficiales con estado Aprobado',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
      const event = await tx.event.findFirst({
        where: {
          id: eventId,
          organizationId: user.organizationId,
          deletedAt: null,
        },
      });
      if (!event || event.status !== EventStatus.ACTIVE) {
        throw new BadRequestException({
          code: 'EVENT_NOT_ACTIVE',
          message: 'El evento no está activo',
        });
      }

      if (targetStatus === ApplicationStatus.CONFIRMED) {
        const confirmedCount = await tx.eventApplication.count({
          where: { eventId, status: ApplicationStatus.CONFIRMED },
        });
        if (confirmedCount >= event.requiredOfficers) {
          throw new ConflictException({
            code: 'NO_SLOTS',
            message: 'No hay cupos titulares disponibles',
          });
        }
      }

      const existing = await tx.eventApplication.findUnique({
        where: { eventId_officerId: { eventId, officerId: officer.id } },
      });

      if (existing?.status === targetStatus) {
        throw new BadRequestException({
          code: 'ALREADY_ASSIGNED',
          message:
            targetStatus === ApplicationStatus.CONFIRMED
              ? 'El oficial ya es titular en este evento'
              : 'El oficial ya es backup en este evento',
        });
      }

      if (existing) {
        return tx.eventApplication.update({
          where: { id: existing.id },
          data: {
            status: targetStatus,
            waitlistPosition: null,
            decisionNotes: input.notes ?? null,
            decidedAt: new Date(),
            cancelledAt: null,
          },
          include: { officer: true, event: true },
        });
      }

      return tx.eventApplication.create({
        data: {
          eventId,
          officerId: officer.id,
          status: targetStatus,
          notes: input.notes ?? 'Asignación manual desde evento',
          decisionNotes: input.notes ?? null,
          decidedAt: new Date(),
        },
        include: { officer: true, event: true },
      });
    });

    if (targetStatus === ApplicationStatus.CONFIRMED) {
      await this.scheduleReminders(updated.id, updated.eventId);
    }
    await this.enqueueAssignmentEmail(user.organizationId, updated, input.role);

    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'EventApplication',
      entityId: updated.id,
      action: input.role === 'TITULAR' ? 'ASSIGN_TITULAR' : 'ASSIGN_BACKUP',
      after: { officerId: officer.id, status: targetStatus },
    });

    return updated;
  }

  private async decide(
    user: AuthUser,
    applicationId: string,
    status:
      | typeof ApplicationStatus.CONFIRMED
      | typeof ApplicationStatus.CONFIRMED_BACKUP
      | typeof ApplicationStatus.REJECTED,
    notes?: string,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const app = await tx.eventApplication.findFirst({
        where: { id: applicationId },
        include: { event: true, officer: true },
      });
      if (!app || app.event.organizationId !== user.organizationId) {
        throw new NotFoundException({
          code: 'APPLICATION_NOT_FOUND',
          message: 'Postulación no encontrada',
        });
      }
      if (
        app.status !== ApplicationStatus.PENDING &&
        app.status !== ApplicationStatus.WAITLISTED
      ) {
        const labels: Record<string, string> = {
          CONFIRMED: 'ya es titular confirmado',
          CONFIRMED_BACKUP: 'ya es backup confirmado',
          REJECTED: 'ya fue rechazada',
          CANCELLED: 'fue cancelada',
          ATTENDED: 'ya marcó asistencia',
          NO_SHOW: 'quedó como no asistió',
        };
        const detail = labels[app.status] ?? `tiene estado ${app.status}`;
        throw new BadRequestException({
          code: 'INVALID_STATUS',
          message: `No se puede decidir esta postulación porque ${detail}. Solo pendientes o lista de espera.`,
        });
      }

      if (status === ApplicationStatus.CONFIRMED) {
        await tx.$executeRaw`SELECT id FROM "Event" WHERE id = ${app.eventId} FOR UPDATE`;
        const confirmedCount = await tx.eventApplication.count({
          where: { eventId: app.eventId, status: ApplicationStatus.CONFIRMED },
        });
        if (confirmedCount >= app.event.requiredOfficers) {
          throw new ConflictException({
            code: 'NO_SLOTS',
            message: 'No hay cupos titulares disponibles',
          });
        }
      }

      return tx.eventApplication.update({
        where: { id: app.id },
        data: {
          status,
          waitlistPosition: null,
          decisionNotes: notes ?? null,
          decidedAt: new Date(),
        },
        include: { officer: true, event: true },
      });
    });

    if (status === ApplicationStatus.CONFIRMED) {
      await this.scheduleReminders(updated.id, updated.eventId);
      await this.enqueueAssignmentEmail(user.organizationId, updated, 'TITULAR');
    } else if (status === ApplicationStatus.CONFIRMED_BACKUP) {
      await this.enqueueAssignmentEmail(user.organizationId, updated, 'BACKUP');
    }

    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'EventApplication',
      entityId: applicationId,
      action:
        status === ApplicationStatus.CONFIRMED
          ? 'CONFIRM_TITULAR'
          : status === ApplicationStatus.CONFIRMED_BACKUP
            ? 'CONFIRM_BACKUP'
            : 'REJECT',
    });

    return updated;
  }

  private async enqueueAssignmentEmail(
    organizationId: string,
    app: {
      id: string;
      officer: { userId: string; fullName: string; email: string };
      event: { id: string; name: string; date: Date; startTime: Date; placeName: string };
    },
    role: 'TITULAR' | 'BACKUP',
  ) {
    await this.notificationQueue.add('event-confirmed', {
      applicationId: app.id,
      userId: app.officer.userId,
      organizationId,
      role,
      eventName: app.event.name,
      eventDate: app.event.date,
      eventStartTime: app.event.startTime,
      placeName: app.event.placeName,
      officerName: app.officer.fullName,
    });
  }

  async markAttendance(
    user: AuthUser,
    applicationId: string,
    status: typeof ApplicationStatus.ATTENDED | typeof ApplicationStatus.NO_SHOW,
    notes?: string,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const app = await tx.eventApplication.findFirst({
        where: { id: applicationId },
        include: { event: true },
      });
      if (!app || app.event.organizationId !== user.organizationId) {
        throw new NotFoundException({
          code: 'APPLICATION_NOT_FOUND',
          message: 'Postulación no encontrada',
        });
      }
      if (app.status !== ApplicationStatus.CONFIRMED && app.status !== ApplicationStatus.ATTENDED) {
        throw new BadRequestException({
          code: 'INVALID_STATUS',
          message: 'Solo postulaciones confirmadas pueden marcar asistencia',
        });
      }

      const next = await tx.eventApplication.update({
        where: { id: app.id },
        data: {
          status,
          decisionNotes: notes ?? app.decisionNotes,
        },
      });

      if (status === ApplicationStatus.ATTENDED) {
        await tx.officerProfile.update({
          where: { id: app.officerId },
          data: { attendanceCount: { increment: 1 } },
        });
      } else {
        await tx.officerProfile.update({
          where: { id: app.officerId },
          data: { absenceCount: { increment: 1 } },
        });
      }
      return next;
    });

    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'EventApplication',
      entityId: applicationId,
      action: 'MARK_ATTENDANCE',
      after: { status },
    });

    return updated;
  }

  async list(
    orgId: string,
    query: {
      page?: number | string;
      limit?: number | string;
      eventId?: string;
      status?: string;
      officerId?: string;
    },
  ) {
    const { page, limit } = paginationSchema.parse(query);
    const where: Prisma.EventApplicationWhereInput = {
      event: { organizationId: orgId, deletedAt: null },
      ...(query.eventId ? { eventId: query.eventId } : {}),
      ...(query.status ? { status: query.status as ApplicationStatus } : {}),
      ...(query.officerId ? { officerId: query.officerId } : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.eventApplication.count({ where }),
      this.prisma.eventApplication.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          officer: { select: { id: true, fullName: true, identification: true, status: true } },
          event: { select: { id: true, name: true, date: true, startTime: true } },
        },
      }),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  private async repackWaitlist(
    tx: Prisma.TransactionClient,
    eventId: string,
  ) {
    const waitlisted = await tx.eventApplication.findMany({
      where: { eventId, status: ApplicationStatus.WAITLISTED },
      orderBy: { waitlistPosition: 'asc' },
    });
    for (let i = 0; i < waitlisted.length; i++) {
      const item = waitlisted[i];
      if (!item) continue;
      await tx.eventApplication.update({
        where: { id: item.id },
        data: { waitlistPosition: i + 1 },
      });
    }
  }

  private async scheduleReminders(applicationId: string, eventId: string) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) return;
    const start = event.startTime.getTime();
    const now = Date.now();
    const offsets = [
      { name: 'REMINDER_8D', ms: 8 * 24 * 60 * 60 * 1000 },
      { name: 'REMINDER_3D', ms: 3 * 24 * 60 * 60 * 1000 },
      { name: 'REMINDER_24H', ms: 24 * 60 * 60 * 1000 },
      { name: 'REMINDER_2H', ms: 2 * 60 * 60 * 1000 },
    ];
    for (const offset of offsets) {
      const delay = start - offset.ms - now;
      if (delay > 0) {
        await this.reminderQueue.add(
          offset.name,
          { applicationId, type: offset.name },
          { delay, jobId: `${applicationId}:${offset.name}`, removeOnComplete: true },
        );
      }
    }
  }

  private async cancelReminders(applicationId: string) {
    const types = ['REMINDER_8D', 'REMINDER_3D', 'REMINDER_24H', 'REMINDER_2H'];
    for (const type of types) {
      try {
        const job = await this.reminderQueue.getJob(`${applicationId}:${type}`);
        if (job) await job.remove();
      } catch {
        // ignore missing jobs
      }
    }
  }
}
