import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { NotificationType } from '@eventos-alfa/shared';
import type { Job } from 'bullmq';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import { NotificationsService } from '../../application/use-cases/notifications.service';
import { REMINDER_QUEUE } from '../queue.constants';

@Processor(REMINDER_QUEUE)
export class ReminderProcessor extends WorkerHost {
  private readonly logger = new Logger(ReminderProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {
    super();
  }

  async process(job: Job) {
    const { applicationId, type } = job.data as {
      applicationId: string;
      type: keyof typeof NotificationType;
    };
    const app = await this.prisma.eventApplication.findUnique({
      where: { id: applicationId },
      include: {
        officer: true,
        event: true,
      },
    });
    if (!app || app.status !== 'CONFIRMED') {
      this.logger.log(`Skipping reminder ${type} for ${applicationId}`);
      return;
    }

    await this.notifications.createAndEnqueue({
      organizationId: app.event.organizationId,
      userId: app.officer.userId,
      type: NotificationType[type] ?? NotificationType.REMINDER_24H,
      title: `Recordatorio: ${app.event.name}`,
      body: `Recordatorio (${type}) para el evento ${app.event.name}`,
      metadata: { applicationId, eventId: app.eventId },
    });
  }
}
