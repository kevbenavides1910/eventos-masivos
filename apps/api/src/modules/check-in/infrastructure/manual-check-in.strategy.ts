import { Injectable, NotFoundException } from '@nestjs/common';
import { CheckInMethod } from '@eventos-alfa/shared';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import type { CheckInInput, ICheckInStrategy } from '../application/ports/check-in.strategy';

@Injectable()
export class ManualCheckInStrategy implements ICheckInStrategy {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CheckInInput) {
    const application = await this.prisma.eventApplication.findFirst({
      where: { id: input.applicationId, eventId: input.eventId },
    });
    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Postulación no encontrada',
      });
    }

    const existing = await this.prisma.checkIn.findUnique({
      where: { applicationId: input.applicationId },
    });
    if (existing) {
      return { id: existing.id, method: existing.method };
    }

    const created = await this.prisma.checkIn.create({
      data: {
        eventId: input.eventId,
        applicationId: input.applicationId,
        method: input.method ?? CheckInMethod.MANUAL,
        checkInAt: new Date(),
      },
    });
    return { id: created.id, method: created.method };
  }
}
