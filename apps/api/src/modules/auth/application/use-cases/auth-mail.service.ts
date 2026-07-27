import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  NotificationChannel,
  NotificationType,
  renderTemplate,
} from '@eventos-alfa/shared';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import { SettingsService } from '../../../settings/application/use-cases/settings.service';
import { NotificationsService } from '../../../notifications/application/use-cases/notifications.service';

@Injectable()
export class AuthMailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  private webOrigin() {
    return this.config.get<string>('WEB_ORIGIN', 'http://localhost:3000').replace(/\/$/, '');
  }

  async sendVerification(
    user: { id: string; organizationId: string; email: string; fullName: string },
    rawToken: string,
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
    });
    const verifyUrl = `${this.webOrigin()}/verify-email?token=${encodeURIComponent(rawToken)}`;
    const vars = {
      officerName: user.fullName,
      orgName: org?.name ?? 'Eventos Alfa',
      verifyUrl,
    };
    const template = await this.settings.resolveTemplate(
      user.organizationId,
      NotificationType.EMAIL_VERIFICATION,
      NotificationChannel.EMAIL,
    );
    await this.notifications.createAndEnqueue({
      organizationId: user.organizationId,
      userId: user.id,
      type: NotificationType.EMAIL_VERIFICATION,
      title: renderTemplate(template?.subject ?? 'Verifica tu correo — {{orgName}}', vars),
      body: renderTemplate(
        template?.body ??
          'Hola {{officerName}},\n\nConfirma tu correo: {{verifyUrl}}\n\nEquipo {{orgName}}',
        vars,
      ),
      metadata: { verifyUrl },
      channels: [NotificationChannel.EMAIL],
    });
  }

  async sendPasswordReset(
    user: { id: string; organizationId: string; email: string; fullName: string },
    rawToken: string,
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
    });
    const resetUrl = `${this.webOrigin()}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const vars = {
      officerName: user.fullName,
      orgName: org?.name ?? 'Eventos Alfa',
      resetUrl,
    };
    const template = await this.settings.resolveTemplate(
      user.organizationId,
      NotificationType.PASSWORD_RESET,
      NotificationChannel.EMAIL,
    );
    await this.notifications.createAndEnqueue({
      organizationId: user.organizationId,
      userId: user.id,
      type: NotificationType.PASSWORD_RESET,
      title: renderTemplate(
        template?.subject ?? 'Restablece tu contraseña — {{orgName}}',
        vars,
      ),
      body: renderTemplate(
        template?.body ??
          'Hola {{officerName}},\n\nRestablece tu contraseña: {{resetUrl}}\n\nEquipo {{orgName}}',
        vars,
      ),
      metadata: { resetUrl },
      channels: [NotificationChannel.EMAIL],
    });
  }

  async sendRegisterReceived(user: {
    id: string;
    organizationId: string;
    email: string;
    fullName: string;
  }) {
    const org = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
    });
    const vars = {
      officerName: user.fullName,
      orgName: org?.name ?? 'Eventos Alfa',
    };
    const template = await this.settings.resolveTemplate(
      user.organizationId,
      NotificationType.REGISTER_RECEIVED,
      NotificationChannel.EMAIL,
    );
    await this.notifications.createAndEnqueue({
      organizationId: user.organizationId,
      userId: user.id,
      type: NotificationType.REGISTER_RECEIVED,
      title: renderTemplate(template?.subject ?? 'Recibimos tu registro — {{orgName}}', vars),
      body: renderTemplate(
        template?.body ??
          'Hola {{officerName}},\n\nRecibimos tu registro.\n\nEquipo {{orgName}}',
        vars,
      ),
      channels: [NotificationChannel.EMAIL],
    });
  }

  async sendOfficerStatusMail(
    user: { id: string; organizationId: string; fullName: string },
    approved: boolean,
  ) {
    const type = approved
      ? NotificationType.REGISTER_APPROVED
      : NotificationType.REGISTER_REJECTED;
    const org = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
    });
    const vars = {
      officerName: user.fullName,
      orgName: org?.name ?? 'Eventos Alfa',
    };
    const template = await this.settings.resolveTemplate(
      user.organizationId,
      type,
      NotificationChannel.EMAIL,
    );
    const fallbackTitle = approved
      ? 'Tu perfil fue aprobado — {{orgName}}'
      : 'Actualización de tu registro — {{orgName}}';
    const fallbackBody = approved
      ? 'Hola {{officerName}},\n\nTu perfil fue aprobado.\n\nEquipo {{orgName}}'
      : 'Hola {{officerName}},\n\nTu registro no fue aprobado.\n\nEquipo {{orgName}}';
    await this.notifications.createAndEnqueue({
      organizationId: user.organizationId,
      userId: user.id,
      type,
      title: renderTemplate(template?.subject ?? fallbackTitle, vars),
      body: renderTemplate(template?.body ?? fallbackBody, vars),
      channels: [NotificationChannel.EMAIL],
    });
  }
}
