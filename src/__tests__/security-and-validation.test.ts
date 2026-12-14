import { describe, expect, it } from "vitest";
import { validateSafeWebhookUrl } from "@/lib/broadcasts/webhook-sender";
import { createManualBroadcastSchema } from "@/lib/validation/schemas";
import { normalizeProductUrl } from "@/lib/marketplaces/url-parser";

describe("Audit Fixes — Security & Domain Validation", () => {
  it("blocks SSRF private/internal/HTTP webhook URLs and permits public HTTPS", () => {
    expect(validateSafeWebhookUrl("http://api.telegram.org/bot123/sendMessage").valid).toBe(false);
    expect(validateSafeWebhookUrl("https://localhost:8080/hook").valid).toBe(false);
    expect(validateSafeWebhookUrl("https://127.0.0.1/hook").valid).toBe(false);
    expect(validateSafeWebhookUrl("https://169.254.169.254/latest/meta-data").valid).toBe(false);
    expect(validateSafeWebhookUrl("https://192.168.1.10/evolution").valid).toBe(false);
    expect(validateSafeWebhookUrl("https://10.0.0.5/internal").valid).toBe(false);
    expect(
      validateSafeWebhookUrl("https://api.telegram.org/bot12345/sendMessage").valid
    ).toBe(true);
  });

  it("rejects manual broadcast deals where promoPriceReais >= originalPriceReais", () => {
    const invalidEqual = createManualBroadcastSchema.safeParse({
      url: "https://www.amazon.com.br/dp/B0CFPWLGF2",
      originalPriceReais: 500,
      promoPriceReais: 500,
    });
    expect(invalidEqual.success).toBe(false);

    const invalidHigher = createManualBroadcastSchema.safeParse({
      url: "https://www.amazon.com.br/dp/B0CFPWLGF2",
      originalPriceReais: 400,
      promoPriceReais: 550,
    });
    expect(invalidHigher.success).toBe(false);

    const valid = createManualBroadcastSchema.safeParse({
      url: "https://www.amazon.com.br/dp/B0CFPWLGF2",
      originalPriceReais: 849,
      promoPriceReais: 649,
      couponCode: "KINDLE50",
    });
    expect(valid.success).toBe(true);
  });

  it("gives clear guidance when user pastes shortened Amazon or Shopee URLs", () => {
    expect(() => normalizeProductUrl("https://amzn.to/3XyZ123")).toThrow(
      /Links encurtados da Amazon/
    );
    expect(() => normalizeProductUrl("https://shope.ee/9AbCdEf")).toThrow(
      /Links encurtados da Shopee/
    );
  });
});
