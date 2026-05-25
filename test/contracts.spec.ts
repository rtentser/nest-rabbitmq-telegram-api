import { createNotificationEvent } from "@app/contracts";

describe("createNotificationEvent", () => {
  it("creates an idempotent event with generated id", () => {
    const event = createNotificationEvent({ title: "Hello", message: "World" });

    expect(event.eventId).toEqual(expect.any(String));
    expect(event.type).toBe("telegram.notification.requested");
    expect(event.payload.title).toBe("Hello");
  });

  it("keeps caller supplied event id", () => {
    const event = createNotificationEvent({ title: "Hello", message: "World" }, "c4de27a4-5122-47fa-a704-06d14c056bd9");

    expect(event.eventId).toBe("c4de27a4-5122-47fa-a704-06d14c056bd9");
  });
});
