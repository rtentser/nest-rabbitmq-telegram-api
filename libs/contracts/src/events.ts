import { randomUUID } from "crypto";

export const NOTIFICATION_EXCHANGE = "notifications.exchange";
export const NOTIFICATION_QUEUE = "notifications.queue";
export const NOTIFICATION_FAILED_QUEUE = "notifications.failed";
export const NOTIFICATION_ROUTING_KEY = "notifications.event";

export interface NotificationPayload {
  chatId?: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationEvent {
  eventId: string;
  type: "telegram.notification.requested";
  occurredAt: string;
  payload: NotificationPayload;
}

export function createNotificationEvent(payload: NotificationPayload, eventId: string = randomUUID()): NotificationEvent {
  return {
    eventId,
    type: "telegram.notification.requested",
    occurredAt: new Date().toISOString(),
    payload,
  };
}
