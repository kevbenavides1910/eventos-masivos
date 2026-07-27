import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { documentConfirmSchema, Permission, presignUploadSchema } from '@eventos-alfa/shared';
import { z } from 'zod';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AuthUser } from '../../../common/types/auth-user';
import { FilesService } from '../application/use-cases/files.service';

@ApiTags('files')
@ApiBearerAuth()
@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post('presign')
  async presign(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(presignUploadSchema)) body: z.infer<typeof presignUploadSchema>,
  ) {
    return this.files.presign(user, body);
  }

  @Post('confirm')
  async confirmSelf(
    @CurrentUser() user: AuthUser,
    @Body(
      new ZodValidationPipe(
        documentConfirmSchema.extend({ officerId: z.string().cuid().optional() }),
      ),
    )
    body: z.infer<typeof documentConfirmSchema> & { officerId?: string },
  ) {
    const officerId = body.officerId || user.officerProfileId;
    if (!officerId) {
      return { code: 'NO_PROFILE', message: 'Debes completar tu perfil de oficial primero' };
    }
    const { officerId: _omit, ...doc } = body;
    return this.files.confirmDocument(user, officerId, doc);
  }

  @Post('officers/:officerId/confirm')
  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.OFFICERS_WRITE)
  async confirmOfficer(
    @CurrentUser() user: AuthUser,
    @Param('officerId') officerId: string,
    @Body(new ZodValidationPipe(documentConfirmSchema)) body: z.infer<typeof documentConfirmSchema>,
  ) {
    return this.files.confirmDocument(user, officerId, body);
  }

  @Get('documents/:id/download')
  async download(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.files.getDownloadUrl(user, id);
  }

  @Post('documents/:id/verify')
  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.OFFICERS_REVIEW)
  async verify(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(z.object({ verified: z.boolean().default(true) })))
    body: { verified: boolean },
  ) {
    return this.files.verifyDocument(user, id, body.verified ?? true);
  }
}
