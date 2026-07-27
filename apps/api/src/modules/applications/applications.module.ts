import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import {
  NOTIFICATION_QUEUE,
  REMINDER_QUEUE,
} from '../notifications/infrastructure/queue.constants';
import { ApplicationsService } from './application/use-cases/applications.service';
import { ApplicationsController } from './presentation/applications.controller';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: NOTIFICATION_QUEUE },
      { name: REMINDER_QUEUE },
    ),
  ],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
