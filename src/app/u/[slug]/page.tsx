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
  Clock,
  Info,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { findBestCouponForOffer } from "@/lib/intelligence/best-deal";
import { computeBuySignal } from "@/lib/intelligence/buy-signal";
import {
  formatBRL,
  formatDateTimeBR,
  formatRelativeTimeBR,
} from "@/lib/utils";
import {
  buildWishlistWhatsAppUrl,
  getBannerInlineStyle,
  getCardRadiusClass,
  isDarkHexColor,
  isSafeWishlistBackgroundUrl,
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
  const nowMs = Date.now();

  const containerWidthClass =
    theme.layout === "compact"
      ? "max-w-5xl"
      : theme.layout === "grid"
        ? "max-w-4xl"
        : "max-w-2xl";

  const gridClass =
    theme.layout === "compact"
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      : theme.layout === "grid"
        ? "grid-cols-1 md:grid-cols-2"
        : "grid-cols-1";

  const enrichedItems = list.items.map((item) => {
    const bestCoupon = !item.product.isFakePromo
      ? findBestCouponForOffer(
          {
            marketplace: item.product.marketplace,
            category: item.product.category,
            currentPriceCents: item.product.currentPriceCents,
            inStock: item.product.inStock,
          },
          activeCoupons
        )
      : null;
    const effectivePriceCents = bestCoupon
      ? bestCoupon.netPriceCents
      : item.product.currentPriceCents;

    let previousPriceCents: number | null = null;
    if (!item.product.isFakePromo) {
      if (
        item.product.originalPriceCents &&
        item.product.originalPriceCents > effectivePriceCents
      ) {
        previousPriceCents = item.product.originalPriceCents;
      } else if (
        bestCoupon &&
        item.product.currentPriceCents > effectivePriceCents
      ) {
        previousPriceCents = item.product.currentPriceCents;
      }
    }

    const discountPercent =
      previousPriceCents && previousPriceCents > effectivePriceCents
        ? Math.round(
            ((previousPriceCents - effectivePriceCents) / previousPriceCents) *
              100
          )
        : null;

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
      previousPriceCents,
      discountPercent:
        discountPercent && discountPercent >= 1 ? discountPercent : null,
      buySignal,
      lastCheckedRelative: formatRelativeTimeBR(
        item.product.lastCheckedAt,
        nowMs
      ),
      lastCheckedAbsolute: formatDateTimeBR(item.product.lastCheckedAt),
    };
  });

  const displayViewsCount = list.viewsCount + (countedNewView ? 1 : 0);
  const whatsappShareUrl = buildWishlistWhatsAppUrl({
    title: list.title,
    description: list.description,
    url: publicUrl,
    itemCount: enrichedItems.length,
  });

  // Upload em disco congelado na v1: renderiza apenas fundos CSS/SVG seguros
  const rawBgUrl = theme.backgroundImageUrl?.trim() ?? "";
  const hasSafeCssBgImage =
    Boolean(rawBgUrl) &&
    !rawBgUrl.startsWith("/api/uploads/wishlists/") &&
    isSafeWishlistBackgroundUrl(rawBgUrl);

  return (
    <div
      className="min-h-screen transition-colors relative"
      style={{
        backgroundColor: theme.pageBg,
        color: pageIsDark ? "#F8FAFC" : "#111827",
        ...(hasSafeCssBgImage
          ? {
              backgroundImage: `url("${rawBgUrl}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : {}),
      }}
    >
      {/* Top Bar limpa — sem botão WhatsApp duplicado */}
      <header className="bg-[#0B0F19]/92 backdrop-blur-md text-white border-b border-white/10 sticky top-0 z-20">
        <div className={`${containerWidthClass} mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4`}>
          <Link href="/" className="flex items-center gap-2.5">
            <div
              className="h-8 w-8 rounded-lg flex items-center justify-center shadow-md"
              style={{
                backgroundColor: theme.accentColor,
                color: accentIsDark ? "#FFFFFF" : "#111827",
              }}
            >
              <Radar className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-bold leading-none">
                Radar de Ofertas
              </span>
              <span className="block text-[10px] uppercase tracking-widest text-white/70 mt-0.5">
                Vitrine Verificada
              </span>
            </div>
          </Link>

          <Link
            href="/login"
            className="text-xs font-semibold px-3.5 py-2 rounded-lg bg-white/10 border border-white/15 hover:bg-white/20 text-white transition-colors"
          >
            Criar meu Radar
          </Link>
        </div>
      </header>

      {/* Layout Mobile-First Linktree de Ofertas (padrão 1 coluna; respeita personalização grid/compact do dono) */}
      <main className={`${containerWidthClass} mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 relative z-10`}>
        {/* Hero Personalizável da Vitrine */}
        <section
          className={`${cardRadiusClass} p-6 sm:p-7 border relative overflow-hidden shadow-lg space-y-4`}
          style={bannerInlineStyle}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold"
                style={{
                  backgroundColor: theme.accentColor,
                  color: accentIsDark ? "#FFFFFF" : "#111827",
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Curadoria por {authorDisplay}
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono"
                style={{
                  backgroundColor: bannerTextIsDark
                    ? "rgba(17,24,39,0.08)"
                    : "rgba(255,255,255,0.14)",
                }}
              >
                <Eye className="h-3.5 w-3.5" />
                {displayViewsCount} visitas
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              {list.title}
            </h1>

            {list.description && (
              <p className="text-sm opacity-90 whitespace-pre-line leading-relaxed">
                {list.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs opacity-90">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
                Preços verificados automaticamente
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Ticket className="h-4 w-4" />
                Cupom elegível aplicado em 1 clique
              </span>
            </div>
          </div>

          {/* Único botão de compartilhamento da página + Monitorar todos */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] text-[#052E16] hover:bg-[#20BD5A] px-4 py-2.5 text-xs font-bold shadow-sm transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Compartilhar no WhatsApp
            </a>
            {enrichedItems.length > 0 && (
              <CloneWishlistButton
                wishlistId={list.id}
                itemCount={enrichedItems.length}
                slug={list.slug}
              />
            )}
          </div>
        </section>

        {/* Aviso de Afiliado visível (Compliance) */}
        <div
          className="rounded-xl border px-4 py-2.5 text-xs flex items-start gap-2"
          style={{
            backgroundColor: cardIsDark
              ? "rgba(22,28,44,0.86)"
              : "rgba(255,255,255,0.88)",
            borderColor: theme.cardBorder,
            color: cardIsDark ? "#CBD5E1" : "#475569",
          }}
        >
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#EA3815]" />
          <p>
            <strong style={{ color: cardIsDark ? "#F8FAFC" : "#111827" }}>
              Aviso de afiliado:
            </strong>{" "}
            esta vitrine usa links de programas de afiliados (Mercado Livre, Amazon Brasil e Shopee). Você paga exatamente o mesmo preço da loja e apoia esta curadoria.
          </p>
        </div>

        {/* Lista Linktree 1 Coluna de Ofertas */}
        {enrichedItems.length === 0 ? (
          <div
            className={`${cardRadiusClass} border p-10 text-center text-sm`}
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.cardBorder,
              color: cardIsDark ? "#CBD5E1" : "#475569",
            }}
          >
            Esta vitrine ainda não possui ofertas publicadas.
          </div>
        ) : (
          <div className={`grid ${gridClass} gap-4`}>
            {enrichedItems.map((item) => {
              const signalClass =
                item.buySignal.tone === "emerald"
                  ? "bg-[#ECFDF5] text-[#047857] border-[#047857]/25"
                  : item.buySignal.tone === "blue"
                    ? "bg-[#EFF6FF] text-[#1E40AF] border-[#1E40AF]/25"
                    : item.buySignal.tone === "amber"
                      ? "bg-[#FEF3C7] text-[#92400E] border-[#92400E]/25"
                      : item.buySignal.tone === "crimson"
                        ? "bg-[#FEF2F2] text-[#B91C1C] border-[#B91C1C]/25"
                        : "bg-[#EEF2F7] text-[#475569] border-[#CBD5E1]";

              return (
                <article
                  key={item.id}
                  className={`perf-list-item ${cardRadiusClass} border p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4`}
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.cardBorder,
                    color: cardIsDark ? "#F8FAFC" : "#111827",
                  }}
                >
                  {/* Foto + Metadados + Título */}
                  <div className="flex items-start gap-4">
                    <ProductThumbnail
                      imageUrl={item.product.imageUrl}
                      customIcon={item.product.customIcon}
                      alt={item.product.title}
                      size="lg"
                    />

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <MarketplaceTag marketplace={item.product.marketplace} />
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${signalClass}`}
                          title={item.buySignal.reason}
                        >
                          {item.buySignal.label}
                        </span>
                        {item.product.isAtAllTimeLow && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#059669]/25 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                            <TrendingDown className="h-3 w-3" />
                            Mínima histórica
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-bold leading-snug line-clamp-2">
                        {item.product.title}
                      </h2>

                      {/* Data/hora relativa da última verificação (confiança nos dados) */}
                      <p
                        className="inline-flex items-center gap-1.5 text-xs"
                        style={{
                          color: cardIsDark ? "#94A3B8" : "#475569",
                        }}
                        title={`Última verificação: ${item.lastCheckedAbsolute}`}
                      >
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        Verificado {item.lastCheckedRelative}
                      </p>

                      {item.note && (
                        <p
                          className="text-xs pl-2.5 py-1.5 rounded-r leading-relaxed"
                          style={{
                            borderLeft: `3px solid ${theme.accentColor}`,
                            backgroundColor: cardIsDark
                              ? "rgba(255,255,255,0.06)"
                              : "rgba(17,24,39,0.04)",
                            color: cardIsDark ? "#E2E8F0" : "#334155",
                          }}
                        >
                          {item.note}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Preço Gigante + Botão Grande Mobile-First */}
                  <div
                    className={`pt-4 border-t flex flex-col justify-between gap-4 ${
                      theme.layout === "list"
                        ? "sm:flex-row sm:items-end"
                        : "mt-auto"
                    }`}
                    style={{
                      borderColor: cardIsDark
                        ? "rgba(255,255,255,0.10)"
                        : "#E2E8F0",
                    }}
                  >
                    <div className="space-y-1">
                      {(item.previousPriceCents || item.discountPercent) && (
                        <div className="flex items-center gap-2">
                          {item.previousPriceCents && (
                            <span
                              className="text-xs line-through font-price"
                              style={{
                                color: cardIsDark ? "#94A3B8" : "#475569",
                              }}
                            >
                              {formatBRL(item.previousPriceCents)}
                            </span>
                          )}
                          {item.discountPercent && (
                            <span className="inline-flex items-center rounded-full bg-[#ECFDF5] border border-[#059669]/25 text-[#047857] px-2 py-0.5 text-xs font-extrabold font-price">
                              -{item.discountPercent}%
                            </span>
                          )}
                        </div>
                      )}

                      <p
                        className="text-3xl font-extrabold font-price tracking-tight leading-none"
                        style={{
                          color: item.product.isFakePromo
                            ? "#DC2626"
                            : item.product.isAtAllTimeLow || item.bestCoupon
                              ? cardIsDark
                                ? "#22C55E"
                                : "#047857"
                              : cardIsDark
                                ? "#F8FAFC"
                                : "#111827",
                        }}
                      >
                        {formatBRL(item.effectivePriceCents)}
                      </p>

                      {item.bestCoupon && (
                        <p
                          className="text-xs font-semibold pt-0.5"
                          style={{
                            color: cardIsDark ? "#4ADE80" : "#047857",
                          }}
                        >
                          Cupom {item.bestCoupon.code} (-
                          {formatBRL(item.bestCoupon.discountCents)})
                        </p>
                      )}
                    </div>

                    <BuyWithCouponButton
                      productId={item.product.id}
                      couponCode={item.bestCoupon?.code ?? null}
                      source="WISHLIST"
                      variant="default"
                      size="lg"
                      className={`min-h-[46px] px-6 text-sm font-bold rounded-xl shadow-md ${
                        theme.layout === "list" ? "w-full sm:w-auto" : "w-full"
                      }`}
                      label={
                        item.bestCoupon
                          ? `Cupom ${item.bestCoupon.code} + Ver oferta`
                          : "Ver oferta agora"
                      }
                    />
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <footer
          className="pt-4 pb-6 text-center text-xs leading-relaxed"
          style={{ color: pageIsDark ? "#94A3B8" : "#475569" }}
        >
          Transparência: os links desta vitrine utilizam programas de afiliados do Radar de Ofertas sem custo adicional para você. Preços e disponibilidade sujeitos à alteração pela loja.
        </footer>
      </main>
    </div>
  );
}
