import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import type { IEmailSender } from '../../application/ports/notifiers.port';

@Injectable()
export class ResendEmailAdapter implements IEmailSender {
  private readonly logger = new Logger(ResendEmailAdapter.name);
  private readonly client: Resend | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const key = config.get<string>('RESEND_API_KEY') || '';
    this.from = config.get<string>('RESEND_FROM') || 'Eventos Alfa <noreply@example.com>';
    this.client = key ? new Resend(key) : null;
    if (!key) {
      this.logger.warn('RESEND_API_KEY no configurado — emails en modo log');
    }
  }

  async send(input: { to: string; subject: string; html: string }) {
    if (!this.client) {
      this.logger.log(`[DEV email] to=${input.to} subject=${input.subject}`);
      return { skipped: true };
    }
    const result = await this.client.emails.send({
      from: this.from,
      to: input.to,
      subject: input.subject,
      html: input.html,
    });
    return { id: result.data?.id };
  }
}
