import { Inject, Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import {
  DeliveryStatus,
  NotificationChannel,
  NotificationType,
} from '@eventos-alfa/shared';
import type { Queue } from 'bullmq';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import { NOTIFICATION_QUEUE } from '../../infrastructure/queue.constants';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(NOTIFICATION_QUEUE) private readonly queue: Queue,
  ) {}

  async createAndEnqueue(input: {
    organizationId: string;
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    metadata?: Record<string, unknown>;
    channels?: NotificationChannel[];
  }) {
    const channels = input.channels ?? [
      NotificationChannel.EMAIL,
      NotificationChannel.WHATSAPP,
    ];

    const notification = await this.prisma.notification.create({
      data: {
        organizationId: input.organizationId,
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        metadata: (input.metadata as Prisma.InputJsonValue) ?? {},
        deliveries: {
          create: channels.map((channel) => ({
            channel,
            status: DeliveryStatus.PENDING,
          })),
        },
      },
      include: { deliveries: true },
    });

    await this.queue.add('deliver', { notificationId: notification.id });
    return notification;
  }

  async listForUser(userId: string, page = 1, limit = 20) {
    const where = { userId };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.notification.count({ where }),
      this.prisma.notification.findMany({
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

  async markRead(userId: string, id: string) {
    return this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}
