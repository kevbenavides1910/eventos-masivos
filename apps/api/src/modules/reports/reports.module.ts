import { Module } from '@nestjs/common';
import { ReportsService } from './application/use-cases/reports.service';
import { ReportsController } from './presentation/reports.controller';

@Module({
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
