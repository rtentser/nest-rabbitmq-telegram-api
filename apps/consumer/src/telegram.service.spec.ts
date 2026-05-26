import { ConfigService } from "@nestjs/config";
import { NotificationEvent } from "@app/contracts";
import { TelegramService } from "./telegram.service";

describe("TelegramService", () => {
  const event: NotificationEvent = {
    eventId: "154b59d8-0e4a-4a68-8ffb-50943456d326",
    type: "telegram.notification.requested",
    occurredAt: "2026-05-26T02:05:34.682Z",
    payload: {
      title: "Telegram delivery test",
      message: "Numeric chat id works from Nest RabbitMQ service",
    },
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("sends a plain text message to the configured default chat", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true } as Response);
    const service = new TelegramService(
      createConfig({ TELEGRAM_BOT_TOKEN: "token", TELEGRAM_DEFAULT_CHAT_ID: "1085927532" }),
    );

    await service.sendNotification(event);

    expect(fetchMock).toHaveBeenCalledWith("https://api.telegram.org/bottoken/sendMessage", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: "1085927532",
        text: "Telegram delivery test\nNumeric chat id works from Nest RabbitMQ service\n\nEvent: 154b59d8-0e4a-4a68-8ffb-50943456d326",
      }),
    });
  });

  it("prefers the event chat id over the default chat", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true } as Response);
    const service = new TelegramService(
      createConfig({ TELEGRAM_BOT_TOKEN: "token", TELEGRAM_DEFAULT_CHAT_ID: "default-chat" }),
    );

    await service.sendNotification({ ...event, payload: { ...event.payload, chatId: "event-chat" } });

    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(String(init?.body))).toMatchObject({ chat_id: "event-chat" });
  });

  it("does not call Telegram when credentials are incomplete", async () => {
    const fetchMock = jest.spyOn(global, "fetch");
    const service = new TelegramService(createConfig({ TELEGRAM_DEFAULT_CHAT_ID: "1085927532" }));

    await service.sendNotification(event);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws Telegram API errors so the consumer can retry", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => '{"ok":false,"description":"Bad Request: chat not found"}',
    } as Response);
    const service = new TelegramService(
      createConfig({ TELEGRAM_BOT_TOKEN: "token", TELEGRAM_DEFAULT_CHAT_ID: "1085927532" }),
    );

    await expect(service.sendNotification(event)).rejects.toThrow("Telegram API responded with 400");
  });
});

function createConfig(values: Record<string, string>): ConfigService {
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}
