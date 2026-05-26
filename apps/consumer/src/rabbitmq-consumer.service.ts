import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ChannelModel, ConfirmChannel, connect, ConsumeMessage } from "amqplib";
import {
  NotificationEvent,
  NOTIFICATION_EXCHANGE,
  NOTIFICATION_FAILED_QUEUE,
  NOTIFICATION_QUEUE,
  NOTIFICATION_ROUTING_KEY,
} from "@app/contracts";
import { TelegramService } from "./telegram.service";

@Injectable()
export class RabbitmqConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitmqConsumerService.name);
  private readonly processedEventIds = new Set<string>();
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;

  constructor(
    private readonly config: ConfigService,
    private readonly telegram: TelegramService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.consume();
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }

  private async consume(): Promise<void> {
    const url = this.config.getOrThrow<string>("RABBITMQ_URL");
    const connection = await connect(url);
    const channel = await connection.createConfirmChannel();

    this.connection = connection;
    this.channel = channel;

    await channel.assertExchange(NOTIFICATION_EXCHANGE, "direct", { durable: true });
    await channel.assertQueue(NOTIFICATION_QUEUE, { durable: true });
    await channel.assertQueue(NOTIFICATION_FAILED_QUEUE, { durable: true });
    await channel.bindQueue(NOTIFICATION_QUEUE, NOTIFICATION_EXCHANGE, NOTIFICATION_ROUTING_KEY);
    await channel.prefetch(this.getNumberConfig("RABBITMQ_PREFETCH", 5));

    await channel.consume(NOTIFICATION_QUEUE, (message) => void this.handleMessage(message), { noAck: false });
    this.logger.log(`Consumer is listening on ${NOTIFICATION_QUEUE}`);
  }

  private async handleMessage(message: ConsumeMessage | null): Promise<void> {
    if (!message || !this.channel) {
      return;
    }

    try {
      const event = this.parseMessage(message);
      if (this.processedEventIds.has(event.eventId)) {
        this.logger.warn(`Duplicate event ${event.eventId} ignored`);
        this.channel.ack(message);
        return;
      }

      await this.telegram.sendNotification(event);
      this.processedEventIds.add(event.eventId);
      this.channel.ack(message);
      this.logger.log(`Processed event ${event.eventId}`);
    } catch (error) {
      await this.retryOrFail(message, error);
    }
  }

  private parseMessage(message: ConsumeMessage): NotificationEvent {
    const event = JSON.parse(message.content.toString("utf8")) as NotificationEvent;
    if (!event.eventId || !event.payload?.title || !event.payload?.message) {
      throw new Error("Invalid notification event payload");
    }
    return event;
  }

  private async retryOrFail(message: ConsumeMessage, error: unknown): Promise<void> {
    if (!this.channel) {
      return;
    }

    const maxRetries = this.getNumberConfig("RABBITMQ_CONSUME_RETRIES", 3);
    const retryCount = Number(message.properties.headers?.["x-retry-count"] ?? 0);
    const eventId = message.properties.messageId ?? "unknown";
    const reason = error instanceof Error ? error.message : String(error);

    if (retryCount < maxRetries) {
      this.channel.publish(
        NOTIFICATION_EXCHANGE,
        NOTIFICATION_ROUTING_KEY,
        message.content,
        {
          ...message.properties,
          headers: { ...message.properties.headers, "x-retry-count": retryCount + 1 },
          persistent: true,
        },
      );
      await this.channel.waitForConfirms();
      this.channel.ack(message);
      this.logger.warn(`Retry ${retryCount + 1}/${maxRetries} scheduled for ${eventId}: ${reason}`);
      return;
    }

    this.channel.sendToQueue(NOTIFICATION_FAILED_QUEUE, message.content, {
      ...message.properties,
      headers: { ...message.properties.headers, "x-error": reason },
      persistent: true,
    });
    await this.channel.waitForConfirms();
    this.channel.ack(message);
    this.logger.error(`Event ${eventId} moved to ${NOTIFICATION_FAILED_QUEUE}: ${reason}`);
  }

  private getNumberConfig(key: string, fallback: number): number {
    const value = this.config.get<string | number>(key);
    const parsed = typeof value === "number" ? value : Number(value ?? fallback);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
}
