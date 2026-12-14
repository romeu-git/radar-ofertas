"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";
import {
  TrendingDown,
  Package,
  AlertTriangle,
  Trash2,
  Search,
  Ticket,
  SlidersHorizontal,
  ChevronDown,
  Flame,
  QrCode,
  CreditCard,
  BellRing,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";
import { BuyWithCouponButton } from "@/components/deals/buy-with-coupon-button";
import { AddMonitorDialog } from "@/components/dashboard/add-monitor-dialog";
import { BulkImportDialog } from "@/components/dashboard/bulk-import-dialog";
import { ExtensionBanner } from "@/components/dashboard/extension-banner";
import { ProductIconPicker } from "@/components/products/product-icon-picker";
import { EditMonitorForm } from "@/components/products/edit-monitor-form";
import {
  MultiProductChart,
  DEFAULT_CHART_PRODUCTS,
  MAX_CHART_PRODUCTS,
  type ProductSeriesDTO,
} from "@/components/dashboard/multi-product-chart";
import {
  formatBRL,
  formatPercent,
  formatShortDateBR,
} from "@/lib/utils";
import { simulatePaymentOptions } from "@/lib/intelligence/payment-simulator";
import type { PriceIntelligenceSummary } from "@/lib/intelligence/price-analytics";
import type { BuySignalResult } from "@/lib/intelligence/buy-signal";

export interface DashboardMonitorItem {
  id: string;
  initialPriceCents: number;
  targetPriceCents: number | null;
  minDropPercent: number | null;
  notifyOnRestock: boolean;
  alertChannel: string;
  digestFrequency: string;
  digestChannel: string | null;
  cooldownHours: number;
  isActive: boolean;
  affiliateUrl: string;
  effectivePriceCents: number;
  isBestEffectiveDeal: boolean;
  bestCoupon: {
    code: string;
    discountCents: number;
    discountLabel: string;
  } | null;
  historyPoints: Array<{ dateKey: string; priceCents: number }>;
  buySignal: BuySignalResult;
  product: {
    id: string;
    marketplace: string;
    externalId: string;
    title: string;
    imageUrl: string | null;
    customIcon: string | null;
    currentPriceCents: number;
    originalPriceCents: number | null;
    inStock: boolean;
    sellerName: string | null;
    priceSource: string;
    clickCount: number;
  };
  intelligence: PriceIntelligenceSummary;
}

interface DashboardClientProps {
  monitors: DashboardMonitorItem[];
  chartSeries: ProductSeriesDTO[];
  initialSavedChartIds: string[] | null;
  kpis: {
    monitoredCount: number;
    realizedSavingsCents: number;
    discountedClicksCount: number;
    activeCouponsCount: number;
    onSaleCount: number;
    onSaleNames: string[];
  };
  isAdmin: boolean;
}

type ExpandedSubTab = "chart" | "payment" | "alerts" | null;

function getInstallmentLimitByMarketplace(marketplace: string): number {
  switch (marketplace) {
    case "AMAZON":
      return 10;
    case "MERCADO_LIVRE":
    case "SHOPEE":
    default:
      return 12;
  }
}

export function DashboardClient({
  monitors,
  chartSeries,
  initialSavedChartIds,
  kpis,
  isAdmin,
}: DashboardClientProps) {
  const router = useRouter();
  const [marketplaceFilter, setMarketplaceFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedSubTab, setExpandedSubTab] = useState<ExpandedSubTab>(null);

  // Dispara motion de fogo quando o usuário passa o mouse pela primeira vez sobre o produto destaque
  const [flameTriggeredIds, setFlameTriggeredIds] = useState<Record<string, boolean>>({});

  const [selectedChartIds, setSelectedChartIds] = useState<string[]>(() => {
    const available = new Set(chartSeries.map((s) => s.productId));
    if (initialSavedChartIds && initialSavedChartIds.length > 0) {
      const valid = initialSavedChartIds
        .filter((id) => available.has(id))
        .slice(0, MAX_CHART_PRODUCTS);
      if (valid.length > 0) return valid;
    }
    return chartSeries.slice(0, DEFAULT_CHART_PRODUCTS).map((s) => s.productId);
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      fetch("/api/auth/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chartSelectedIds: selectedChartIds }),
      }).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [selectedChartIds]);

  const countsByMkt = {
    ALL: monitors.length,
    MERCADO_LIVRE: monitors.filter(
      (m) => m.product.marketplace === "MERCADO_LIVRE"
    ).length,
    AMAZON: monitors.filter((m) => m.product.marketplace === "AMAZON").length,
    SHOPEE: monitors.filter((m) => m.product.marketplace === "SHOPEE").length,
  };

  const filtered = monitors.filter((m) => {
    const matchesMkt =
      marketplaceFilter === "ALL" || m.product.marketplace === marketplaceFilter;
    const matchesText =
      search.trim() === "" ||
      m.product.title.toLowerCase().includes(search.toLowerCase()) ||
      m.product.externalId.toLowerCase().includes(search.toLowerCase());
    return matchesMkt && matchesText;
  });

  function toggleProductExpand(monitorId: string) {
    if (expandedId === monitorId) {
      setExpandedId(null);
      setExpandedSubTab(null);
    } else {
      setExpandedId(monitorId);
      setExpandedSubTab(null);
    }
  }

  async function handleDelete(monitorId: string) {
    setDeletingId(monitorId);
    try {
      const res = await fetch(`/api/monitors/${monitorId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Não foi possível remover o monitoramento.");
        return;
      }
      toast.success("Monitoramento removido.");
      if (expandedId === monitorId) {
        setExpandedId(null);
        setExpandedSubTab(null);
      }
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho clean: sem eyebrow superior, título maior e botões alinhados ao subtítulo */}
      <div className="space-y-1">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14171F]">
          Seu Dashboard
        </h1>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-0.5">
          <p className="text-sm text-[#5A6275]">
            Acompanhe os preços em tempo real, aplique o melhor cupom em um clique.
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin">
                  <SlidersHorizontal className="h-4 w-4" />
                  Simular queda
                </Link>
              </Button>
            )}
            <BulkImportDialog />
            <AddMonitorDialog />
          </div>
        </div>
      </div>

      {/* Banner da Extensão (exclusivo do Dashboard) */}
      <ExtensionBanner />

      {/* BENTO INTEGRADO: Gráfico Área (8 col) + 4 KPIs Reconstruídos (4 col) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8">
          {chartSeries.length > 0 ? (
            <MultiProductChart
              series={chartSeries}
              selectedIds={selectedChartIds}
              onChangeSelected={setSelectedChartIds}
            />
          ) : (
            <Card className="h-full flex items-center justify-center p-10 text-sm text-[#64748B]">
              Adicione produtos para visualizar a evolução de preços em R$.
            </Card>
          )}
        </div>

        {/* 4 Caixas KPI Reconstruídas */}
        <div className="xl:col-span-4 grid grid-cols-2 gap-3.5">
          <Card className="flex flex-col justify-between p-4">
            <div className="flex items-center justify-between">
              <span className="h-9 w-9 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center">
                <Package className="h-4 w-4" />
              </span>
            </div>
            <div className="pt-3">
              <p className="text-3xl font-extrabold text-[#14171F] tabular-kpi leading-none">
                {kpis.monitoredCount}
              </p>
              <p className="text-xs font-semibold text-[#475569] mt-1.5">
                Monitorados
              </p>
            </div>
          </Card>

          {/* Economia real obtida pelos links e cupons da plataforma */}
          <Card className="flex flex-col justify-between p-4">
            <div className="flex items-center justify-between">
              <span className="h-9 w-9 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                <TrendingDown className="h-4 w-4" />
              </span>
              {kpis.discountedClicksCount > 0 && (
                <span className="text-[10px] font-bold text-[#059669]">
                  {kpis.discountedClicksCount}x
                </span>
              )}
            </div>
            <div className="pt-3">
              <p className="text-xl sm:text-2xl font-extrabold text-[#047857] font-price leading-none">
                {formatBRL(kpis.realizedSavingsCents)}
              </p>
              <p className="text-xs font-semibold text-[#475569] mt-1.5">
                Economia real
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-1">
                {kpis.discountedClicksCount > 0
                  ? "Obtida via links e cupons"
                  : "Clique em Cupom + Ir"}
              </p>
            </div>
          </Card>

          <Card className="flex flex-col justify-between p-4">
            <div className="flex items-center justify-between">
              <span className="h-9 w-9 rounded-xl bg-[#FDF2F8] text-[#DB2777] flex items-center justify-center">
                <Ticket className="h-4 w-4" />
              </span>
              <Link
                href="/coupons"
                className="text-[10px] font-bold uppercase tracking-wider text-[#DB2777] hover:underline"
              >
                Hub →
              </Link>
            </div>
            <div className="pt-3">
              <p className="text-3xl font-extrabold text-[#14171F] tabular-kpi leading-none">
                {kpis.activeCouponsCount}
              </p>
              <p className="text-xs font-semibold text-[#475569] mt-1.5">
                Cupons ativos
              </p>
            </div>
          </Card>

          {/* Promoções ativas nos produtos do cliente */}
          <Card className="flex flex-col justify-between p-4">
            <div className="flex items-center justify-between">
              <span className="h-9 w-9 rounded-xl bg-[#FFF7ED] text-[#EA580C] flex items-center justify-center">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#EA580C]">
                Agora
              </span>
            </div>
            <div className="pt-3">
              <p className="text-sm font-extrabold text-[#14171F] leading-snug">
                {kpis.onSaleCount > 0
                  ? `${kpis.onSaleCount} em promoção`
                  : "Sem promoções"}
              </p>
              <p className="text-[11px] text-[#64748B] mt-1 line-clamp-2 leading-tight">
                {kpis.onSaleNames.length > 0
                  ? kpis.onSaleNames.join(", ")
                  : "Avisaremos quando baixar"}
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL", label: "Todos", count: countsByMkt.ALL },
            {
              id: "MERCADO_LIVRE",
              label: "Mercado Livre",
              count: countsByMkt.MERCADO_LIVRE,
            },
            { id: "AMAZON", label: "Amazon Brasil", count: countsByMkt.AMAZON },
            { id: "SHOPEE", label: "Shopee", count: countsByMkt.SHOPEE },
          ].map((tab) => {
            const active = marketplaceFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMarketplaceFilter(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-state border ${
                  active
                    ? "bg-[#14171F] text-white border-[#14171F] shadow-xs"
                    : "bg-white/75 text-[#475569] border-white/80 hover:bg-white hover:text-[#14171F]"
                }`}
              >
                {tab.label}
                <span
                  className={`ml-1.5 font-price ${
                    active ? "text-[#CBD5E1]" : "text-[#94A3B8]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto..."
            className="pl-9 bg-white/80"
          />
        </div>
      </div>

      {/* Lista de Produtos Monitorados */}
      {filtered.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[#475569]">
            Nenhum produto encontrado.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isFake = item.intelligence.fakePromo.isFakePromo;
            const isAllTimeLow =
              item.intelligence.isAtAllTimeLow && !isFake;
            const isBestDeal = item.isBestEffectiveDeal && !isFake;
            const isExpanded = expandedId === item.id;
            const flameOn = Boolean(flameTriggeredIds[item.id]);

            const maxInstallments = getInstallmentLimitByMarketplace(
              item.product.marketplace
            );
            const pixSim = isExpanded
              ? simulatePaymentOptions({
                  storePriceCents: item.product.currentPriceCents,
                  couponDiscountCents: item.bestCoupon?.discountCents ?? 0,
                  pixDiscountPercent: 5,
                  cashbackPercent: 4,
                  installmentsCount: maxInstallments,
                })
              : null;

            const inlineChartData = isExpanded
              ? item.historyPoints.map((p) => ({
                  date: formatShortDateBR(`${p.dateKey}T12:00:00Z`),
                  price: Number((p.priceCents / 100).toFixed(2)),
                }))
              : [];

            return (
              <Card
                key={item.id}
                onMouseEnter={() => {
                  if (isBestDeal && !flameTriggeredIds[item.id]) {
                    setFlameTriggeredIds((prev) => ({
                      ...prev,
                      [item.id]: true,
                    }));
                  }
                }}
                className={`perf-list-item overflow-hidden transition-all duration-state ${
                  isBestDeal
                    ? "!bg-[#0C0E14] !border-[#1F2430] text-white shadow-[0_14px_34px_rgba(12,14,20,0.28)]"
                    : isFake
                      ? "border-l-[3px] border-l-[#B91C1C]"
                      : isAllTimeLow
                        ? "border-l-[3px] border-l-[#10B981]"
                        : ""
                }`}
              >
                {/* Faixa de Melhor Preço Efetivo em Destaque (Preta com texto branco + motion de fogo) */}
                {isBestDeal && (
                  <div className="px-4 py-2 bg-gradient-to-r from-[#171A24] via-[#1C1414] to-[#171A24] border-b border-white/10 flex items-center gap-2 text-xs font-bold text-white">
                    <Flame
                      className={`h-4 w-4 text-[#F97316] shrink-0 ${
                        flameOn ? "flame-active" : ""
                      }`}
                    />
                    <span className="tracking-wide">
                      Melhor preço efetivo em destaque
                    </span>
                  </div>
                )}

                {/* Linha principal clicável */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleProductExpand(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleProductExpand(item.id);
                    }
                  }}
                  className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer transition-colors ${
                    isBestDeal ? "hover:bg-white/[0.03]" : "hover:bg-white/45"
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div onClick={(e) => e.stopPropagation()}>
                      <ProductIconPicker
                        productId={item.product.id}
                        productTitle={item.product.title}
                        imageUrl={item.product.imageUrl}
                        customIcon={item.product.customIcon}
                        compactTrigger
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <MarketplaceTag marketplace={item.product.marketplace} />

                        {isFake && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C]">
                            <AlertTriangle className="h-3 w-3" />
                            Falsa promoção
                          </span>
                        )}

                        {item.bestCoupon && !isFake && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono font-bold border border-dashed ${
                              isBestDeal
                                ? "bg-white/10 text-[#FDBA74] border-[#F97316]/60"
                                : "coupon-ticket"
                            }`}
                          >
                            <Ticket className="h-3 w-3" />
                            {item.bestCoupon.code} (-{formatBRL(item.bestCoupon.discountCents)})
                          </span>
                        )}
                      </div>

                      <h3
                        className={`text-[15px] font-semibold line-clamp-1 ${
                          isBestDeal ? "text-white" : "text-[#14171F]"
                        }`}
                      >
                        {item.product.title}
                      </h3>

                      <div
                        className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${
                          isBestDeal ? "text-[#9CA3AF]" : "text-[#64748B]"
                        }`}
                      >
                        <span>
                          Alvo:{" "}
                          <strong
                            className={`font-price ${
                              isBestDeal ? "text-white" : "text-[#14171F]"
                            }`}
                          >
                            {formatBRL(item.targetPriceCents)}
                          </strong>
                        </span>
                        <span>
                          30d:{" "}
                          <strong
                            className={`font-price ${
                              (item.intelligence.change30dPercent ?? 0) < 0
                                ? isBestDeal
                                  ? "text-[#34D399]"
                                  : "text-[#059669]"
                                : (item.intelligence.change30dPercent ?? 0) > 0
                                  ? "text-[#F87171]"
                                  : isBestDeal
                                    ? "text-white"
                                    : "text-[#14171F]"
                            }`}
                          >
                            {formatPercent(item.intelligence.change30dPercent, true)}
                          </strong>
                        </span>
                        {!item.product.inStock && (
                          <span className="text-[#F87171] font-semibold">
                            Esgotado
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Preço Efetivo + Ações */}
                  <div
                    className={`flex flex-wrap items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 ${
                      isBestDeal ? "border-white/10" : "border-[#E2E8F0]/70"
                    }`}
                  >
                    <div className="text-left lg:text-right min-w-[140px]">
                      {item.bestCoupon && !isFake ? (
                        <p
                          className={`text-xs line-through font-price ${
                            isBestDeal ? "text-[#9CA3AF]" : "text-[#94A3B8]"
                          }`}
                        >
                          {formatBRL(item.product.currentPriceCents)}
                        </p>
                      ) : (
                        item.product.originalPriceCents &&
                        item.product.originalPriceCents >
                          item.product.currentPriceCents && (
                          <p
                            className={`text-xs line-through font-price ${
                              isBestDeal ? "text-[#9CA3AF]" : "text-[#94A3B8]"
                            }`}
                          >
                            {formatBRL(item.product.originalPriceCents)}
                          </p>
                        )
                      )}
                      <p
                        className={`text-lg font-extrabold font-price leading-tight ${
                          isBestDeal
                            ? "text-white"
                            : isFake
                              ? "text-[#B91C1C]"
                              : isAllTimeLow || item.bestCoupon
                                ? "text-[#047857]"
                                : "text-[#14171F]"
                        }`}
                      >
                        {formatBRL(item.effectivePriceCents)}
                      </p>
                      {isAllTimeLow ? (
                        <p
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold mt-0.5 ${
                            isBestDeal ? "text-[#6EE7B7]" : "text-[#059669]"
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                          Menor preço histórico
                        </p>
                      ) : (
                        <p
                          className={`text-[11px] font-price ${
                            isBestDeal ? "text-[#9CA3AF]" : "text-[#64748B]"
                          }`}
                        >
                          Média {formatBRL(item.intelligence.averagePriceCents)}
                        </p>
                      )}
                    </div>

                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <BuyWithCouponButton
                        productId={item.product.id}
                        couponCode={isFake ? null : item.bestCoupon?.code}
                        source="DASHBOARD"
                        variant={isFake ? "secondary" : "success"}
                        className={
                          isBestDeal
                            ? `fire-cta-btn ${flameOn ? "fire-cta-active" : ""}`
                            : undefined
                        }
                        label={
                          !isFake && item.bestCoupon ? "Cupom + Ir" : "Oferta"
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(item.id)}
                        disabled={deletingId === item.id}
                        title="Remover monitoramento"
                        className={
                          isBestDeal
                            ? "text-white/60 hover:text-[#FCA5A5] hover:bg-white/10"
                            : undefined
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <button
                        type="button"
                        onClick={() => toggleProductExpand(item.id)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          isBestDeal
                            ? "text-white/70 hover:bg-white/10 hover:text-white"
                            : "text-[#64748B] hover:bg-white/70 hover:text-[#14171F]"
                        }`}
                        title={isExpanded ? "Recolher" : "Expandir"}
                        aria-expanded={isExpanded}
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                {/* DROPDOWN DO PRODUTO: mostra somente os cards iniciais clicáveis (sem Score de Compra e sem Vendedor/Canal) */}
                {isExpanded && (
                  <div
                    className={`border-t px-5 py-4 space-y-4 view-motion-in ${
                      isBestDeal
                        ? "border-white/10 bg-[#141720] text-white"
                        : "border-[#E2E8F0]/80 bg-white/65 text-[#14171F]"
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      {/* Card 1: Mínima & Média 30d -> clique abre o gráfico */}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSubTab((prev) =>
                            prev === "chart" ? null : "chart"
                          )
                        }
                        className={`text-left rounded-xl border p-3.5 transition-all ${
                          expandedSubTab === "chart"
                            ? isBestDeal
                              ? "border-[#F97316] bg-white/10"
                              : "border-[#5B5FC7] bg-[#EEF0FF]/70 ring-1 ring-[#5B5FC7]"
                            : isBestDeal
                              ? "border-white/15 bg-white/5 hover:bg-white/10"
                              : "border-[#E2E8F0] bg-white/90 hover:border-[#5B5FC7]/50"
                        }`}
                      >
                        <p
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            isBestDeal ? "text-[#9CA3AF]" : "text-[#64748B]"
                          }`}
                        >
                          Mínima &amp; Média 30d
                        </p>
                        <p
                          className={`text-sm font-bold font-price mt-1 ${
                            isBestDeal ? "text-[#6EE7B7]" : "text-[#059669]"
                          }`}
                        >
                          Mín: {formatBRL(item.intelligence.allTimeLowCents)}
                        </p>
                        <p
                          className={`text-[11px] font-price mt-0.5 ${
                            isBestDeal ? "text-[#CBD5E1]" : "text-[#64748B]"
                          }`}
                        >
                          Média: {formatBRL(item.intelligence.averagePriceCents)}
                        </p>
                      </button>

                      {/* Card 2: Estimativa Pix -> clique abre Pix + Cashback e Parcelado (10x/12x) */}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSubTab((prev) =>
                            prev === "payment" ? null : "payment"
                          )
                        }
                        className={`text-left rounded-xl border p-3.5 transition-all ${
                          expandedSubTab === "payment"
                            ? isBestDeal
                              ? "border-[#F97316] bg-white/10"
                              : "border-[#5B5FC7] bg-[#EEF0FF]/70 ring-1 ring-[#5B5FC7]"
                            : isBestDeal
                              ? "border-white/15 bg-white/5 hover:bg-white/10"
                              : "border-[#E2E8F0] bg-white/90 hover:border-[#5B5FC7]/50"
                        }`}
                      >
                        <p
                          className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                            isBestDeal ? "text-[#9CA3AF]" : "text-[#64748B]"
                          }`}
                        >
                          <QrCode className="h-3 w-3 text-[#10B981]" />
                          Estimativa Pix
                        </p>
                        {pixSim && (
                          <>
                            <p
                              className={`text-sm font-bold font-price mt-1 ${
                                isBestDeal ? "text-white" : "text-[#14171F]"
                              }`}
                            >
                              {formatBRL(pixSim.pixEffectiveCents)}
                            </p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                isBestDeal ? "text-[#CBD5E1]" : "text-[#64748B]"
                              }`}
                            >
                              Pix + cashback ou {maxInstallments}x s/ juros
                            </p>
                          </>
                        )}
                      </button>

                      {/* Card 3: Ajustar regras de alerta (substitui Vendedor & Canal) */}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSubTab((prev) =>
                            prev === "alerts" ? null : "alerts"
                          )
                        }
                        className={`text-left rounded-xl border p-3.5 transition-all ${
                          expandedSubTab === "alerts"
                            ? isBestDeal
                              ? "border-[#F97316] bg-white/10"
                              : "border-[#5B5FC7] bg-[#EEF0FF]/70 ring-1 ring-[#5B5FC7]"
                            : isBestDeal
                              ? "border-white/15 bg-white/5 hover:bg-white/10"
                              : "border-[#E2E8F0] bg-white/90 hover:border-[#5B5FC7]/50"
                        }`}
                      >
                        <p
                          className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                            isBestDeal ? "text-[#9CA3AF]" : "text-[#64748B]"
                          }`}
                        >
                          <BellRing className="h-3 w-3 text-[#5B5FC7]" />
                          Ajustar regras de alerta
                        </p>
                        <p
                          className={`text-sm font-bold mt-1 ${
                            isBestDeal ? "text-white" : "text-[#14171F]"
                          }`}
                        >
                          Alvo {formatBRL(item.targetPriceCents)}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            isBestDeal ? "text-[#CBD5E1]" : "text-[#64748B]"
                          }`}
                        >
                          Canal {item.alertChannel}
                        </p>
                      </button>
                    </div>

                    {/* Painel condicional ao clicar em Mínima & Média 30d */}
                    {expandedSubTab === "chart" && (
                      <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 text-[#14171F] space-y-2 view-motion-in">
                        <p className="text-xs font-bold">
                          Histórico de 30 dias (R$)
                        </p>
                        <div className="h-[190px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart
                              data={inlineChartData}
                              margin={{ top: 8, right: 10, left: 0, bottom: 0 }}
                            >
                              <defs>
                                <linearGradient
                                  id={`mini-${item.product.id}`}
                                  x1="0"
                                  y1="0"
                                  x2="0"
                                  y2="1"
                                >
                                  <stop offset="5%" stopColor="#5B5FC7" stopOpacity={0.25} />
                                  <stop offset="95%" stopColor="#5B5FC7" stopOpacity={0.02} />
                                </linearGradient>
                              </defs>
                              <XAxis
                                dataKey="date"
                                tick={{ fontSize: 10, fill: "#64748B" }}
                                tickLine={false}
                                axisLine={false}
                              />
                              <YAxis
                                tick={{ fontSize: 10, fill: "#64748B" }}
                                tickLine={false}
                                axisLine={false}
                                width={68}
                                tickFormatter={(v: number) => `R$ ${v}`}
                              />
                              <Tooltip
                                formatter={(value: number) => [
                                  formatBRL(Math.round(value * 100)),
                                  "Preço",
                                ]}
                              />
                              {item.targetPriceCents && (
                                <ReferenceLine
                                  y={item.targetPriceCents / 100}
                                  stroke="#059669"
                                  strokeDasharray="4 4"
                                />
                              )}
                              <Area
                                type="monotone"
                                dataKey="price"
                                stroke="#5B5FC7"
                                strokeWidth={2}
                                fill={`url(#mini-${item.product.id})`}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {/* Painel condicional ao clicar em Estimativa Pix */}
                    {expandedSubTab === "payment" && pixSim && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 view-motion-in">
                        <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 text-[#14171F] space-y-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#059669] flex items-center gap-1.5">
                            <QrCode className="h-3.5 w-3.5" />
                            Pix + Cashback estimado
                          </p>
                          <p className="text-xl font-extrabold font-price text-[#047857]">
                            {formatBRL(pixSim.pixEffectiveCents)}
                          </p>
                          <p className="text-xs text-[#5A6275]">
                            5% Pix (-{formatBRL(pixSim.pixDiscountCents)}) + 4% cashback (-{formatBRL(pixSim.pixCashbackCents)})
                          </p>
                        </div>

                        <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 text-[#14171F] space-y-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B5FC7] flex items-center gap-1.5">
                            <CreditCard className="h-3.5 w-3.5" />
                            Cartão sem juros ({maxInstallments}x)
                          </p>
                          <p className="text-xl font-extrabold font-price text-[#14171F]">
                            {maxInstallments}x de {formatBRL(pixSim.installmentMonthlyCents)}
                          </p>
                          <p className="text-xs text-[#5A6275]">
                            Total no cartão: {formatBRL(pixSim.installmentTotalCents)}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Painel condicional ao clicar em Ajustar regras de alerta */}
                    {expandedSubTab === "alerts" && (
                      <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 text-[#14171F] view-motion-in">
                        <EditMonitorForm
                          monitor={{
                            id: item.id,
                            targetPriceCents: item.targetPriceCents,
                            minDropPercent: item.minDropPercent,
                            alertChannel: item.alertChannel,
                            digestFrequency: item.digestFrequency,
                            digestChannel: item.digestChannel,
                            cooldownHours: item.cooldownHours,
                            notifyOnRestock: item.notifyOnRestock,
                            isActive: item.isActive,
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
