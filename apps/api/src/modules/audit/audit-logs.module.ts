import { Module } from '@nestjs/common';
import { AuditLogsService } from './application/use-cases/audit-logs.service';
import { AuditLogsController } from './presentation/audit-logs.controller';

@Module({
  controllers: [AuditLogsController],
  providers: [AuditLogsService],
})
export class AuditLogsModule {}
