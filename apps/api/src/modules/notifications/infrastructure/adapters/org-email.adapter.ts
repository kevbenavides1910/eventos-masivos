import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import * as nodemailer from 'nodemailer';
import { SettingsService } from '../../../settings/application/use-cases/settings.service';
import type { IEmailSender } from '../../application/ports/notifiers.port';

@Injectable()
export class OrgEmailAdapter implements IEmailSender {
  private readonly logger = new Logger(OrgEmailAdapter.name);

  constructor(
    private readonly settings: SettingsService,
    private readonly config: ConfigService,
  ) {}

  async send(input: {
    to: string;
    subject: string;
    html: string;
    organizationId?: string;
  }) {
    if (!input.organizationId) {
      this.logger.warn(`[DEV email] missing organizationId to=${input.to}`);
      return { skipped: true };
    }

    const cfg = await this.settings.getEmailSettingsForSend(input.organizationId);
    const envResendKey = this.config.get<string>('RESEND_API_KEY') || '';
    // Org en "log" pero con RESEND_API_KEY global → envía (útil en prod sin tocar UI)
    const provider =
      cfg.provider === 'log' && envResendKey ? 'resend' : cfg.provider;
    const fromEmail =
      cfg.fromEmail && cfg.fromEmail !== 'noreply@example.com'
        ? cfg.fromEmail
        : this.config.get<string>('RESEND_FROM')?.match(/<([^>]+)>/)?.[1] ||
          cfg.fromEmail;
    const fromName =
      this.config.get<string>('RESEND_FROM')?.match(/^([^<]+)</)?.[1]?.trim() ||
      cfg.fromName;
    const from = `${fromName} <${fromEmail}>`;

    if (provider === 'log') {
      this.logger.log(`[DEV email] to=${input.to} subject=${input.subject}`);
      return { skipped: true };
    }

    if (provider === 'resend') {
      const key = cfg.resendApiKey || envResendKey;
      if (!key) {
        this.logger.warn('Resend configurado sin API key — email omitido');
        return { skipped: true };
      }
      if (cfg.provider === 'log') {
        this.logger.debug('Usando RESEND_API_KEY global (org provider=log)');
      }
      const client = new Resend(key);
      const result = await client.emails.send({
        from,
        to: input.to,
        subject: input.subject,
        html: input.html,
      });
      return { id: result.data?.id };
    }

    // SMTP
    if (!cfg.smtpHost || !cfg.smtpUser) {
      this.logger.warn('SMTP incompleto (host/user) — email omitido');
      return { skipped: true };
    }

    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort ?? 465,
      secure: cfg.smtpSecure ?? true,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPassword || '',
      },
    });

    const info = await transporter.sendMail({
      from,
      to: input.to,
      subject: input.subject,
      html: input.html,
    });

    return { id: info.messageId };
  }
}
