import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CheckInMethod, Permission } from '@eventos-alfa/shared';
import { z } from 'zod';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { CHECK_IN_STRATEGY, type ICheckInStrategy } from '../application/ports/check-in.strategy';
import { Inject } from '@nestjs/common';

@ApiTags('check-in')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('check-ins')
export class CheckInController {
  constructor(
    @Inject(CHECK_IN_STRATEGY) private readonly strategy: ICheckInStrategy,
  ) {}

  @Post()
  @RequirePermissions(Permission.APPLICATIONS_CONFIRM)
  async create(
    @Body(
      new ZodValidationPipe(
        z.object({
          eventId: z.string().cuid(),
          applicationId: z.string().cuid(),
          method: z.nativeEnum(CheckInMethod).default(CheckInMethod.MANUAL),
        }),
      ),
    )
    body: { eventId: string; applicationId: string; method: CheckInMethod },
  ) {
    return this.strategy.create(body);
  }
}
