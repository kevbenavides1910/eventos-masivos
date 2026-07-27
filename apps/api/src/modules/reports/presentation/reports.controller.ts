import { Body, Controller, Get, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permission } from '@eventos-alfa/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AuthUser } from '../../../common/types/auth-user';
import { ReportsService } from '../application/use-cases/reports.service';

@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  @RequirePermissions(Permission.REPORTS_READ)
  async dashboard(@CurrentUser() user: AuthUser) {
    return this.reports.dashboard(user.organizationId);
  }

  @Post('export')
  @RequirePermissions(Permission.REPORTS_EXPORT)
  async export(
    @CurrentUser() user: AuthUser,
    @Body(
      new ZodValidationPipe(
        z.object({
          format: z.enum(['csv', 'excel', 'pdf']).default('csv'),
          type: z.enum(['officers', 'events', 'applications']).default('officers'),
        }),
      ),
    )
    body: { format: 'csv' | 'excel' | 'pdf'; type: 'officers' | 'events' | 'applications' },
    @Res() res: Response,
  ) {
    const result = await this.reports.export(user.organizationId, body.format, body.type);
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.buffer);
  }
}
