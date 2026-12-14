import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  Radar,
  TrendingDown,
  Ticket,
  ShieldCheck,
  Sparkles,
  Eye,
  MessageCircle,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { findBestCouponForOffer } from "@/lib/intelligence/best-deal";
import { computeBuySignal } from "@/lib/intelligence/buy-signal";
import { formatBRL } from "@/lib/utils";
import {
  buildWishlistWhatsAppUrl,
  getBannerInlineStyle,
  getCardRadiusClass,
  isDarkHexColor,
  parseWishlistTheme,
} from "@/lib/wishlists/theme";
import { isAutomatedBotUserAgent } from "@/lib/security/bot-guard";
import { sha256Hex } from "@/lib/security/crypto";
import { checkRateLimitDistributed } from "@/lib/security/rate-limit";
import { BuyWithCouponButton } from "@/components/deals/buy-with-coupon-button";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { CloneWishlistButton } from "@/components/lists/clone-wishlist-button";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const list = await prisma.wishlist.findUnique({
    where: { slug },
    select: {
      title: true,
      description: true,
      isPublic: true,
      displayAuthor: true,
      user: { select: { name: true } },
    },
  });

  if (!list || !list.isPublic) {
    return { title: "Vitrine não encontrada — Radar de Ofertas" };
  }

  const author = list.displayAuthor?.trim() || list.user.name;
  const desc =
    list.description ||
    `Ofertas monitoradas com histórico real e melhor cupom por ${author}.`;

  return {
    title: `${list.title} — Vitrine Radar de Ofertas`,
    description: desc,
    openGraph: {
      title: list.title,
      description: desc,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: list.title,
      description: desc,
    },
  };
}

export default async function PublicWishlistPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const list = await prisma.wishlist.findUnique({
    where: { slug },
    include: {
      user: {
        select: { name: true },
      },
      items: {
        include: {
          product: true,
        },
        orderBy: [{ position: "asc" }, { addedAt: "desc" }],
      },
    },
  });

  if (!list || !list.isPublic) {
    notFound();
  }

  // Deduplicação de visualizações por IP/hora + proteção anti-bot
  const reqHeaders = await headers();
  const ua = reqHeaders.get("user-agent");
  const rawIp =
    reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    reqHeaders.get("x-real-ip")?.trim() ||
    "127.0.0.1";
  const host = reqHeaders.get("host") || "localhost:3000";
  const proto = reqHeaders.get("x-forwarded-proto") || "http";
  const publicUrl = `${proto}://${host}/u/${list.slug}`;

  let countedNewView = false;
  if (!isAutomatedBotUserAgent(ua)) {
    const viewKey = `wishlist-view:${sha256Hex(`${rawIp}:${list.id}`)}`;
    const gate = await checkRateLimitDistributed(viewKey, 1, 60 * 60 * 1000);
    if (gate.allowed) {
      countedNewView = true;
      await prisma.wishlist
        .update({
          where: { id: list.id },
          data: { viewsCount: { increment: 1 } },
        })
        .catch(() => {});
    }
  }

  const activeCoupons = await prisma.coupon.findMany({
    where: { isActive: true },
  });

  const theme = parseWishlistTheme(list.themeJson);
  const pageIsDark = isDarkHexColor(theme.pageBg);
  const cardIsDark = isDarkHexColor(theme.cardBg);
  const accentIsDark = isDarkHexColor(theme.accentColor);
  const bannerInlineStyle = getBannerInlineStyle(theme);
  const bannerTextIsDark = bannerInlineStyle.color === "#111318";

  const authorDisplay = list.displayAuthor?.trim() || list.user.name;
  const cardRadiusClass = getCardRadiusClass(theme.cardRadius);

  const gridClass =
    theme.layout === "list"
      ? "grid-cols-1"
      : theme.layout === "compact"
        ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        : "grid-cols-1 md:grid-cols-2";

  const enrichedItems = list.items.map((item) => {
    const bestCoupon = findBestCouponForOffer(
      {
        marketplace: item.product.marketplace,
        category: item.product.category,
        currentPriceCents: item.product.currentPriceCents,
        inStock: item.product.inStock,
      },
      activeCoupons
    );
    const effectivePriceCents = bestCoupon
      ? bestCoupon.netPriceCents
      : item.product.currentPriceCents;
    const buySignal = computeBuySignal({
      currentPriceCents: item.product.currentPriceCents,
      effectivePriceCents,
      allTimeLowCents: item.product.allTimeLowCents,
      average30dCents: item.product.avg30dCents,
      isAtAllTimeLow: item.product.isAtAllTimeLow,
      isFakePromo: item.product.isFakePromo,
      inStock: item.product.inStock,
      couponDiscountCents: bestCoupon?.discountCents ?? 0,
    });
    return {
      ...item,
      bestCoupon,
      effectivePriceCents,
      buySignal,
    };
  });

  const displayViewsCount = list.viewsCount + (countedNewView ? 1 : 0);
  const whatsappShareUrl = buildWishlistWhatsAppUrl({
    title: list.title,
    description: list.description,
    url: publicUrl,
    itemCount: enrichedItems.length,
  });

  const hasBgImage = Boolean(theme.backgroundImageUrl?.trim());

  return (
    <div
      className="min-h-screen transition-colors relative"
      style={{
        backgroundColor: theme.pageBg,
        color: pageIsDark ? "#F3F4F6" : "#111318",
        ...(hasBgImage
          ? {
              backgroundImage: `url("${theme.backgroundImageUrl}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundAttachment: "fixed",
            }
          : {}),
      }}
    >
      {/* Top Bar */}
      <header className="bg-[#1C202A]/90 backdrop-blur-md text-white border-b border-white/10 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div
              className="h-8 w-8 rounded-lg flex items-center justify-center shadow-md"
              style={{
                backgroundColor: theme.accentColor,
                color: accentIsDark ? "#FFFFFF" : "#111318",
              }}
            >
              <Radar className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-bold leading-none">
                Radar de Ofertas
              </span>
              <span className="block text-[10px] uppercase tracking-widest text-white/60 mt-0.5">
                Vitrine Verificada
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-[#25D366] text-[#052E16] hover:bg-[#20BD5A] transition-colors shadow-sm"
              title="Compartilhar esta vitrine no WhatsApp"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>

            <Link
              href="/login"
              className="text-xs font-semibold px-3.5 py-2 rounded-lg bg-white/10 border border-white/15 hover:bg-white/20 text-white transition-colors"
            >
              Criar meu Radar grátis
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8 relative z-10">
        {/* Hero Personalizável da Vitrine (5 presets de estilo) */}
        <section
          className={`${cardRadiusClass} p-6 sm:p-8 border relative overflow-hidden shadow-lg`}
          style={bannerInlineStyle}
        >
          <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold"
                  style={{
                    backgroundColor: theme.accentColor,
                    color: accentIsDark ? "#FFFFFF" : "#111318",
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Curadoria por {authorDisplay}
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono"
                  style={{
                    backgroundColor: bannerTextIsDark
                      ? "rgba(17,19,24,0.08)"
                      : "rgba(255,255,255,0.14)",
                  }}
                >
                  <Eye className="h-3.5 w-3.5" />
                  {displayViewsCount} visitas
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {list.title}
              </h1>
              {list.description && (
                <p className="text-sm opacity-90 max-w-2xl whitespace-pre-line">
                  {list.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs opacity-85">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                  Preços monitorados em tempo real (Mercado Livre, Amazon e Shopee)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Ticket className="h-4 w-4" />
                  Melhor cupom elegível aplicado com 1 clique
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] text-[#052E16] hover:bg-[#20BD5A] px-3.5 py-2.5 text-xs font-bold shadow-sm transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                Enviar no WhatsApp
              </a>
              {enrichedItems.length > 0 && (
                <CloneWishlistButton
                  wishlistId={list.id}
                  itemCount={enrichedItems.length}
                  slug={list.slug}
                />
              )}
            </div>
          </div>
        </section>

        {/* Grade / Lista de Produtos Personalizada (na ordem definida pelo dono) */}
        {enrichedItems.length === 0 ? (
          <div
            className={`${cardRadiusClass} border p-10 text-center text-sm opacity-75 backdrop-blur-md`}
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.cardBorder,
              color: cardIsDark ? "#F3F4F6" : "#111318",
            }}
          >
            Esta vitrine ainda não possui ofertas publicadas.
          </div>
        ) : (
          <div className={`grid ${gridClass} gap-5`}>
            {enrichedItems.map((item) => {
              const signalClass =
                item.buySignal.tone === "emerald"
                  ? "bg-[#ECFDF5] text-[#047857] border-[#047857]/25"
                  : item.buySignal.tone === "blue"
                    ? "bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]/25"
                    : item.buySignal.tone === "amber"
                      ? "bg-[#FEF3C7] text-[#92400E] border-[#92400E]/25"
                      : item.buySignal.tone === "crimson"
                        ? "bg-[#FEF2F2] text-[#B91C1C] border-[#B91C1C]/25"
                        : "bg-[#F1F3F9] text-[#4B5563] border-[#D1D5DB]";

              return (
                <article
                  key={item.id}
                  className={`${cardRadiusClass} border p-5 shadow-xs hover:shadow-md transition-shadow flex ${
                    theme.layout === "list"
                      ? "flex-col sm:flex-row sm:items-center justify-between gap-4"
                      : "flex-col justify-between gap-4"
                  }`}
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.cardBorder,
                    color: cardIsDark ? "#F3F4F6" : "#111318",
                  }}
                >
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex items-start gap-4">
                      <ProductThumbnail
                        imageUrl={item.product.imageUrl}
                        customIcon={item.product.customIcon}
                        alt={item.product.title}
                        size="lg"
                      />

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <MarketplaceTag marketplace={item.product.marketplace} />
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${signalClass}`}
                            title={item.buySignal.reason}
                          >
                            {item.buySignal.label}
                          </span>
                          {item.product.isAtAllTimeLow && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] border border-[#059669]/25 text-[#059669] px-2 py-0.5 text-[10px] font-bold">
                              <TrendingDown className="h-3 w-3" />
                              Mínima histórica
                            </span>
                          )}
                        </div>
                        <h2 className="text-sm font-bold leading-snug line-clamp-2">
                          {item.product.title}
                        </h2>
                        {item.note && (
                          <p
                            className="text-xs pl-2.5 py-1 rounded-r opacity-90"
                            style={{
                              borderLeft: `3px solid ${theme.accentColor}`,
                              backgroundColor: cardIsDark
                                ? "rgba(255,255,255,0.06)"
                                : "rgba(17,19,24,0.03)",
                            }}
                          >
                            {item.note}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`${
                      theme.layout === "list"
                        ? "flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0"
                        : "pt-3 border-t flex items-end justify-between gap-3"
                    }`}
                    style={{
                      borderColor: cardIsDark
                        ? "rgba(255,255,255,0.1)"
                        : "#F1F3F9",
                    }}
                  >
                    <div>
                      {item.bestCoupon ? (
                        <>
                          <p className="text-xs opacity-60 line-through font-mono">
                            {formatBRL(item.product.currentPriceCents)}
                          </p>
                          <p className="text-2xl font-extrabold font-mono tracking-tight">
                            {formatBRL(item.effectivePriceCents)}
                          </p>
                          <p
                            className="text-[11px] font-semibold"
                            style={{
                              color: cardIsDark ? "#34D399" : "#059669",
                            }}
                          >
                            Cupom {item.bestCoupon.code} (-
                            {formatBRL(item.bestCoupon.discountCents)})
                          </p>
                        </>
                      ) : (
                        <>
                          {item.product.originalPriceCents &&
                            item.product.originalPriceCents >
                              item.product.currentPriceCents && (
                              <p className="text-xs opacity-60 line-through font-mono">
                                {formatBRL(item.product.originalPriceCents)}
                              </p>
                            )}
                          <p className="text-2xl font-extrabold font-mono tracking-tight">
                            {formatBRL(item.product.currentPriceCents)}
                          </p>
                        </>
                      )}
                    </div>

                    <BuyWithCouponButton
                      productId={item.product.id}
                      couponCode={item.bestCoupon?.code ?? null}
                      source="WISHLIST"
                      variant="default"
                      size="default"
                      label={
                        item.bestCoupon
                          ? `Cupom ${item.bestCoupon.code} + Ir`
                          : "Ver oferta"
                      }
                    />
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <footer className="pt-4 text-center text-xs opacity-70">
          Transparência: links desta vitrine utilizam programa de afiliados do Radar de Ofertas sem custo adicional para você.
        </footer>
      </main>
    </div>
  );
}
