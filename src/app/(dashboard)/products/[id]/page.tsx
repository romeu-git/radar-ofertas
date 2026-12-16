import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  AlertTriangle,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Link2,
  MousePointerClick,
  CheckCircle2,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/auth/guards";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import { readMaterializedIntelligence } from "@/lib/intelligence/materialize";
import { findBestCouponForOffer } from "@/lib/intelligence/best-deal";
import { computeBuySignal } from "@/lib/intelligence/buy-signal";
import {
  formatBRL,
  formatDateTimeBR,
  formatPercent,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";
import { PriceHistoryChart } from "@/components/products/price-history-chart";
import { EditMonitorForm } from "@/components/products/edit-monitor-form";
import { CalibratePriceForm } from "@/components/products/calibrate-price-form";
import { PaymentSimulatorCard } from "@/components/products/payment-simulator-card";
import { BuyWithCouponButton } from "@/components/deals/buy-with-coupon-button";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { ProductIconPicker } from "@/components/products/product-icon-picker";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  const windowStart = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const [product, activeCoupons] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        snapshots: {
          where: { checkedAt: { gte: windowStart } },
          orderBy: { checkedAt: "asc" },
          take: 365,
        },
        monitors: {
          where: { userId: user.id },
        },
      },
    }),
    prisma.coupon.findMany({
      where: { isActive: true },
    }),
  ]);

  if (!product) {
    notFound();
  }

  const monitor = product.monitors[0] ?? null;
  const affiliate = rewriteToAffiliateUrl(product.canonicalUrl);
  const intelligence = readMaterializedIntelligence(product);
  const bestCoupon = findBestCouponForOffer(
    {
      marketplace: product.marketplace,
      category: product.category,
      currentPriceCents: product.currentPriceCents,
      inStock: product.inStock,
    },
    activeCoupons
  );
  const buySignal = computeBuySignal({
    currentPriceCents: product.currentPriceCents,
    effectivePriceCents: bestCoupon
      ? bestCoupon.netPriceCents
      : product.currentPriceCents,
    allTimeLowCents: intelligence.allTimeLowCents,
    average30dCents: intelligence.averagePriceCents,
    isAtAllTimeLow: intelligence.isAtAllTimeLow,
    isFakePromo: intelligence.fakePromo.isFakePromo,
    inStock: product.inStock,
    couponDiscountCents: bestCoupon?.discountCents ?? 0,
  });

  const recentSnapshots = [...product.snapshots].reverse().slice(0, 12);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Voltar ao dashboard
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-price">
            <MousePointerClick className="h-3 w-3 text-[#D63010] dark:text-[#FF4D2D]" />
            {product.clickCount} cliques afiliados
          </Badge>
          <BuyWithCouponButton
            productId={product.id}
            couponCode={intelligence.fakePromo.isFakePromo ? null : bestCoupon?.code}
            source="PRODUCT_DETAIL"
            variant={intelligence.fakePromo.isFakePromo ? "secondary" : "success"}
            size="sm"
            label={
              !intelligence.fakePromo.isFakePromo && bestCoupon
                ? `Pegar ${bestCoupon.code} + Ir`
                : "Abrir na loja (link afiliado)"
            }
          />
        </div>
      </div>

      {/* Cabeçalho do Produto */}
      <Card>
        <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row gap-5 items-start md:items-center justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <ProductThumbnail
                imageUrl={product.imageUrl}
                customIcon={product.customIcon}
                alt={product.title}
                size="lg"
              />
              <ProductIconPicker
                productId={product.id}
                productTitle={product.title}
                imageUrl={product.imageUrl}
                customIcon={product.customIcon}
              />
            </div>
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <MarketplaceTag marketplace={product.marketplace} />
                <span className="text-xs font-mono text-[#57534E]">
                  {product.externalId}
                </span>
                {product.inStock ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Disponível
                  </Badge>
                ) : (
                  <Badge variant="secondary">Indisponível</Badge>
                )}
                {intelligence.isAtAllTimeLow && !intelligence.fakePromo.isFakePromo && (
                  <Badge variant="success">
                    <Sparkles className="h-3 w-3" />
                    Menor preço histórico
                  </Badge>
                )}
              </div>
              <h1 className="text-xl font-bold text-[#111827] leading-snug">
                {product.title}
              </h1>
              <p className="text-xs text-[#57534E]">
                Vendedor:{" "}
                <strong className="text-[#111827]">
                  {product.sellerName ?? "Não informado"}
                </strong>{" "}
                • Última verificação: {formatDateTimeBR(product.lastCheckedAt)}
              </p>
            </div>
          </div>

          <div className="text-left md:text-right shrink-0">
            {product.originalPriceCents &&
              product.originalPriceCents > product.currentPriceCents && (
                <p className="text-sm line-through text-[#78716C] font-price">
                  De {formatBRL(product.originalPriceCents)}
                </p>
              )}
            <p
              className={`text-3xl font-bold font-price ${
                intelligence.fakePromo.isFakePromo
                  ? "text-[#B91C1C]"
                  : intelligence.isAtAllTimeLow
                    ? "text-[#065F46]"
                    : "text-[#111827]"
              }`}
            >
              {formatBRL(product.currentPriceCents)}
            </p>
            <div className="mt-1.5 flex md:justify-end">
              {product.priceSource === "MOCK" ? (
                <Badge variant="warning">Preço simulado (Mock)</Badge>
              ) : product.priceSource === "MANUAL" ? (
                <Badge variant="outline">Calibrado manualmente</Badge>
              ) : (
                <Badge variant="accent">API Oficial</Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {user.role === "ADMIN" && (
        <CalibratePriceForm
          productId={product.id}
          currentPriceCents={product.currentPriceCents}
          priceSource={product.priceSource}
        />
      )}

      {/* Banner de Falsa Promoção */}
      {intelligence.fakePromo.isFakePromo && (
        <div className="rounded-lg border border-[#B91C1C]/30 border-l-4 border-l-[#B91C1C] bg-[#FDECEC] p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#B91C1C]">
                Alerta de Falsa Promoção Detectada
              </h2>
              <Badge variant="destructive">
                Risco {intelligence.fakePromo.severity === "HIGH" ? "Alto" : "Moderado"}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-[#7F1D1D] leading-relaxed">
              {intelligence.fakePromo.reason}
            </p>
          </div>
        </div>
      )}

      {/* Indicadores Automáticos de Inteligência */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="label-caps text-[#57534E]">Menor Preço Histórico</p>
            <p className="text-2xl font-bold text-[#065F46] font-price">
              {formatBRL(intelligence.allTimeLowCents)}
            </p>
            <p className="text-[11px] text-[#57534E]">
              Em {formatDateTimeBR(intelligence.allTimeLowAt)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="label-caps text-[#57534E]">Preço Médio (30 dias)</p>
            <p className="text-2xl font-bold text-[#111827] font-price">
              {formatBRL(intelligence.averagePriceCents)}
            </p>
            <p className="text-[11px] text-[#57534E] font-price">
              Máximo: {formatBRL(intelligence.allTimeHighCents)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="label-caps text-[#57534E]">Variação (30 dias)</p>
            <div className="flex items-center gap-1.5">
              {(intelligence.change30dPercent ?? 0) <= 0 ? (
                <TrendingDown className="h-5 w-5 text-[#065F46]" />
              ) : (
                <TrendingUp className="h-5 w-5 text-[#B91C1C]" />
              )}
              <p
                className={`text-2xl font-bold font-price ${
                  (intelligence.change30dPercent ?? 0) <= 0
                    ? "text-[#065F46]"
                    : "text-[#B91C1C]"
                }`}
              >
                {formatPercent(intelligence.change30dPercent, true)}
              </p>
            </div>
            <p className="text-[11px] text-[#57534E]">
              {intelligence.snapshotCount} snapshots coletados
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1.5">
            <p className="label-caps text-[#57534E]">Score de Compra (0–100)</p>
            <div>
              <Badge
                variant={
                  buySignal.tone === "emerald"
                    ? "success"
                    : buySignal.tone === "crimson"
                      ? "destructive"
                      : buySignal.tone === "amber"
                        ? "warning"
                        : buySignal.tone === "blue"
                          ? "accent"
                          : "secondary"
                }
              >
                {buySignal.label}
              </Badge>
            </div>
            <p className="text-[11px] text-[#57534E] leading-snug">
              {buySignal.reason}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Simulador de Preço Real: Pix + Cashback vs. Parcelado sem Juros */}
      <PaymentSimulatorCard
        storePriceCents={product.currentPriceCents}
        bestCouponCode={bestCoupon?.code ?? null}
        bestCouponDiscountCents={bestCoupon?.discountCents ?? 0}
      />

      {/* Gráfico Interativo */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Linha do tempo de preços</CardTitle>
          <CardDescription>
            Evolução diária dos snapshots imutáveis comparada à média histórica e ao seu preço-alvo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PriceHistoryChart
            snapshots={product.snapshots.map((s) => ({
              id: s.id,
              priceCents: s.priceCents,
              originalPriceCents: s.originalPriceCents,
              inStock: s.inStock,
              sellerName: s.sellerName,
              checkedAt: s.checkedAt.toISOString(),
            }))}
            averagePriceCents={intelligence.averagePriceCents}
            targetPriceCents={monitor?.targetPriceCents ?? null}
          />
        </CardContent>
      </Card>

      {/* Link de Afiliado + Regras */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#047857] dark:text-[#22C55E]" />
              Motor de Afiliados (Link Reescrito)
            </CardTitle>
            <CardDescription>
              Todo clique e alerta usa automaticamente a URL abaixo com sua tag ({affiliate.appliedTag ?? "via .env"}).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <p className="label-caps text-[#475569] dark:text-[#94A3B8]">
                URL Canônica Normalizada
              </p>
              <p className="text-xs font-mono bg-[#EEF2F7] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 rounded-lg p-2.5 break-all text-[#111827] dark:text-[#F8FAFC]">
                {affiliate.cleanUrl}
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="label-caps text-[#047857] dark:text-[#22C55E]">
                URL Final com Tag de Afiliado
              </p>
              <p className="text-xs font-mono bg-[#ECFDF5] dark:bg-[#22C55E]/10 border border-[#059669]/25 dark:border-[#22C55E]/30 rounded-lg p-2.5 break-all text-[#047857] dark:text-[#4ADE80]">
                {affiliate.affiliateUrl}
              </p>
            </div>
          </CardContent>
        </Card>

        {monitor && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Regras do monitoramento</CardTitle>
              <CardDescription>
                Ajuste preço-alvo, queda percentual, canal de disparo e cooldown anti-spam.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <EditMonitorForm monitor={monitor} />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Tabela de Snapshots Recentes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Últimos snapshots registrados (imutáveis)</CardTitle>
          <CardDescription>
            Auditoria das verificações mais recentes gravadas pelo worker.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-white/10 text-left">
                  <th className="pb-2.5 label-caps text-[#475569] dark:text-[#94A3B8]">Data / Hora</th>
                  <th className="pb-2.5 label-caps text-[#475569] dark:text-[#94A3B8]">Preço</th>
                  <th className="pb-2.5 label-caps text-[#475569] dark:text-[#94A3B8]">Preço &ldquo;De&rdquo;</th>
                  <th className="pb-2.5 label-caps text-[#475569] dark:text-[#94A3B8]">Estoque</th>
                  <th className="pb-2.5 label-caps text-[#475569] dark:text-[#94A3B8]">Vendedor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10">
                {recentSnapshots.map((s) => (
                  <tr key={s.id} className="text-xs sm:text-sm">
                    <td className="py-2.5 text-[#475569] dark:text-[#94A3B8] font-price">
                      {formatDateTimeBR(s.checkedAt)}
                    </td>
                    <td className="py-2.5 font-semibold text-[#111827] dark:text-[#F8FAFC] font-price">
                      {formatBRL(s.priceCents)}
                    </td>
                    <td className="py-2.5 text-[#64748B] dark:text-[#94A3B8] font-price">
                      {formatBRL(s.originalPriceCents)}
                    </td>
                    <td className="py-2.5">
                      <Badge variant={s.inStock ? "success" : "secondary"}>
                        {s.inStock ? "Em estoque" : "Esgotado"}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-[#475569] dark:text-[#94A3B8]">
                      {s.sellerName ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
