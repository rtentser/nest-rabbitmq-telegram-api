import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createNotificationEvent, NotificationEvent, NOTIFICATION_EXCHANGE, NOTIFICATION_ROUTING_KEY } from "@app/contracts";
import { ChannelModel, ConfirmChannel, connect } from "amqplib";
import { CreateNotificationDto } from "./dto/create-notification.dto";

@Injectable()
export class RabbitmqProducerService implements OnModuleDestroy {
  private readonly logger = new Logger(RabbitmqProducerService.name);
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;

  constructor(private readonly config: ConfigService) {}

  async publishNotification(dto: CreateNotificationDto): Promise<NotificationEvent> {
    const event = createNotificationEvent(
      {
        chatId: dto.chatId,
        title: dto.title,
        message: dto.message,
        metadata: dto.metadata,
      },
      dto.eventId,
    );

    await this.publishWithRetry(event);
    return event;
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }

  private async publishWithRetry(event: NotificationEvent): Promise<void> {
    const attempts = this.getNumberConfig("RABBITMQ_PUBLISH_RETRIES", 5);
    let lastError: unknown;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        const channel = await this.getChannel();
        const body = Buffer.from(JSON.stringify(event));
        await new Promise<void>((resolve, reject) => {
          channel.publish(
            NOTIFICATION_EXCHANGE,
            NOTIFICATION_ROUTING_KEY,
            body,
            {
              contentType: "application/json",
              deliveryMode: 2,
              messageId: event.eventId,
              correlationId: event.eventId,
              timestamp: Date.now(),
            },
            (error) => (error ? reject(error) : resolve()),
          );
        });
        this.logger.log(`Published event ${event.eventId}`);
        return;
      } catch (error) {
        lastError = error;
        this.channel = undefined;
        this.connection = undefined;
        this.logger.warn(`Publish attempt ${attempt}/${attempts} failed for ${event.eventId}`);
        await this.delay(attempt * 500);
      }
    }

    throw lastError;
  }

  private async getChannel(): Promise<ConfirmChannel> {
    if (this.channel) {
      return this.channel;
    }

    const url = this.config.getOrThrow<string>("RABBITMQ_URL");
    this.connection = await connect(url);
    this.channel = await this.connection.createConfirmChannel();
    await this.channel.assertExchange(NOTIFICATION_EXCHANGE, "direct", { durable: true });
    return this.channel;
  }

  private getNumberConfig(key: string, fallback: number): number {
    const value = this.config.get<string | number>(key);
    const parsed = typeof value === "number" ? value : Number(value ?? fallback);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
