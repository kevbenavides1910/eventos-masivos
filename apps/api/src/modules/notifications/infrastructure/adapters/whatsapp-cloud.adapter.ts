import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IWhatsAppSender } from '../../application/ports/notifiers.port';

@Injectable()
export class WhatsAppCloudAdapter implements IWhatsAppSender {
  private readonly logger = new Logger(WhatsAppCloudAdapter.name);
  private readonly token: string;
  private readonly phoneNumberId: string;

  constructor(config: ConfigService) {
    this.token = config.get<string>('WHATSAPP_TOKEN') || '';
    this.phoneNumberId = config.get<string>('WHATSAPP_PHONE_NUMBER_ID') || '';
    if (!this.token) {
      this.logger.warn('WHATSAPP_TOKEN no configurado — WhatsApp en modo log');
    }
  }

  async send(input: { to: string; body: string }) {
    if (!this.token || !this.phoneNumberId) {
      this.logger.log(`[DEV whatsapp] to=${input.to} body=${input.body}`);
      return { skipped: true };
    }

    const res = await fetch(
      `https://graph.facebook.com/v19.0/${this.phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: input.to,
          type: 'text',
          text: { body: input.body },
        }),
      },
    );
    const data = (await res.json()) as { messages?: Array<{ id: string }> };
    return { id: data.messages?.[0]?.id };
  }
}
