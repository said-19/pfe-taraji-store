import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Twilio } from 'twilio';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly fromPhone: string;
  private readonly client: Twilio | null;

  constructor(private readonly config: ConfigService) {
    const sid = this.config.get<string>('TWILIO_ACCOUNT_SID')?.trim() ?? '';
    const token = this.config.get<string>('TWILIO_AUTH_TOKEN')?.trim() ?? '';
    this.fromPhone =
      this.config.get<string>('TWILIO_PHONE_NUMBER')?.trim() ?? '';
    this.client = sid && token ? new Twilio(sid, token) : null;
  }

  isEnabled(): boolean {
    return Boolean(this.client && this.fromPhone);
  }

  async sendOrderStatusUpdateSms(input: {
    to: string;
    orderNumber: string;
    statusLabel: string;
  }): Promise<void> {
    const to = String(input.to ?? '').trim();
    if (!to || !this.client || !this.fromPhone) return;
    const body =
      `Taraji Store: votre commande ${input.orderNumber} est maintenant ` +
      `${input.statusLabel}. Merci pour votre confiance.`;
    try {
      await this.client.messages.create({
        from: this.fromPhone,
        to,
        body,
      });
    } catch (err) {
      this.logger.warn(
        `Envoi SMS échoué pour ${input.orderNumber}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }
}
