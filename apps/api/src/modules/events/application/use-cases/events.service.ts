import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EventStatus,
  type CreateEventInput,
  type UpdateEventInput,
  paginationSchema,
} from '@eventos-alfa/shared';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../../../infrastructure/audit/audit.service';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import type { AuthUser } from '../../../../common/types/auth-user';

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private parseDates(input: { date: string; startTime: string; endTime: string }) {
    const date = new Date(input.date);
    const startTime = new Date(input.startTime);
    const endTime = new Date(input.endTime);
    if ([date, startTime, endTime].some((d) => Number.isNaN(d.getTime()))) {
      throw new BadRequestException({
        code: 'INVALID_DATES',
        message: 'Fechas u horas inválidas',
      });
    }
    if (endTime <= startTime) {
      throw new BadRequestException({
        code: 'INVALID_TIME_RANGE',
        message: 'La hora de fin debe ser posterior al inicio',
      });
    }
    return { date, startTime, endTime };
  }

  async create(user: AuthUser, input: CreateEventInput) {
    const { date, startTime, endTime } = this.parseDates(input);
    const event = await this.prisma.event.create({
      data: {
        organizationId: user.organizationId,
        name: input.name,
        description: input.description,
        date,
        startTime,
        endTime,
        placeName: input.placeName,
        address: input.address,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        requiredOfficers: input.requiredOfficers,
        uniformType: input.uniformType,
        paymentAmount: input.paymentAmount,
        observations: input.observations,
        autoApproveApplications: input.autoApproveApplications,
        coverImageKey: input.coverImageKey ?? null,
        status: input.status,
        supervisors: input.supervisorIds?.length
          ? { create: input.supervisorIds.map((userId) => ({ userId })) }
          : undefined,
      },
      include: { supervisors: true },
    });
    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'Event',
      entityId: event.id,
      action: 'CREATE',
      after: { name: event.name, status: event.status },
    });
    return event;
  }

  async update(user: AuthUser, id: string, input: UpdateEventInput) {
    const existing = await this.findOwned(user.organizationId, id);
    const dates =
      input.date || input.startTime || input.endTime
        ? this.parseDates({
            date: input.date ?? existing.date.toISOString(),
            startTime: input.startTime ?? existing.startTime.toISOString(),
            endTime: input.endTime ?? existing.endTime.toISOString(),
          })
        : null;

    const event = await this.prisma.$transaction(async (tx) => {
      if (input.supervisorIds) {
        await tx.eventSupervisor.deleteMany({ where: { eventId: id } });
        if (input.supervisorIds.length) {
          await tx.eventSupervisor.createMany({
            data: input.supervisorIds.map((userId) => ({ eventId: id, userId })),
          });
        }
      }
      return tx.event.update({
        where: { id },
        data: {
          name: input.name,
          description: input.description,
          ...(dates ?? {}),
          placeName: input.placeName,
          address: input.address,
          latitude: input.latitude === undefined ? undefined : input.latitude,
          longitude: input.longitude === undefined ? undefined : input.longitude,
          requiredOfficers: input.requiredOfficers,
          uniformType: input.uniformType,
          paymentAmount: input.paymentAmount,
          observations: input.observations,
          autoApproveApplications: input.autoApproveApplications,
          coverImageKey: input.coverImageKey,
          status: input.status,
        },
        include: { supervisors: true },
      });
    });

    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'Event',
      entityId: id,
      action: 'UPDATE',
    });
    return event;
  }

  async list(orgId: string, query: { page?: number | string; limit?: number | string; status?: string }) {
    const { page, limit } = paginationSchema.parse(query);
    const where: Prisma.EventWhereInput = {
      organizationId: orgId,
      deletedAt: null,
      ...(query.status ? { status: query.status as EventStatus } : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.event.count({ where }),
      this.prisma.event.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { date: 'asc' },
        include: {
          applications: {
            where: { status: 'CONFIRMED' },
            select: { id: true },
          },
        },
      }),
    ]);
    return {
      data: data.map((event) => {
        const confirmedCount = event.applications.length;
        const { applications: _apps, ...rest } = event;
        return {
          ...rest,
          confirmedCount,
          slotsLeft: Math.max(0, event.requiredOfficers - confirmedCount),
        };
      }),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  async get(orgId: string, id: string) {
    const event = await this.prisma.event.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
      include: {
        supervisors: {
          include: { user: { select: { id: true, fullName: true, email: true } } },
        },
        applications: {
          include: {
            officer: {
              select: {
                id: true,
                fullName: true,
                email: true,
                phone: true,
                identification: true,
                status: true,
              },
            },
          },
          orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });
    if (!event) {
      throw new NotFoundException({
        code: 'EVENT_NOT_FOUND',
        message: 'Evento no encontrado',
      });
    }
    const titulares = event.applications.filter((a) => a.status === 'CONFIRMED');
    const backups = event.applications.filter((a) => a.status === 'CONFIRMED_BACKUP');
    const pending = event.applications.filter(
      (a) => a.status === 'PENDING' || a.status === 'WAITLISTED',
    );
    const confirmedCount = titulares.length;
    return {
      ...event,
      confirmedCount,
      backupCount: backups.length,
      slotsLeft: Math.max(0, event.requiredOfficers - confirmedCount),
      roster: {
        titulares,
        backups,
        pending,
      },
    };
  }

  async available(orgId: string, officerId?: string | null) {
    const events = await this.prisma.event.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        status: EventStatus.ACTIVE,
      },
      orderBy: { startTime: 'asc' },
      include: {
        applications: {
          where: { status: { in: ['CONFIRMED', 'PENDING', 'WAITLISTED'] } },
          select: { status: true, officerId: true },
        },
      },
    });

    return events.map((event) => {
      const confirmed = event.applications.filter((a) => a.status === 'CONFIRMED').length;
      const slotsLeft = Math.max(0, event.requiredOfficers - confirmed);
      const myApplication = officerId
        ? event.applications.find((a) => a.officerId === officerId)
        : undefined;
      const { applications: _a, ...rest } = event;
      return {
        ...rest,
        slotsLeft,
        confirmedCount: confirmed,
        myApplicationStatus: myApplication?.status ?? null,
      };
    });
  }

  async cancel(user: AuthUser, id: string) {
    await this.findOwned(user.organizationId, id);
    const event = await this.prisma.event.update({
      where: { id },
      data: { status: EventStatus.CANCELLED },
    });
    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'Event',
      entityId: id,
      action: 'CANCEL',
    });
    return event;
  }

  async finish(user: AuthUser, id: string) {
    await this.findOwned(user.organizationId, id);
    const event = await this.prisma.event.update({
      where: { id },
      data: { status: EventStatus.FINISHED },
    });
    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'Event',
      entityId: id,
      action: 'FINISH',
    });
    return event;
  }

  async assignSupervisors(user: AuthUser, id: string, supervisorIds: string[]) {
    await this.findOwned(user.organizationId, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.eventSupervisor.deleteMany({ where: { eventId: id } });
      if (supervisorIds.length) {
        await tx.eventSupervisor.createMany({
          data: supervisorIds.map((userId) => ({ eventId: id, userId })),
        });
      }
    });
    return this.findOwned(user.organizationId, id, true);
  }

  private async findOwned(orgId: string, id: string, withRelations = false) {
    const event = await this.prisma.event.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
      include: withRelations
        ? {
            supervisors: { include: { user: { select: { id: true, fullName: true, email: true } } } },
            applications: true,
          }
        : undefined,
    });
    if (!event) {
      throw new NotFoundException({
        code: 'EVENT_NOT_FOUND',
        message: 'Evento no encontrado',
      });
    }
    return event;
  }
}
