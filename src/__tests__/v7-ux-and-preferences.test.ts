import { describe, it, expect } from "vitest";
import { getMarketplaceTagStyle } from "@/components/ui/marketplace-tag";
import {
  BANNER_STYLE_PRESETS,
  CARD_RADIUS_PRESETS,
  WISHLIST_THEME_PRESETS,
  buildWishlistWhatsAppUrl,
  getBannerInlineStyle,
  getCardRadiusClass,
  isSafeWishlistBackgroundUrl,
  wishlistThemeSchema,
} from "@/lib/wishlists/theme";

describe("v7 — Tags Oficiais de Marketplace (Inline Hex Anti-Purge)", () => {
  it("retorna as cores exatas da Shopee (#EE4D2D com texto branco)", () => {
    const style = getMarketplaceTagStyle("SHOPEE");
    expect(style.backgroundColor).toBe("#EE4D2D");
    expect(style.color).toBe("#FFFFFF");
    expect(style.borderColor).toBe("#D0011B");
  });

  it("retorna as cores exatas da Amazon Brasil (Azul Prime #146EB4 com texto branco)", () => {
    const style = getMarketplaceTagStyle("AMAZON");
    expect(style.backgroundColor).toBe("#146EB4");
    expect(style.color).toBe("#FFFFFF");
    expect(style.borderColor).toBe("#0F5A96");
  });

  it("retorna as cores exatas do Mercado Livre (#FFE600 com texto #2D3277)", () => {
    const style = getMarketplaceTagStyle("MERCADO_LIVRE");
    expect(style.backgroundColor).toBe("#FFE600");
    expect(style.color).toBe("#2D3277");
    expect(style.borderColor).toBe("#E6CF00");
  });
});

describe("v7 — Vitrines Personalizáveis (5 presets banner/cantos, fundo seguro, WhatsApp)", () => {
  it("disponibiliza exatamente 5 presets de estilo de banner e 5 presets de cantos dos cards", () => {
    expect(BANNER_STYLE_PRESETS).toHaveLength(5);
    expect(CARD_RADIUS_PRESETS).toHaveLength(5);
    expect(WISHLIST_THEME_PRESETS.length).toBeGreaterThanOrEqual(10);

    for (const r of CARD_RADIUS_PRESETS) {
      expect(getCardRadiusClass(r.id)).toBe(r.radiusClass);
    }

    for (const b of BANNER_STYLE_PRESETS) {
      const style = getBannerInlineStyle({
        ...WISHLIST_THEME_PRESETS[0].theme,
        bannerStyle: b.id,
      });
      expect(style.background).toBeTruthy();
      expect(style.color).toBeTruthy();
    }
  });

  it("valida URLs de imagem de fundo bloqueando XSS, data URI, SSRF interno e CSS injection", () => {
    expect(isSafeWishlistBackgroundUrl("/backgrounds/pastel-aurora.svg")).toBe(true);
    expect(
      isSafeWishlistBackgroundUrl(
        "/api/uploads/wishlists/550e8400-e29b-41d4-a716-446655440000.png"
      )
    ).toBe(true);
    expect(isSafeWishlistBackgroundUrl("https://images.unsplash.com/photo-123.jpg")).toBe(true);
    expect(isSafeWishlistBackgroundUrl("")).toBe(true);

    // Vetores inseguros devem ser bloqueados
    expect(isSafeWishlistBackgroundUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeWishlistBackgroundUrl("data:image/svg+xml,<svg/>")).toBe(false);
    expect(isSafeWishlistBackgroundUrl("http://127.0.0.1:3000/bg.png")).toBe(false);
    expect(isSafeWishlistBackgroundUrl("https://localhost/bg.png")).toBe(false);
    expect(
      isSafeWishlistBackgroundUrl('https://cdn.example.com/a.jpg") ; background: red')
    ).toBe(false);

    const badTheme = wishlistThemeSchema.safeParse({
      ...WISHLIST_THEME_PRESETS[0].theme,
      backgroundImageUrl: "javascript:alert(1)",
    });
    expect(badTheme.success).toBe(false);
  });

  it("monta link wa.me contendo título, descrição e URL pública da vitrine", () => {
    const waUrl = buildWishlistWhatsAppUrl({
      title: "Setup Home Office",
      description: "Seleção especial com cupons ativos",
      url: "https://radar.app/u/setup-home-office",
      itemCount: 4,
    });
    expect(waUrl.startsWith("https://wa.me/?text=")).toBe(true);
    const decoded = decodeURIComponent(waUrl.replace("https://wa.me/?text=", ""));
    expect(decoded).toContain("*Setup Home Office*");
    expect(decoded).toContain("Seleção especial com cupons ativos");
    expect(decoded).toContain("4 ofertas monitoradas");
    expect(decoded).toContain("https://radar.app/u/setup-home-office");
  });
});
