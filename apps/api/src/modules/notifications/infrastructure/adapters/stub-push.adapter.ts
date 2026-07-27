import { Injectable, Logger } from '@nestjs/common';
import type { IPushNotifier } from '../../application/ports/notifiers.port';

@Injectable()
export class StubPushNotifier implements IPushNotifier {
  private readonly logger = new Logger(StubPushNotifier.name);

  async send(input: { userId: string; title: string; body: string }) {
    this.logger.log(`[DEV push] user=${input.userId} title=${input.title}`);
    return { skipped: true };
  }
}
