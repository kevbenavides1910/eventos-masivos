import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { NotificationsCoreModule } from '../notifications/notifications.module';
import { SettingsModule } from '../settings/settings.module';
import { RegisterUseCase, LoginUseCase } from './application/use-cases/register-login.use-case';
import {
  EmailVerificationUseCase,
  PasswordFlowsUseCase,
} from './application/use-cases/password-email.use-case';
import { AuthMailService } from './application/use-cases/auth-mail.service';
import { JwtStrategy } from './infrastructure/jwt.strategy';
import { TokenService } from './infrastructure/token.service';
import { AuthController } from './presentation/auth.controller';

@Module({
  imports: [
    SettingsModule,
    NotificationsCoreModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: {
          expiresIn: config.get<string>('JWT_ACCESS_TTL', '15m') as `${number}m`,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    TokenService,
    JwtStrategy,
    AuthMailService,
    RegisterUseCase,
    LoginUseCase,
    PasswordFlowsUseCase,
    EmailVerificationUseCase,
  ],
  exports: [TokenService, AuthMailService],
})
export class AuthModule {}
