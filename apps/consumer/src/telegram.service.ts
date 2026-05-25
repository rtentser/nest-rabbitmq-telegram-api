import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NotificationEvent } from "@app/contracts";

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  constructor(private readonly config: ConfigService) {}

  async sendNotification(event: NotificationEvent): Promise<void> {
    const token = this.config.get<string>("TELEGRAM_BOT_TOKEN");
    const chatId = event.payload.chatId ?? this.config.get<string>("TELEGRAM_DEFAULT_CHAT_ID");

    if (!token || !chatId) {
      this.logger.warn(`Telegram credentials are not configured. Event ${event.eventId} was not sent.`);
      return;
    }

    const text = [`*${event.payload.title}*`, event.payload.message, "", `Event: ${event.eventId}`].join("\n");
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
    });

    if (!response.ok) {
      const details = await response.text();
      throw new Error(`Telegram API responded with ${response.status}: ${details}`);
    }

    this.logger.log(`Telegram notification sent for event ${event.eventId}`);
  }
}
