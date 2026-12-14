"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { formatBRL, formatShortDateBR } from "@/lib/utils";

export const MAX_CHART_PRODUCTS = 10;
export const DEFAULT_CHART_PRODUCTS = 5;

const SERIES_PALETTE = [
  "#5B5FC7",
  "#EC4899",
  "#059669",
  "#D97706",
  "#146EB4",
  "#8B5CF6",
  "#EA580C",
  "#14B8A6",
  "#2D3277",
  "#64748B",
];

export interface ProductSeriesDTO {
  productId: string;
  title: string;
  marketplace: string;
  imageUrl?: string | null;
  customIcon?: string | null;
  currentPriceCents: number;
  points: Array<{
    dateKey: string;
    priceCents: number;
  }>;
}

interface MultiProductChartProps {
  series: ProductSeriesDTO[];
  selectedIds: string[];
  onChangeSelected: (nextIds: string[]) => void;
}

export function MultiProductChart({
  series,
  selectedIds,
  onChangeSelected,
}: MultiProductChartProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [dropdownOpen]);

  const activeSeries = useMemo(
    () => series.filter((s) => selectedIds.includes(s.productId)),
    [series, selectedIds]
  );

  const colorMap = useMemo(() => {
    const map = new Map<string, string>();
    selectedIds.forEach((id, idx) => {
      map.set(id, SERIES_PALETTE[idx % SERIES_PALETTE.length]);
    });
    return map;
  }, [selectedIds]);

  const chartData = useMemo(() => {
    if (activeSeries.length === 0) return [];

    const allDateKeys = new Set<string>();
    for (const s of activeSeries) {
      for (const p of s.points) {
        allDateKeys.add(p.dateKey);
      }
    }

    const sortedDates = Array.from(allDateKeys).sort();
    const lastKnownByProduct = new Map<string, number>();
    const baselineByProduct = new Map<string, number>();

    for (const s of activeSeries) {
      if (s.points.length > 0) {
        baselineByProduct.set(s.productId, s.points[0].priceCents);
      }
    }

    return sortedDates.map((dateKey) => {
      const row: Record<string, string | number | null> = {
        dateKey,
        dateLabel: formatShortDateBR(`${dateKey}T12:00:00Z`),
      };

      for (const s of activeSeries) {
        const match = s.points.find((p) => p.dateKey === dateKey);
        if (match) {
          lastKnownByProduct.set(s.productId, match.priceCents);
        }
        const valCents = lastKnownByProduct.get(s.productId);
        if (valCents !== undefined) {
          const base = baselineByProduct.get(s.productId) ?? valCents;
          const pct = base > 0 ? ((valCents - base) / base) * 100 : 0;
          row[`raw_${s.productId}`] = valCents;
          row[`pct_${s.productId}`] = Number(pct.toFixed(1));
          row[s.productId] = Number((valCents / 100).toFixed(2));
        } else {
          row[s.productId] = null;
        }
      }

      return row;
    });
  }, [activeSeries]);

  function toggleProduct(productId: string) {
    if (selectedIds.includes(productId)) {
      if (selectedIds.length === 1) {
        toast.info("Mantenha ao menos 1 produto no gráfico.");
        return;
      }
      onChangeSelected(selectedIds.filter((id) => id !== productId));
      return;
    }

    if (selectedIds.length >= MAX_CHART_PRODUCTS) {
      toast.warning(`Limite máximo de ${MAX_CHART_PRODUCTS} produtos no gráfico.`);
      return;
    }

    onChangeSelected([...selectedIds, productId]);
  }

  // Ranking dinâmico por data ao passar o mouse: ordena pela maior queda % na data (e menor R$ no desempate)
  const renderTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{
      dataKey?: string | number;
      color?: string;
      payload?: Record<string, number | string>;
    }>;
    label?: string | number;
  }) => {
    if (!active || !payload || payload.length === 0) return null;
    const row = (payload[0].payload ?? {}) as Record<string, number | string>;

    const rankedEntries = [...payload]
      .map((entry) => {
        const prodId = String(entry.dataKey);
        const rawCents = row[`raw_${prodId}`] as number | undefined;
        const pctVal = row[`pct_${prodId}`] as number | undefined;
        const meta = activeSeries.find((s) => s.productId === prodId);
        return {
          prodId,
          color: entry.color,
          rawCents,
          pctVal: pctVal ?? 0,
          meta,
        };
      })
      .filter((e) => e.rawCents !== undefined)
      .sort((a, b) => {
        if (a.pctVal !== b.pctVal) return a.pctVal - b.pctVal;
        return (a.rawCents ?? 0) - (b.rawCents ?? 0);
      });

    return (
      <div className="rounded-xl border border-white/20 bg-[#14171F]/95 backdrop-blur-md text-[#F4F5F7] p-3 shadow-xl text-xs space-y-2 max-w-xs">
        <p className="label-caps text-[#94A3B8] border-b border-white/10 pb-1">
          Ranking do dia {label}
        </p>
        <div className="space-y-1.5">
          {rankedEntries.map((entry, idx) => (
            <div
              key={entry.prodId}
              className="flex items-center justify-between gap-2.5"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`font-mono text-[10px] font-bold w-4 text-center rounded ${
                    idx === 0
                      ? "bg-[#10B981]/25 text-[#6EE7B7]"
                      : "text-[#94A3B8]"
                  }`}
                >
                  {idx + 1}º
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                <span className="truncate text-[#F4F5F7] font-medium">
                  {entry.meta?.title ?? entry.prodId}
                </span>
              </span>
              <span className="font-price font-bold text-white shrink-0 flex items-center gap-1.5">
                <span>
                  {entry.rawCents !== undefined
                    ? formatBRL(entry.rawCents)
                    : "—"}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded ${
                    entry.pctVal < 0
                      ? "bg-[#047857]/35 text-[#6EE7B7]"
                      : entry.pctVal > 0
                        ? "bg-[#B91C1C]/35 text-[#FCA5A5]"
                        : "bg-white/10 text-[#CBD5E1]"
                  }`}
                >
                  {entry.pctVal > 0 ? "+" : ""}
                  {entry.pctVal}%
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <Card className="h-full flex flex-col">
      <div className="px-5 pt-4 pb-3 border-b border-[#1C202A]/8 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold tracking-tight text-[#1C202A]">
          Evolução de Preços (R$)
        </h2>

        {/* Dropdown com miniaturas dos produtos (sem contador 0/10 e sem ícones de cor) */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-white/80 hover:bg-white px-3 py-1.5 text-xs font-semibold text-[#1C202A] shadow-xs transition-colors"
            aria-expanded={dropdownOpen}
          >
            <div className="flex -space-x-1.5">
              {activeSeries.slice(0, 3).map((s) => (
                <div
                  key={s.productId}
                  className="h-5 w-5 rounded-full bg-white border border-black/10 overflow-hidden flex items-center justify-center"
                >
                  <ProductThumbnail
                    imageUrl={s.imageUrl}
                    customIcon={s.customIcon}
                    alt={s.title}
                    size="xs"
                    className="h-5 w-5 rounded-full border-0 p-0.5"
                  />
                </div>
              ))}
            </div>
            <span>Produtos</span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-[#5A6275] transition-transform ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[85vw] rounded-2xl border border-black/10 bg-white/95 backdrop-blur-xl shadow-xl p-2 z-30 space-y-1 max-h-72 overflow-y-auto view-motion-in">
              {series.map((item) => {
                const isSelected = selectedIds.includes(item.productId);
                return (
                  <button
                    key={item.productId}
                    type="button"
                    onClick={() => toggleProduct(item.productId)}
                    className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-[#EEF0FF] text-[#1C202A] font-semibold"
                        : "hover:bg-[#F6F4F0] text-[#5A6275]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <ProductThumbnail
                        imageUrl={item.imageUrl}
                        customIcon={item.customIcon}
                        alt={item.title}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[#1C202A] leading-tight">
                          {item.title}
                        </p>
                        <p className="font-price text-[11px] text-[#5A6275]">
                          {formatBRL(item.currentPriceCents)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`h-4 w-4 rounded-md flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? "bg-[#1C202A] border-[#1C202A] text-white"
                          : "border-black/20 bg-white"
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <CardContent className="p-4 flex-1 flex flex-col">
        {chartData.length === 0 ? (
          <div className="flex-1 min-h-[240px] flex items-center justify-center text-sm text-[#64748B]">
            Selecione ao menos um produto no menu acima.
          </div>
        ) : (
          <div className="flex-1 min-h-[260px] w-full rounded-2xl border border-white/80 bg-white/55 p-3">
            <ResponsiveContainer width="100%" height={265}>
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 14, left: 2, bottom: 2 }}
              >
                <defs>
                  {activeSeries.map((s) => {
                    const color = colorMap.get(s.productId) ?? "#5B5FC7";
                    return (
                      <linearGradient
                        key={`pastelGrad-${s.productId}`}
                        id={`pastelGrad-${s.productId}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop offset="5%" stopColor={color} stopOpacity={0.22} />
                        <stop offset="95%" stopColor={color} stopOpacity={0.01} />
                      </linearGradient>
                    );
                  })}
                </defs>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 3"
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickLine={false}
                  axisLine={{ stroke: "#E2E8F0" }}
                  minTickGap={22}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickLine={false}
                  axisLine={false}
                  width={76}
                  tickFormatter={(v: number) =>
                    `R$ ${v.toLocaleString("pt-BR")}`
                  }
                />
                <Tooltip content={renderTooltip} />
                {activeSeries.map((s) => {
                  const color = colorMap.get(s.productId) ?? "#5B5FC7";
                  return (
                    <Area
                      key={s.productId}
                      type="monotone"
                      dataKey={s.productId}
                      name={s.title}
                      stroke={color}
                      strokeWidth={2.25}
                      fill={`url(#pastelGrad-${s.productId})`}
                      dot={false}
                      activeDot={{
                        r: 5,
                        fill: color,
                        stroke: "#FFFFFF",
                        strokeWidth: 2,
                      }}
                      connectNulls
                    />
                  );
                })}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
