import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@eventos-alfa/shared';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AuthUser } from '../../../common/types/auth-user';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { LoginUseCase, RegisterUseCase } from '../application/use-cases/register-login.use-case';
import {
  EmailVerificationUseCase,
  PasswordFlowsUseCase,
} from '../application/use-cases/password-email.use-case';
import { TokenService } from '../infrastructure/token.service';

const refreshSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerUc: RegisterUseCase,
    private readonly loginUc: LoginUseCase,
    private readonly passwordUc: PasswordFlowsUseCase,
    private readonly emailUc: EmailVerificationUseCase,
    private readonly tokens: TokenService,
    private readonly config: ConfigService,
  ) {}

  private setRefreshCookie(res: Response, token: string) {
    const secure = this.config.get<boolean>('COOKIE_SECURE') ?? false;
    res.cookie('refresh_token', token, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
  }

  private clearRefreshCookie(res: Response) {
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
  }

  private meta(req: Request) {
    return {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return {
      id: user.id,
      organizationId: user.organizationId,
      email: user.email,
      fullName: user.fullName,
      emailVerified: user.emailVerified,
      roles: user.roles,
      permissions: user.permissions,
      officerProfileId: user.officerProfileId ?? null,
    };
  }

  @Public()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: z.infer<typeof registerSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.registerUc.execute(body, this.meta(req));
    this.setRefreshCookie(res, result.refreshToken);
    const { refreshToken, ...rest } = result;
    return { ...rest, refreshToken };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(200)
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: z.infer<typeof loginSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.loginUc.execute(body, this.meta(req));
    this.setRefreshCookie(res, result.refreshToken);
    return result;
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  async refresh(
    @Body(new ZodValidationPipe(refreshSchema)) body: z.infer<typeof refreshSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookieToken = (req.cookies as Record<string, string> | undefined)?.refresh_token;
    const refreshToken = body.refreshToken || cookieToken;
    if (!refreshToken) {
      return {
        code: 'MISSING_REFRESH',
        message: 'Token de refresco requerido',
      };
    }
    const result = await this.tokens.rotateRefreshToken({
      refreshToken,
      ...this.meta(req),
    });
    this.setRefreshCookie(res, result.refreshToken);
    return result;
  }

  @Public()
  @HttpCode(200)
  @Post('logout')
  async logout(
    @Body(new ZodValidationPipe(refreshSchema)) body: z.infer<typeof refreshSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookieToken = (req.cookies as Record<string, string> | undefined)?.refresh_token;
    const refreshToken = body.refreshToken || cookieToken;
    if (refreshToken) {
      await this.tokens.revokeToken(refreshToken);
    }
    this.clearRefreshCookie(res);
    return { ok: true };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('logout-all')
  async logoutAll(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.tokens.revokeAllForUser(user.id);
    this.clearRefreshCookie(res);
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(200)
  @Post('forgot-password')
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: z.infer<typeof forgotPasswordSchema>,
  ) {
    return this.passwordUc.forgotPassword(body.email);
  }

  @Public()
  @HttpCode(200)
  @Post('reset-password')
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: z.infer<typeof resetPasswordSchema>,
  ) {
    return this.passwordUc.resetPassword(body.token, body.password);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('change-password')
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: z.infer<typeof changePasswordSchema>,
  ) {
    return this.passwordUc.changePassword(user.id, body.currentPassword, body.newPassword);
  }

  @Public()
  @HttpCode(200)
  @Post('verify-email')
  async verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) body: z.infer<typeof verifyEmailSchema>,
  ) {
    return this.emailUc.verify(body.token);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('resend-verification')
  async resendVerification(@CurrentUser() user: AuthUser) {
    return this.emailUc.resend(user.id);
  }
}
