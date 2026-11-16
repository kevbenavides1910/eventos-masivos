import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permission } from '@eventos-alfa/shared';
import { z } from 'zod';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AuthUser } from '../../../common/types/auth-user';
import { UsersService } from '../application/use-cases/users.service';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('users')
  @RequirePermissions(Permission.USERS_READ)
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: { page?: string; limit?: string; q?: string; role?: string },
  ) {
    return this.users.list(user.organizationId, query);
  }

  @Put('users/:id/roles')
  @RequirePermissions(Permission.ROLES_WRITE)
  async assignRoles(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(z.object({ roleCodes: z.array(z.string().min(2)).min(1) })))
    body: { roleCodes: string[] },
  ) {
    return this.users.assignRoles(user, id, body.roleCodes);
  }

  @Get('roles')
  @RequirePermissions(Permission.USERS_READ)
  async roles(@CurrentUser() user: AuthUser) {
    return this.users.listRoles(user.organizationId);
  }

  @Get('supervisors')
  @RequirePermissions(Permission.EVENTS_WRITE)
  async supervisors(@CurrentUser() user: AuthUser) {
    return this.users.listSupervisors(user.organizationId);
  }
}
