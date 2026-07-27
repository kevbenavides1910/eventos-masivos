import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  createEventSchema,
  Permission,
  updateEventSchema,
} from '@eventos-alfa/shared';
import { z } from 'zod';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AuthUser } from '../../../common/types/auth-user';
import { EventsService } from '../application/use-cases/events.service';

@ApiTags('events')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get('available')
  @RequirePermissions(Permission.EVENTS_READ)
  async available(@CurrentUser() user: AuthUser) {
    return this.events.available(user.organizationId, user.officerProfileId);
  }

  @Get()
  @RequirePermissions(Permission.EVENTS_READ)
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: { page?: string; limit?: string; status?: string },
  ) {
    return this.events.list(user.organizationId, query);
  }

  @Post()
  @RequirePermissions(Permission.EVENTS_WRITE)
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createEventSchema)) body: z.infer<typeof createEventSchema>,
  ) {
    return this.events.create(user, body);
  }

  @Get(':id')
  @RequirePermissions(Permission.EVENTS_READ)
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.events.get(user.organizationId, id);
  }

  @Put(':id')
  @RequirePermissions(Permission.EVENTS_WRITE)
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateEventSchema)) body: z.infer<typeof updateEventSchema>,
  ) {
    return this.events.update(user, id, body);
  }

  @Post(':id/cancel')
  @RequirePermissions(Permission.EVENTS_WRITE)
  async cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.events.cancel(user, id);
  }

  @Post(':id/finish')
  @RequirePermissions(Permission.EVENTS_WRITE)
  async finish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.events.finish(user, id);
  }

  @Patch(':id/supervisors')
  @RequirePermissions(Permission.EVENTS_WRITE)
  async supervisors(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(z.object({ supervisorIds: z.array(z.string().cuid()) })))
    body: { supervisorIds: string[] },
  ) {
    return this.events.assignSupervisors(user, id, body.supervisorIds);
  }
}
