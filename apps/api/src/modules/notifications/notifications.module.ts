import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import {
  EMAIL_SENDER,
  PUSH_NOTIFIER,
  WHATSAPP_SENDER,
} from './application/ports/notifiers.port';
import { NotificationsService } from './application/use-cases/notifications.service';
import { OrgEmailAdapter } from './infrastructure/adapters/org-email.adapter';
import { StubPushNotifier } from './infrastructure/adapters/stub-push.adapter';
import { WhatsAppCloudAdapter } from './infrastructure/adapters/whatsapp-cloud.adapter';
import { NotificationProcessor } from './infrastructure/processors/notification.processor';
import { ReminderProcessor } from './infrastructure/processors/reminder.processor';
import {
  EXPORT_QUEUE,
  NOTIFICATION_QUEUE,
  REMINDER_QUEUE,
} from './infrastructure/queue.constants';
import { NotificationsController } from './presentation/notifications.controller';

const queueImports = BullModule.registerQueue(
  { name: NOTIFICATION_QUEUE },
  { name: REMINDER_QUEUE },
  { name: EXPORT_QUEUE },
);

/** Producers + adapters (sin consumir colas). */
@Module({
  imports: [SettingsModule, queueImports],
  providers: [
    NotificationsService,
    OrgEmailAdapter,
    WhatsAppCloudAdapter,
    StubPushNotifier,
    { provide: EMAIL_SENDER, useExisting: OrgEmailAdapter },
    { provide: WHATSAPP_SENDER, useExisting: WhatsAppCloudAdapter },
    { provide: PUSH_NOTIFIER, useExisting: StubPushNotifier },
  ],
  exports: [
    SettingsModule,
    NotificationsService,
    BullModule,
    EMAIL_SENDER,
    WHATSAPP_SENDER,
    PUSH_NOTIFIER,
  ],
})
export class NotificationsCoreModule {}

/** HTTP inbox/list for staff & officers. */
@Module({
  imports: [NotificationsCoreModule],
  controllers: [NotificationsController],
})
export class NotificationsHttpModule {}

/** BullMQ consumers — solo en worker o API local. */
@Module({
  imports: [NotificationsCoreModule],
  providers: [NotificationProcessor, ReminderProcessor],
})
export class NotificationsWorkersModule {}

/**
 * Convenience import for Auth and other producers.
 * Prefer Core / Http / Workers explicitly in App & Worker bootstraps.
 */
@Module({
  imports: [NotificationsCoreModule],
  exports: [NotificationsCoreModule],
})
export class NotificationsModule {}
