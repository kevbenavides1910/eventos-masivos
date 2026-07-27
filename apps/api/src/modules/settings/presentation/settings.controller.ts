import { Body, Controller, Delete, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  emailSettingsSchema,
  messageTemplateUpdateSchema,
  Permission,
} from '@eventos-alfa/shared';
import { z } from 'zod';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AuthUser } from '../../../common/types/auth-user';
import { SettingsService } from '../application/use-cases/settings.service';

@ApiTags('settings')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('email')
  @RequirePermissions(Permission.ORG_SETTINGS)
  getEmail(@CurrentUser() user: AuthUser) {
    return this.settings.getEmailSettings(user.organizationId);
  }

  @Put('email')
  @RequirePermissions(Permission.ORG_SETTINGS)
  updateEmail(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(emailSettingsSchema)) body: z.infer<typeof emailSettingsSchema>,
  ) {
    return this.settings.updateEmailSettings(user.organizationId, user.id, body);
  }

  @Get('message-templates')
  @RequirePermissions(Permission.ORG_SETTINGS)
  listTemplates(@CurrentUser() user: AuthUser) {
    return this.settings.listTemplates(user.organizationId);
  }

  @Put('message-templates/:id')
  @RequirePermissions(Permission.ORG_SETTINGS)
  updateTemplate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(messageTemplateUpdateSchema))
    body: z.infer<typeof messageTemplateUpdateSchema>,
  ) {
    return this.settings.updateTemplate(user.organizationId, user.id, id, body);
  }

  @Delete('organization')
  @RequirePermissions(Permission.ORG_SETTINGS)
  softDeleteOrg(@CurrentUser() user: AuthUser) {
    return this.settings.softDeleteOrganization(user.organizationId, user.id);
  }
}
