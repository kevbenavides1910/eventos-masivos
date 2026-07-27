import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { BullModule } from '@nestjs/bullmq';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './infrastructure/config/env.validation';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { AuditModule } from './infrastructure/audit/audit.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { OfficersModule } from './modules/officers/officers.module';
import { FilesModule } from './modules/files/files.module';
import { EventsModule } from './modules/events/events.module';
import { ApplicationsModule } from './modules/applications/applications.module';
import {
  NotificationsCoreModule,
  NotificationsHttpModule,
  NotificationsWorkersModule,
} from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { UsersModule } from './modules/users/users.module';
import { AuditLogsModule } from './modules/audit/audit-logs.module';
import { CheckInModule } from './modules/check-in/check-in.module';
import { SettingsModule } from './modules/settings/settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: ['.env', '../../.env', '../.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 120,
      },
    ]),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const redisUrl = config.get<string>('REDIS_URL', 'redis://localhost:6379');
        return { connection: { url: redisUrl } };
      },
    }),
    PrismaModule,
    AuditModule,
    HealthModule,
    AuthModule,
    OfficersModule,
    FilesModule,
    EventsModule,
    ApplicationsModule,
    NotificationsCoreModule,
    NotificationsHttpModule,
    ...(process.env.ENABLE_QUEUE_WORKERS !== 'false'
      ? [NotificationsWorkersModule]
      : []),
    ReportsModule,
    UsersModule,
    AuditLogsModule,
    CheckInModule,
    SettingsModule,
  ],
  providers: [
    PermissionsGuard,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
