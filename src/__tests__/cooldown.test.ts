import { describe, expect, it } from "vitest";
import { evaluateNotificationCooldown } from "@/lib/notifications/cooldown";
import { createMonitorSchema } from "@/lib/validation/schemas";

describe("Notification Cooldown Anti-Spam & Digest Restrictions", () => {
  it("allows alert when never alerted before", () => {
    const res = evaluateNotificationCooldown({
      lastAlertedAt: null,
      lastAlertedPriceCents: null,
      currentPriceCents: 10000,
      cooldownHours: 24,
    });
    expect(res.allowed).toBe(true);
  });

  it("blocks duplicate alerts within cooldown window for same price", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    const twoHoursAgo = new Date("2026-12-12T10:00:00Z");

    const res = evaluateNotificationCooldown({
      lastAlertedAt: twoHoursAgo,
      lastAlertedPriceCents: 10000,
      currentPriceCents: 10000,
      cooldownHours: 24,
      now,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("Cooldown anti-spam");
  });

  it("allows alert override during cooldown if price drops >= 5% further", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    const twoHoursAgo = new Date("2026-12-12T10:00:00Z");

    const res = evaluateNotificationCooldown({
      lastAlertedAt: twoHoursAgo,
      lastAlertedPriceCents: 10000,
      currentPriceCents: 9200, // -8% extra drop
      cooldownHours: 24,
      now,
    });
    expect(res.allowed).toBe(true);
  });

  it("allows alert once cooldown window has elapsed", () => {
    const now = new Date("2026-12-13T13:00:00Z");
    const yesterday = new Date("2026-12-12T10:00:00Z");

    const res = evaluateNotificationCooldown({
      lastAlertedAt: yesterday,
      lastAlertedPriceCents: 10000,
      currentPriceCents: 10000,
      cooldownHours: 24,
      now,
    });
    expect(res.allowed).toBe(true);
  });

  it("restricts periodic digests to EMAIL or TELEGRAM (rejects WHATSAPP)", () => {
    const invalid = createMonitorSchema.safeParse({
      url: "https://www.amazon.com.br/dp/B0CFPWLGF2",
      targetPriceReais: 700,
      alertChannel: "WHATSAPP",
      digestFrequency: "WEEKLY",
      digestChannel: "WHATSAPP",
    });
    expect(invalid.success).toBe(false);

    const valid = createMonitorSchema.safeParse({
      url: "https://www.amazon.com.br/dp/B0CFPWLGF2",
      targetPriceReais: 700,
      alertChannel: "WHATSAPP",
      digestFrequency: "WEEKLY",
      digestChannel: "EMAIL",
    });
    expect(valid.success).toBe(true);
  });
});
