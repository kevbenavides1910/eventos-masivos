import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  applicationDecisionSchema,
  applyToEventSchema,
  assignOfficerSchema,
  markAttendanceSchema,
  Permission,
} from '@eventos-alfa/shared';
import { z } from 'zod';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AuthUser } from '../../../common/types/auth-user';
import { ApplicationsService } from '../application/use-cases/applications.service';

@ApiTags('applications')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller()
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get('applications')
  @RequirePermissions(Permission.APPLICATIONS_READ)
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: { page?: string; limit?: string; eventId?: string; status?: string },
  ) {
    const canManage = user.permissions.includes(Permission.APPLICATIONS_CONFIRM);
    return this.applications.list(user.organizationId, {
      ...query,
      officerId: canManage ? undefined : user.officerProfileId ?? undefined,
    });
  }

  @Post('events/:eventId/applications')
  @RequirePermissions(Permission.APPLICATIONS_APPLY)
  async apply(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Body(new ZodValidationPipe(applyToEventSchema)) body: z.infer<typeof applyToEventSchema>,
  ) {
    return this.applications.apply(user, eventId, body.notes);
  }

  @Post('applications/:id/cancel')
  async cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const can =
      user.permissions.includes(Permission.APPLICATIONS_APPLY) ||
      user.permissions.includes(Permission.APPLICATIONS_CONFIRM);
    if (!can) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'No tienes permiso para esta acción',
      });
    }
    return this.applications.cancel(user, id);
  }

  @Post('applications/:id/confirm')
  @RequirePermissions(Permission.APPLICATIONS_CONFIRM)
  async confirm(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(applicationDecisionSchema))
    body: z.infer<typeof applicationDecisionSchema>,
  ) {
    return this.applications.confirm(user, id, body.notes);
  }

  @Post('applications/:id/confirm-backup')
  @RequirePermissions(Permission.APPLICATIONS_CONFIRM)
  async confirmBackup(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(applicationDecisionSchema))
    body: z.infer<typeof applicationDecisionSchema>,
  ) {
    return this.applications.confirmBackup(user, id, body.notes);
  }

  @Post('events/:eventId/assign')
  @RequirePermissions(Permission.APPLICATIONS_CONFIRM)
  async assign(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Body(new ZodValidationPipe(assignOfficerSchema)) body: z.infer<typeof assignOfficerSchema>,
  ) {
    return this.applications.assignOfficer(user, eventId, body);
  }

  @Post('applications/:id/reject')
  @RequirePermissions(Permission.APPLICATIONS_CONFIRM)
  async reject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(applicationDecisionSchema))
    body: z.infer<typeof applicationDecisionSchema>,
  ) {
    return this.applications.reject(user, id, body.notes);
  }

  @Post('applications/:id/attendance')
  @RequirePermissions(Permission.APPLICATIONS_CONFIRM)
  async attendance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(markAttendanceSchema)) body: z.infer<typeof markAttendanceSchema>,
  ) {
    return this.applications.markAttendance(user, id, body.status, body.notes);
  }
}
