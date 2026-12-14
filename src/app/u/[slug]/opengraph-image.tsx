import { ImageResponse } from "next/og";
import { prisma } from "@/lib/db";
import { formatBRL } from "@/lib/utils";
import { isDarkHexColor, parseWishlistTheme } from "@/lib/wishlists/theme";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function WishlistOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const list = await prisma.wishlist.findUnique({
    where: { slug },
    include: {
      user: { select: { name: true } },
      items: {
        include: {
          product: {
            select: { currentPriceCents: true, marketplace: true },
          },
        },
      },
    },
  });

  if (!list || !list.isPublic) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "#111318",
            color: "#FFFFFF",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ fontSize: 48, fontWeight: 800 }}>Radar de Ofertas</div>
          <div style={{ fontSize: 24, color: "#9CA3AF", marginTop: 16 }}>
            Monitoramento de preços &amp; cupons no Brasil
          </div>
        </div>
      ),
      { ...size }
    );
  }

  const theme = parseWishlistTheme(list.themeJson);
  const bannerDark = isDarkHexColor(theme.bannerBg);
  const accentDark = isDarkHexColor(theme.accentColor);
  const author = list.displayAuthor?.trim() || list.user.name;

  const prices = list.items.map((i) => i.product.currentPriceCents).filter((p) => p > 0);
  const lowestPrice = prices.length > 0 ? Math.min(...prices) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background:
            theme.bannerStyle === "gradient"
              ? `linear-gradient(135deg, ${theme.bannerBg} 0%, ${theme.bannerBgSecondary ?? theme.accentColor} 145%)`
              : theme.bannerBg,
          color: bannerDark ? "#FFFFFF" : "#111318",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: 999,
              backgroundColor: theme.accentColor,
              color: accentDark ? "#FFFFFF" : "#111318",
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            Curadoria por {author}
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, opacity: 0.85 }}>
            RADAR DE OFERTAS
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1.08 }}>
            {list.title}
          </div>
          {list.description && (
            <div style={{ fontSize: 28, opacity: 0.88, maxWidth: 960 }}>
              {list.description.slice(0, 140)}
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: bannerDark
              ? "2px solid rgba(255,255,255,0.18)"
              : "2px solid rgba(17,19,24,0.12)",
            paddingTop: 28,
          }}
        >
          <div style={{ display: "flex", gap: 36, fontSize: 24, fontWeight: 700 }}>
            <span>{list.items.length} oferta(s) verificada(s)</span>
            {lowestPrice !== null && (
              <span>A partir de {formatBRL(lowestPrice)}</span>
            )}
          </div>
          <div style={{ fontSize: 22, opacity: 0.8 }}>
            Mercado Livre • Amazon • Shopee
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
