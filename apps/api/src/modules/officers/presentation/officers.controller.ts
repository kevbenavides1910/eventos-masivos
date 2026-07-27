import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  changeOfficerStatusSchema,
  officerProfileSchema,
  Permission,
} from '@eventos-alfa/shared';
import { z } from 'zod';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AuthUser } from '../../../common/types/auth-user';
import { OfficersService } from '../application/use-cases/officers.service';

@ApiTags('officers')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('officers')
export class OfficersController {
  constructor(private readonly officers: OfficersService) {}

  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return this.officers.getMe(user.id);
  }

  @Put('me')
  async upsertMe(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(officerProfileSchema)) body: z.infer<typeof officerProfileSchema>,
  ) {
    return this.officers.createOrUpdateProfile(user, body);
  }

  @Get()
  @RequirePermissions(Permission.OFFICERS_READ)
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: { page?: string; limit?: string; status?: string; q?: string },
  ) {
    return this.officers.list(user.organizationId, query);
  }

  @Get(':id')
  @RequirePermissions(Permission.OFFICERS_READ)
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.officers.getById(user.organizationId, id);
  }

  @Patch(':id/status')
  @RequirePermissions(Permission.OFFICERS_REVIEW)
  async changeStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(changeOfficerStatusSchema))
    body: z.infer<typeof changeOfficerStatusSchema>,
  ) {
    return this.officers.changeStatus(user, id, body);
  }

  @Get(':id/documents')
  @RequirePermissions(Permission.OFFICERS_READ)
  async documents(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.officers.listDocuments(user.organizationId, id);
  }

  @Get(':id/dossier')
  @RequirePermissions(Permission.OFFICERS_READ)
  async dossier(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.officers.dossier(user.organizationId, id);
  }
}
