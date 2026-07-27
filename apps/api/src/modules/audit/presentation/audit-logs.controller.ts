import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permission } from '@eventos-alfa/shared';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuditLogsService } from '../application/use-cases/audit-logs.service';

@ApiTags('audit')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('audit-logs')
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get()
  @RequirePermissions(Permission.AUDIT_READ)
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: { page?: string; limit?: string; entityType?: string; entityId?: string },
  ) {
    return this.auditLogs.list(user.organizationId, query);
  }
}
