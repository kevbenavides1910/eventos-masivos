export interface IEmailSender {
  send(input: {
    to: string;
    subject: string;
    html: string;
    organizationId?: string;
  }): Promise<{ id?: string; skipped?: boolean }>;
}

export interface IWhatsAppSender {
  send(input: { to: string; body: string }): Promise<{ id?: string; skipped?: boolean }>;
}

export interface IPushNotifier {
  send(input: { userId: string; title: string; body: string }): Promise<{ skipped?: boolean }>;
}

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
export const WHATSAPP_SENDER = Symbol('WHATSAPP_SENDER');
export const PUSH_NOTIFIER = Symbol('PUSH_NOTIFIER');
