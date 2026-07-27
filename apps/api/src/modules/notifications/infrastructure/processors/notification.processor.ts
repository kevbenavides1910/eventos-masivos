import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  DeliveryStatus,
  NotificationChannel,
  NotificationType,
  renderTemplate,
} from '@eventos-alfa/shared';
import type { Job } from 'bullmq';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import { SettingsService } from '../../../settings/application/use-cases/settings.service';
import {
  EMAIL_SENDER,
  PUSH_NOTIFIER,
  WHATSAPP_SENDER,
  type IEmailSender,
  type IPushNotifier,
  type IWhatsAppSender,
} from '../../application/ports/notifiers.port';
import { NotificationsService } from '../../application/use-cases/notifications.service';
import { NOTIFICATION_QUEUE } from '../queue.constants';

@Processor(NOTIFICATION_QUEUE)
export class NotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    @Inject(EMAIL_SENDER) private readonly email: IEmailSender,
    @Inject(WHATSAPP_SENDER) private readonly whatsapp: IWhatsAppSender,
    @Inject(PUSH_NOTIFIER) private readonly push: IPushNotifier,
  ) {
    super();
  }

  async process(job: Job) {
    if (job.name === 'event-confirmed') {
      const data = job.data as {
        applicationId: string;
        userId: string;
        organizationId: string;
        role?: 'TITULAR' | 'BACKUP';
        eventName?: string;
        eventDate?: string | Date;
        eventStartTime?: string | Date;
        placeName?: string;
        officerName?: string;
      };

      const isBackup = data.role === 'BACKUP';
      const type = isBackup
        ? NotificationType.EVENT_BACKUP_CONFIRMED
        : NotificationType.EVENT_CONFIRMED;

      const org = await this.prisma.organization.findUnique({
        where: { id: data.organizationId },
      });
      const vars = {
        officerName: data.officerName ?? '',
        eventName: data.eventName ?? 'el evento',
        eventDate: data.eventDate ? String(data.eventDate).slice(0, 10) : '',
        eventTime: data.eventStartTime
          ? new Date(data.eventStartTime).toLocaleTimeString('es-CR', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : '',
        placeName: data.placeName ?? '',
        roleLabel: isBackup ? 'oficial de respaldo (backup)' : 'oficial titular',
        orgName: org?.name ?? 'Eventos Alfa',
      };

      const template = await this.settings.resolveTemplate(
        data.organizationId,
        type,
        NotificationChannel.EMAIL,
      );

      const title = template?.subject
        ? renderTemplate(template.subject, vars)
        : isBackup
          ? `Confirmado como backup — ${vars.eventName}`
          : `Confirmado como titular — ${vars.eventName}`;
      const body = template?.body
        ? renderTemplate(template.body, vars)
        : [
            `Hola ${vars.officerName},`,
            `Tu participación como ${vars.roleLabel} en "${vars.eventName}" ha sido confirmada.`,
            `Fecha: ${vars.eventDate} · Hora: ${vars.eventTime}`,
            vars.placeName ? `Lugar: ${vars.placeName}` : '',
          ]
            .filter(Boolean)
            .join('\n');

      await this.notifications.createAndEnqueue({
        organizationId: data.organizationId,
        userId: data.userId,
        type,
        title,
        body,
        metadata: {
          applicationId: data.applicationId,
          role: data.role ?? 'TITULAR',
          eventName: vars.eventName,
        },
        channels: [NotificationChannel.EMAIL, NotificationChannel.WHATSAPP],
      });
      return;
    }

    if (job.name !== 'deliver') return;

    const { notificationId } = job.data as { notificationId: string };
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
      include: {
        deliveries: true,
        user: true,
      },
    });
    if (!notification) return;

    for (const delivery of notification.deliveries) {
      try {
        if (delivery.channel === NotificationChannel.EMAIL) {
          const html = notification.body
            .split('\n')
            .map((line) => `<p>${line}</p>`)
            .join('');
          const result = await this.email.send({
            to: notification.user.email,
            subject: notification.title,
            html: `<div style="font-family:Arial,sans-serif;line-height:1.5">${html}</div>`,
            organizationId: notification.organizationId,
          });
          await this.prisma.notificationDelivery.update({
            where: { id: delivery.id },
            data: {
              status: result.skipped ? DeliveryStatus.SKIPPED : DeliveryStatus.SENT,
              providerId: result.id,
              sentAt: new Date(),
            },
          });
        } else if (delivery.channel === NotificationChannel.WHATSAPP) {
          const phone = notification.user.phone;
          if (!phone) {
            await this.prisma.notificationDelivery.update({
              where: { id: delivery.id },
              data: { status: DeliveryStatus.SKIPPED, errorMessage: 'Sin teléfono' },
            });
            continue;
          }
          const result = await this.whatsapp.send({ to: phone, body: notification.body });
          await this.prisma.notificationDelivery.update({
            where: { id: delivery.id },
            data: {
              status: result.skipped ? DeliveryStatus.SKIPPED : DeliveryStatus.SENT,
              providerId: result.id,
              sentAt: new Date(),
            },
          });
        } else if (delivery.channel === NotificationChannel.PUSH) {
          await this.push.send({
            userId: notification.userId,
            title: notification.title,
            body: notification.body,
          });
          await this.prisma.notificationDelivery.update({
            where: { id: delivery.id },
            data: { status: DeliveryStatus.SKIPPED, sentAt: new Date() },
          });
        }
      } catch (err) {
        this.logger.error(
          `Delivery failed ${delivery.id}`,
          err instanceof Error ? err.stack : undefined,
        );
        await this.prisma.notificationDelivery.update({
          where: { id: delivery.id },
          data: {
            status: DeliveryStatus.FAILED,
            errorMessage: err instanceof Error ? err.message : 'Error',
          },
        });
      }
    }
  }
}
