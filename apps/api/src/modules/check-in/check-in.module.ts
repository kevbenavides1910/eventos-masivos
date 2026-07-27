import { Module } from '@nestjs/common';
import { CHECK_IN_STRATEGY } from './application/ports/check-in.strategy';
import { ManualCheckInStrategy } from './infrastructure/manual-check-in.strategy';
import { CheckInController } from './presentation/check-in.controller';

@Module({
  controllers: [CheckInController],
  providers: [
    ManualCheckInStrategy,
    { provide: CHECK_IN_STRATEGY, useExisting: ManualCheckInStrategy },
  ],
})
export class CheckInModule {}
