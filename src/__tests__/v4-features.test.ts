import { describe, expect, it } from "vitest";
import { isAutomatedBotUserAgent } from "@/lib/security/bot-guard";
import { resolveGroupBroadcastUrl } from "@/lib/broadcasts/formatter";
import {
  isValidProductIconId,
  hasRecognizedListingImage,
} from "@/lib/products/product-icons";
import {
  DEFAULT_WISHLIST_THEME,
  isDarkHexColor,
  parseWishlistTheme,
  wishlistThemeSchema,
} from "@/lib/wishlists/theme";
import { getPlanEntitlements } from "@/lib/billing/entitlements";

describe("Anti-Bot / Click-Fraud Guard em /api/out", () => {
  it("detecta crawlers e bots de preview de links (WhatsApp, Telegram, Googlebot)", () => {
    expect(isAutomatedBotUserAgent("WhatsApp/2.23.20.0 A")).toBe(true);
    expect(isAutomatedBotUserAgent("TelegramBot (like TwitterBot)")).toBe(true);
    expect(isAutomatedBotUserAgent("facebookexternalhit/1.1")).toBe(true);
    expect(isAutomatedBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isAutomatedBotUserAgent("curl/8.4.0")).toBe(true);
  });

  it("permite navegadores reais de desktop e mobile", () => {
    expect(
      isAutomatedBotUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"
      )
    ).toBe(false);
    expect(
      isAutomatedBotUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148"
      )
    ).toBe(false);
  });
});

describe("Links Rastreáveis de Grupos (source=GROUP)", () => {
  it("usa /api/out/[productId]?source=GROUP quando NEXT_PUBLIC_APP_URL é HTTPS público", () => {
    const url = resolveGroupBroadcastUrl({
      productId: "prod_123",
      affiliateUrl: "https://www.amazon.com.br/dp/B09HM94VDS?tag=radar-20",
      couponCode: "TECH10",
      appUrlOverride: "https://radarofertas.com.br/",
    });
    expect(url).toBe(
      "https://radarofertas.com.br/api/out/prod_123?source=GROUP&coupon=TECH10"
    );
  });

  it("mantém link de afiliado direto quando em localhost", () => {
    const affiliateUrl = "https://www.amazon.com.br/dp/B09HM94VDS?tag=radar-20";
    const url = resolveGroupBroadcastUrl({
      productId: "prod_123",
      affiliateUrl,
      appUrlOverride: "http://localhost:3000",
    });
    expect(url).toBe(affiliateUrl);
  });
});

describe("Ícones Personalizados de Produtos e Fallback de Imagem", () => {
  it("valida allowlist de ícones e detecta imagens reconhecidas vs placeholder", () => {
    expect(isValidProductIconId("headphones")).toBe(true);
    expect(isValidProductIconId("laptop")).toBe(true);
    expect(isValidProductIconId("<script>alert(1)</script>")).toBe(false);

    expect(hasRecognizedListingImage(null)).toBe(false);
    expect(hasRecognizedListingImage("/products/default.svg")).toBe(false);
    expect(hasRecognizedListingImage("https://http2.mlstatic.com/D_NQ_NP_123.webp")).toBe(true);
  });
});

describe("Personalização de Vitrines (Tema Seguro + Auto-Contraste WCAG + Entitlements)", () => {
  it("valida hex colors e rejeita CSS injection", () => {
    expect(
      wishlistThemeSchema.safeParse({
        ...DEFAULT_WISHLIST_THEME,
        pageBg: "#0F172A",
        accentColor: "#146EB4",
      }).success
    ).toBe(true);

    expect(
      wishlistThemeSchema.safeParse({
        ...DEFAULT_WISHLIST_THEME,
        pageBg: "red; background:url(javascript:alert(1))",
      }).success
    ).toBe(false);

    expect(parseWishlistTheme("json-quebrado")).toEqual(DEFAULT_WISHLIST_THEME);
  });

  it("calcula luminância para contraste automático (claro vs escuro)", () => {
    expect(isDarkHexColor("#111318")).toBe(true);
    expect(isDarkHexColor("#146EB4")).toBe(true);
    expect(isDarkHexColor("#F8F9FC")).toBe(false);
    expect(isDarkHexColor("#FFE600")).toBe(false);
  });

  it("aplica limite de vitrines por plano (FREE: 2, PRO: 20, AGENCY: 100)", () => {
    expect(getPlanEntitlements("FREE").maxWishlists).toBe(2);
    expect(getPlanEntitlements("PRO").maxWishlists).toBe(20);
    expect(getPlanEntitlements("AGENCY").maxWishlists).toBe(100);
  });
});
