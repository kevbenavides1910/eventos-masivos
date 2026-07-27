import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { validateEnv } from './infrastructure/config/env.validation';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { SettingsModule } from './modules/settings/settings.module';
import {
  NotificationsCoreModule,
  NotificationsWorkersModule,
} from './modules/notifications/notifications.module';

/**
 * Context-only Nest module: consumes BullMQ queues (no HTTP).
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: ['.env', '../../.env', '../.env'],
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const redisUrl = config.get<string>('REDIS_URL', 'redis://localhost:6379');
        return { connection: { url: redisUrl } };
      },
    }),
    PrismaModule,
    SettingsModule,
    NotificationsCoreModule,
    NotificationsWorkersModule,
  ],
})
export class WorkerModule {}
