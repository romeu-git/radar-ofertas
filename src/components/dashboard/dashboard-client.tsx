"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  BellRing,
  Sparkles,
  LayoutGrid,
  List as ListIcon,
  LineChart,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";
import { BuyWithCouponButton } from "@/components/deals/buy-with-coupon-button";
import { AddMonitorDialog } from "@/components/dashboard/add-monitor-dialog";
import { BulkImportDialog } from "@/components/dashboard/bulk-import-dialog";
import { ProductIconPicker } from "@/components/products/product-icon-picker";
import { EditMonitorForm } from "@/components/products/edit-monitor-form";
import {
  MultiProductChart,
  DEFAULT_CHART_PRODUCTS,
  MAX_CHART_PRODUCTS,
  type ProductSeriesDTO,
} from "@/components/dashboard/multi-product-chart";
import { formatBRL } from "@/lib/utils";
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

type ViewMode = "grid" | "list";
const VIEW_STORAGE_KEY = "radar-dashboard-view";

function computeCleanDiscount(item: DashboardMonitorItem): {
  previousCents: number | null;
  discountPercent: number | null;
} {
  if (item.intelligence.fakePromo.isFakePromo) {
    return { previousCents: null, discountPercent: null };
  }

  let previousCents: number | null = null;
  if (
    item.product.originalPriceCents &&
    item.product.originalPriceCents > item.effectivePriceCents
  ) {
    previousCents = item.product.originalPriceCents;
  } else if (
    item.bestCoupon &&
    item.product.currentPriceCents > item.effectivePriceCents
  ) {
    previousCents = item.product.currentPriceCents;
  }

  if (!previousCents || previousCents <= item.effectivePriceCents) {
    return { previousCents: null, discountPercent: null };
  }

  const pct = Math.round(
    ((previousCents - item.effectivePriceCents) / previousCents) * 100
  );
  return {
    previousCents,
    discountPercent: pct >= 1 ? pct : null,
  };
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
  const [editingMonitor, setEditingMonitor] =
    useState<DashboardMonitorItem | null>(null);

  // Gráfico comparativo no topo: aberto por padrão com botão recolher/expandir
  const [chartExpanded, setChartExpanded] = useState(true);

  // Alternador Grade ↔ Lista com persistência local
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY);
      if (saved === "grid" || saved === "list") {
        setViewMode(saved);
      }
    } catch {
      // storage indisponível
    }
  }, []);

  function handleChangeViewMode(next: ViewMode) {
    setViewMode(next);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // storage indisponível
    }
  }

  // Efeito chamativo em ofertas realmente quentes (respeita prefers-reduced-motion via CSS)
  const [flameTriggeredIds, setFlameTriggeredIds] = useState<
    Record<string, boolean>
  >({});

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

  // Garante que PATCH /api/auth/preferences NUNCA dispare no mount inicial
  const hasUserChangedChartRef = useRef(false);

  function handleSelectedChartIdsChange(nextIds: string[]) {
    hasUserChangedChartRef.current = true;
    setSelectedChartIds(nextIds);
  }

  useEffect(() => {
    if (!hasUserChangedChartRef.current) return;
    const timer = setTimeout(() => {
      fetch("/api/auth/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chartSelectedIds: selectedChartIds }),
      }).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [selectedChartIds]);

  const onSaleSet = new Set(
    monitors
      .filter(
        (m) =>
          m.product.inStock &&
          !m.intelligence.fakePromo.isFakePromo &&
          (m.intelligence.isAtAllTimeLow ||
            Boolean(m.bestCoupon) ||
            (m.intelligence.change30dPercent ?? 0) <= -5)
      )
      .map((m) => m.id)
  );

  const countsByMkt = {
    ALL: monitors.length,
    ON_SALE: onSaleSet.size,
    MERCADO_LIVRE: monitors.filter(
      (m) => m.product.marketplace === "MERCADO_LIVRE"
    ).length,
    AMAZON: monitors.filter((m) => m.product.marketplace === "AMAZON").length,
    SHOPEE: monitors.filter((m) => m.product.marketplace === "SHOPEE").length,
  };

  const filtered = monitors.filter((m) => {
    const matchesMkt =
      marketplaceFilter === "ALL"
        ? true
        : marketplaceFilter === "ON_SALE"
          ? onSaleSet.has(m.id)
          : m.product.marketplace === marketplaceFilter;
    const matchesText =
      search.trim() === "" ||
      m.product.title.toLowerCase().includes(search.toLowerCase()) ||
      m.product.externalId.toLowerCase().includes(search.toLowerCase());
    return matchesMkt && matchesText;
  });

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
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho limpo e espaçoso (referência Hostinger/Omnisend) */}
      <div className="space-y-1.5">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
          Seu Dashboard
        </h1>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-0.5">
          <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
            Preços reais monitorados, desconto verificado e alertas direto no Telegram.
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

      {/* ExtensionBanner oculto na v1 (extensão Chrome MV3 congelada) */}

      {/* TOPO: Gráfico Comparativo Recolhível (aberto por padrão) + 4 KPIs */}
      {chartExpanded ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-8">
            {chartSeries.length > 0 ? (
              <MultiProductChart
                series={chartSeries}
                selectedIds={selectedChartIds}
                onChangeSelected={handleSelectedChartIdsChange}
                onCollapse={() => setChartExpanded(false)}
              />
            ) : (
              <Card className="h-full flex flex-col items-center justify-center p-10 text-center gap-2 text-sm text-[#475569] dark:text-[#94A3B8]">
                <LineChart className="h-7 w-7 text-[#EA3815]" />
                <p>Adicione produtos para visualizar a evolução de preços em R$.</p>
              </Card>
            )}
          </div>

          {/* 4 KPIs */}
          <div className="xl:col-span-4 grid grid-cols-2 gap-4">
            <Card className="flex flex-col justify-between p-5">
              <span className="h-9 w-9 rounded-xl bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center">
                <Package className="h-4 w-4" />
              </span>
              <div className="pt-4">
                <p className="text-3xl font-extrabold text-[#111827] dark:text-[#F8FAFC] tabular-kpi leading-none">
                  {kpis.monitoredCount}
                </p>
                <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mt-1.5">
                  Monitorados
                </p>
              </div>
            </Card>

            <Card className="flex flex-col justify-between p-5">
              <div className="flex items-center justify-between">
                <span className="h-9 w-9 rounded-xl bg-[#ECFDF5] dark:bg-[#22C55E]/15 text-[#047857] dark:text-[#22C55E] flex items-center justify-center">
                  <TrendingDown className="h-4 w-4" />
                </span>
                {kpis.discountedClicksCount > 0 && (
                  <span className="text-[11px] font-bold text-[#047857] dark:text-[#22C55E]">
                    {kpis.discountedClicksCount}x
                  </span>
                )}
              </div>
              <div className="pt-4">
                <p className="text-xl sm:text-2xl font-extrabold text-[#047857] dark:text-[#22C55E] font-price leading-none">
                  {formatBRL(kpis.realizedSavingsCents)}
                </p>
                <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mt-1.5">
                  Economia real
                </p>
              </div>
            </Card>

            <Card className="flex flex-col justify-between p-5">
              <div className="flex items-center justify-between">
                <span className="h-9 w-9 rounded-xl bg-[#FFF1EE] dark:bg-[#EA3815]/20 text-[#D63010] dark:text-[#FF4D2D] flex items-center justify-center">
                  <Ticket className="h-4 w-4" />
                </span>
                <Link
                  href="/coupons"
                  className="text-[11px] font-bold text-[#D63010] dark:text-[#FF4D2D] hover:underline"
                >
                  Hub →
                </Link>
              </div>
              <div className="pt-4">
                <p className="text-3xl font-extrabold text-[#111827] dark:text-[#F8FAFC] tabular-kpi leading-none">
                  {kpis.activeCouponsCount}
                </p>
                <p className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mt-1.5">
                  Cupons ativos
                </p>
              </div>
            </Card>

            <Card className="flex flex-col justify-between p-5">
              <div className="flex items-center justify-between">
                <span className="h-9 w-9 rounded-xl bg-[#FFF1EE] dark:bg-[#EA3815]/20 text-[#EA3815] dark:text-[#FF4D2D] flex items-center justify-center">
                  <Sparkles className="h-4 w-4" />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#D63010] dark:text-[#FF4D2D]">
                  Agora
                </span>
              </div>
              <div className="pt-4">
                <p className="text-sm font-extrabold text-[#111827] dark:text-[#F8FAFC] leading-snug">
                  {kpis.onSaleCount > 0
                    ? `${kpis.onSaleCount} em oferta`
                    : "Sem quedas hoje"}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-1 line-clamp-2 leading-tight">
                  {kpis.onSaleNames.length > 0
                    ? kpis.onSaleNames.join(", ")
                    : "Avisaremos quando baixar"}
                </p>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        /* Barra compacta quando o gráfico está recolhido */
        <Card className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-2 font-bold text-[#111827] dark:text-[#F8FAFC]">
              <LineChart className="h-4 w-4 text-[#EA3815]" />
              Evolução de Preços (recolhido)
            </span>
            <span className="text-[#475569] dark:text-[#94A3B8] font-price">
              {kpis.monitoredCount} monitorados • {kpis.onSaleCount} em oferta •{" "}
              <strong className="text-[#047857] dark:text-[#22C55E]">
                {formatBRL(kpis.realizedSavingsCents)}
              </strong>{" "}
              economizados
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setChartExpanded(true)}
          >
            <ChevronDown className="h-3.5 w-3.5" />
            Expandir gráfico
          </Button>
        </Card>
      )}

      {/* Barra Fixa de Busca, Filtros e Alternador Grade ↔ Lista */}
      <div className="sticky top-14 lg:top-2 z-20 glass-bar rounded-2xl border p-3 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL", label: "Todos", count: countsByMkt.ALL },
            { id: "ON_SALE", label: "Em oferta", count: countsByMkt.ON_SALE },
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
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors duration-state border ${
                  active
                    ? "bg-[#111827] text-white border-[#111827] dark:bg-[#D63010] dark:border-[#D63010]"
                    : "bg-white/85 text-[#475569] border-[#E2E8F0] hover:bg-white hover:text-[#111827] dark:bg-white/5 dark:text-[#94A3B8] dark:border-white/10 dark:hover:bg-white/10 dark:hover:text-[#F8FAFC]"
                }`}
              >
                {tab.label}
                <span
                  className={`ml-1.5 font-price ${
                    active
                      ? "text-white/80"
                      : "text-[#64748B] dark:text-[#94A3B8]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-64">
            <Search className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto..."
              className="pl-9 bg-white/90 dark:bg-[#161C2C]/90"
            />
          </div>

          {/* Alternador Grade ↔ Lista */}
          <div
            role="group"
            aria-label="Alternar visualização dos produtos"
            className="inline-flex items-center rounded-xl border border-[#E2E8F0] dark:border-white/10 bg-white/90 dark:bg-[#161C2C] p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => handleChangeViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              title="Visualização em Grade de Cards"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "grid"
                  ? "bg-[#111827] text-white dark:bg-[#D63010]"
                  : "text-[#475569] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Grade</span>
            </button>
            <button
              type="button"
              onClick={() => handleChangeViewMode("list")}
              aria-pressed={viewMode === "list"}
              title="Visualização em Lista Horizontal"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "list"
                  ? "bg-[#111827] text-white dark:bg-[#D63010]"
                  : "text-[#475569] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
              }`}
            >
              <ListIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lista</span>
            </button>
          </div>
        </div>
      </div>

      {/* Lista / Grade de Produtos Monitorados */}
      {filtered.length === 0 ? (
        <Card className="p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
            Nenhum produto encontrado para este filtro.
          </p>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
            Clique em &ldquo;Monitorar produto&rdquo; acima para acompanhar seu primeiro item.
          </p>
        </Card>
      ) : viewMode === "grid" ? (
        /* ==================== GRADE DE CARDS (RESPIRADA, FOCO NO PREÇO FINAL) ==================== */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const isFake = item.intelligence.fakePromo.isFakePromo;
            const isAllTimeLow = item.intelligence.isAtAllTimeLow && !isFake;
            const isBestDeal = item.isBestEffectiveDeal && !isFake;
            const flameOn = Boolean(flameTriggeredIds[item.id]);
            const { previousCents, discountPercent } =
              computeCleanDiscount(item);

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
                className={`perf-list-item card-lift overflow-hidden flex flex-col justify-between transition-all duration-state ${
                  isBestDeal
                    ? "ring-2 ring-[#EA3815]/50 dark:ring-[#FF4D2D]/60 shadow-[0_12px_32px_rgba(234,56,21,0.14)]"
                    : ""
                }`}
              >
                <div>
                  {/* Faixa de Oferta Quente (sem colorir o card com cor de loja) */}
                  {isBestDeal && (
                    <div className="px-5 py-2 bg-[#111827] dark:bg-[#0B0F19] border-b border-white/10 flex items-center gap-2 text-xs font-bold text-white">
                      <Flame
                        className={`h-4 w-4 text-[#FF4D2D] shrink-0 motion-reduce:animate-none ${
                          flameOn ? "flame-active" : ""
                        }`}
                      />
                      <span>Oferta quente — melhor preço efetivo</span>
                    </div>
                  )}

                  <div className="p-5 space-y-4">
                    {/* Topo: Foto + Tags limpas */}
                    <div className="flex items-start gap-3.5">
                      <ProductIconPicker
                        productId={item.product.id}
                        productTitle={item.product.title}
                        imageUrl={item.product.imageUrl}
                        customIcon={item.product.customIcon}
                        compactTrigger
                      />

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <MarketplaceTag
                            marketplace={item.product.marketplace}
                          />

                          {isFake && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] dark:bg-[#DC2626]/20 border border-[#DC2626]/25 px-2 py-0.5 text-[10px] font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
                              <AlertTriangle className="h-3 w-3" />
                              Falsa promoção
                            </span>
                          )}

                          {isAllTimeLow && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] dark:bg-[#22C55E]/15 border border-[#059669]/25 dark:border-[#22C55E]/30 px-2 py-0.5 text-[10px] font-bold text-[#047857] dark:text-[#4ADE80]">
                              Mínima histórica
                            </span>
                          )}

                          {!item.product.inStock && (
                            <span className="inline-flex items-center rounded-full bg-[#FEF2F2] dark:bg-[#DC2626]/20 px-2 py-0.5 text-[10px] font-bold text-[#DC2626] dark:text-[#FCA5A5]">
                              Esgotado
                            </span>
                          )}
                        </div>

                        <Link
                          href={`/products/${item.product.id}`}
                          className="block text-[15px] font-semibold leading-snug text-[#111827] dark:text-[#F8FAFC] hover:text-[#D63010] dark:hover:text-[#FF4D2D] line-clamp-2 transition-colors"
                        >
                          {item.product.title}
                        </Link>
                      </div>
                    </div>

                    {/* Bloco Protagonista: Preço final gigante + Preço anterior riscado + Selo -XX% */}
                    <div className="pt-1 space-y-1">
                      <div className="flex items-center gap-2 min-h-[20px]">
                        {previousCents ? (
                          <span className="text-xs line-through font-price text-[#475569] dark:text-[#94A3B8]">
                            {formatBRL(previousCents)}
                          </span>
                        ) : (
                          <span className="text-xs text-[#475569] dark:text-[#94A3B8]">
                            Alvo:{" "}
                            <strong className="font-price text-[#111827] dark:text-[#F8FAFC]">
                              {formatBRL(item.targetPriceCents)}
                            </strong>
                          </span>
                        )}

                        {discountPercent !== null && (
                          <span className="inline-flex items-center rounded-full bg-[#ECFDF5] dark:bg-[#22C55E]/15 border border-[#059669]/25 dark:border-[#22C55E]/30 px-2 py-0.5 text-xs font-extrabold font-price text-[#047857] dark:text-[#22C55E]">
                            -{discountPercent}%
                          </span>
                        )}
                      </div>

                      <p
                        className={`text-3xl font-extrabold font-price leading-none tracking-tight ${
                          isFake
                            ? "text-[#DC2626] dark:text-[#F87171]"
                            : isAllTimeLow || item.bestCoupon
                              ? "text-[#047857] dark:text-[#22C55E]"
                              : "text-[#111827] dark:text-[#F8FAFC]"
                        }`}
                      >
                        {formatBRL(item.effectivePriceCents)}
                      </p>

                      {item.bestCoupon && !isFake && (
                        <div className="pt-1">
                          <span className="coupon-ticket inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono font-bold">
                            <Ticket className="h-3 w-3" />
                            Cupom {item.bestCoupon.code} (-
                            {formatBRL(item.bestCoupon.discountCents)})
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Rodapé de Ações */}
                <div className="px-5 py-3.5 border-t border-[#E2E8F0] dark:border-white/10 bg-[#F6F8FC]/60 dark:bg-white/[0.02] flex items-center justify-between gap-2">
                  <BuyWithCouponButton
                    productId={item.product.id}
                    couponCode={isFake ? null : item.bestCoupon?.code}
                    source="DASHBOARD"
                    variant={isFake ? "secondary" : "default"}
                    size="default"
                    className={
                      isBestDeal
                        ? `flex-1 fire-cta-btn motion-reduce:animate-none ${
                            flameOn ? "fire-cta-active" : ""
                          }`
                        : "flex-1"
                    }
                    label={
                      !isFake && item.bestCoupon
                        ? "Cupom + Ver oferta"
                        : "Ver oferta"
                    }
                  />

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditingMonitor(item)}
                      title="Editar alerta"
                      aria-label="Editar alerta"
                    >
                      <BellRing className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      asChild
                      title="Detalhes, histórico e simulador Pix/parcelas"
                    >
                      <Link
                        href={`/products/${item.product.id}`}
                        aria-label="Ver detalhes do produto"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(item.id)}
                      disabled={deletingId === item.id}
                      title="Remover monitoramento"
                      aria-label="Remover monitoramento"
                      className="hover:text-[#DC2626] dark:hover:text-[#FCA5A5]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        /* ==================== LISTA HORIZONTAL ==================== */
        <div className="space-y-3">
          {filtered.map((item) => {
            const isFake = item.intelligence.fakePromo.isFakePromo;
            const isAllTimeLow = item.intelligence.isAtAllTimeLow && !isFake;
            const isBestDeal = item.isBestEffectiveDeal && !isFake;
            const flameOn = Boolean(flameTriggeredIds[item.id]);
            const { previousCents, discountPercent } =
              computeCleanDiscount(item);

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
                    ? "ring-2 ring-[#EA3815]/50 dark:ring-[#FF4D2D]/60 shadow-[0_10px_28px_rgba(234,56,21,0.12)]"
                    : ""
                }`}
              >
                {isBestDeal && (
                  <div className="px-5 py-1.5 bg-[#111827] dark:bg-[#0B0F19] border-b border-white/10 flex items-center gap-2 text-xs font-bold text-white">
                    <Flame
                      className={`h-3.5 w-3.5 text-[#FF4D2D] shrink-0 motion-reduce:animate-none ${
                        flameOn ? "flame-active" : ""
                      }`}
                    />
                    <span>Oferta quente — melhor preço efetivo</span>
                  </div>
                )}

                <div className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <ProductIconPicker
                      productId={item.product.id}
                      productTitle={item.product.title}
                      imageUrl={item.product.imageUrl}
                      customIcon={item.product.customIcon}
                      compactTrigger
                    />

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <MarketplaceTag marketplace={item.product.marketplace} />

                        {isFake && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] dark:bg-[#DC2626]/20 border border-[#DC2626]/25 px-2 py-0.5 text-[10px] font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
                            <AlertTriangle className="h-3 w-3" />
                            Falsa promoção
                          </span>
                        )}

                        {isAllTimeLow && (
                          <span className="inline-flex items-center rounded-full bg-[#ECFDF5] dark:bg-[#22C55E]/15 border border-[#059669]/25 px-2 py-0.5 text-[10px] font-bold text-[#047857] dark:text-[#4ADE80]">
                            Mínima histórica
                          </span>
                        )}

                        {item.bestCoupon && !isFake && (
                          <span className="coupon-ticket inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono font-bold">
                            <Ticket className="h-3 w-3" />
                            {item.bestCoupon.code}
                          </span>
                        )}

                        {!item.product.inStock && (
                          <span className="text-[11px] font-bold text-[#DC2626] dark:text-[#FCA5A5]">
                            Esgotado
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/products/${item.product.id}`}
                        className="block text-[15px] font-semibold text-[#111827] dark:text-[#F8FAFC] hover:text-[#D63010] dark:hover:text-[#FF4D2D] line-clamp-1 transition-colors"
                      >
                        {item.product.title}
                      </Link>

                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                        Alvo:{" "}
                        <strong className="font-price text-[#111827] dark:text-[#F8FAFC]">
                          {formatBRL(item.targetPriceCents)}
                        </strong>{" "}
                        • Canal {item.alertChannel}
                      </p>
                    </div>
                  </div>

                  {/* Preço Grande + Selo de Desconto + Ações */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#E2E8F0] dark:border-white/10">
                    <div className="text-left lg:text-right min-w-[160px]">
                      <div className="flex items-center lg:justify-end gap-1.5">
                        {previousCents && (
                          <span className="text-xs line-through font-price text-[#475569] dark:text-[#94A3B8]">
                            {formatBRL(previousCents)}
                          </span>
                        )}
                        {discountPercent !== null && (
                          <span className="inline-flex items-center rounded-full bg-[#ECFDF5] dark:bg-[#22C55E]/15 border border-[#059669]/25 px-2 py-0.5 text-[11px] font-extrabold font-price text-[#047857] dark:text-[#22C55E]">
                            -{discountPercent}%
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-2xl font-extrabold font-price leading-tight ${
                          isFake
                            ? "text-[#DC2626] dark:text-[#F87171]"
                            : isAllTimeLow || item.bestCoupon
                              ? "text-[#047857] dark:text-[#22C55E]"
                              : "text-[#111827] dark:text-[#F8FAFC]"
                        }`}
                      >
                        {formatBRL(item.effectivePriceCents)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <BuyWithCouponButton
                        productId={item.product.id}
                        couponCode={isFake ? null : item.bestCoupon?.code}
                        source="DASHBOARD"
                        variant={isFake ? "secondary" : "default"}
                        className={
                          isBestDeal
                            ? `fire-cta-btn motion-reduce:animate-none ${
                                flameOn ? "fire-cta-active" : ""
                              }`
                            : undefined
                        }
                        label={
                          !isFake && item.bestCoupon ? "Cupom + Ir" : "Oferta"
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditingMonitor(item)}
                        title="Editar alerta"
                        aria-label="Editar alerta"
                      >
                        <BellRing className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        title="Detalhes completos e simulador Pix/parcelas"
                      >
                        <Link
                          href={`/products/${item.product.id}`}
                          aria-label="Ver detalhes do produto"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(item.id)}
                        disabled={deletingId === item.id}
                        title="Remover monitoramento"
                        aria-label="Remover monitoramento"
                        className="hover:text-[#DC2626] dark:hover:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Central para Editar Alerta */}
      <Dialog
        open={Boolean(editingMonitor)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setEditingMonitor(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar regras de alerta</DialogTitle>
            <DialogDescription className="line-clamp-2">
              {editingMonitor?.product.title}
            </DialogDescription>
          </DialogHeader>
          {editingMonitor && (
            <EditMonitorForm
              monitor={{
                id: editingMonitor.id,
                targetPriceCents: editingMonitor.targetPriceCents,
                minDropPercent: editingMonitor.minDropPercent,
                alertChannel: editingMonitor.alertChannel,
                digestFrequency: editingMonitor.digestFrequency,
                digestChannel: editingMonitor.digestChannel,
                cooldownHours: editingMonitor.cooldownHours,
                notifyOnRestock: editingMonitor.notifyOnRestock,
                isActive: editingMonitor.isActive,
              }}
              onSaved={() => setEditingMonitor(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
