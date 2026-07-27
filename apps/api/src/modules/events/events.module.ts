import { Module } from '@nestjs/common';
import { EventsService } from './application/use-cases/events.service';
import { EventsController } from './presentation/events.controller';

@Module({
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
