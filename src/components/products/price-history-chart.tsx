"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { formatBRL, formatShortDateBR, formatDateTimeBR } from "@/lib/utils";

interface ChartSnapshot {
  id: string;
  priceCents: number;
  originalPriceCents: number | null;
  inStock: boolean;
  sellerName: string | null;
  checkedAt: string;
}

interface PriceHistoryChartProps {
  snapshots: ChartSnapshot[];
  averagePriceCents: number;
  targetPriceCents: number | null;
}

export function PriceHistoryChart({
  snapshots,
  averagePriceCents,
  targetPriceCents,
}: PriceHistoryChartProps) {
  const data = snapshots.map((s) => ({
    dateLabel: formatShortDateBR(s.checkedAt),
    fullDate: formatDateTimeBR(s.checkedAt),
    priceReais: Number((s.priceCents / 100).toFixed(2)),
    originalReais: s.originalPriceCents
      ? Number((s.originalPriceCents / 100).toFixed(2))
      : null,
    priceCents: s.priceCents,
    originalPriceCents: s.originalPriceCents,
    inStock: s.inStock,
  }));

  if (data.length === 0) {
    return (
      <div className="h-72 flex items-center justify-center text-sm text-[#57534E]">
        Sem snapshots registrados ainda.
      </div>
    );
  }

  const prices = data.map((d) => d.priceReais);
  const minVal = Math.floor(
    Math.min(...prices, targetPriceCents ? targetPriceCents / 100 : Infinity) * 0.92
  );
  const maxVal = Math.ceil(Math.max(...prices) * 1.06);

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 14, right: 18, left: 6, bottom: 8 }}
        >
          <defs>
            <linearGradient id="cobaltDataFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis
            dataKey="dateLabel"
            tick={{ fontSize: 11, fill: "#4B5563" }}
            tickLine={false}
            axisLine={{ stroke: "#E5E7EB" }}
            minTickGap={22}
          />
          <YAxis
            domain={[Math.max(0, minVal), maxVal]}
            tick={{ fontSize: 11, fill: "#4B5563" }}
            tickLine={false}
            axisLine={false}
            width={78}
            tickFormatter={(v: number) => `R$ ${v.toLocaleString("pt-BR")}`}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const point = payload[0].payload as (typeof data)[number];
              return (
                <div className="rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#161C2C] p-3 shadow-md text-xs space-y-1">
                  <p className="label-caps text-[#475569] dark:text-[#94A3B8]">{point.fullDate}</p>
                  <p className="text-base font-bold text-[#111827] dark:text-[#F8FAFC] font-price">
                    {formatBRL(point.priceCents)}
                  </p>
                  {point.originalPriceCents &&
                    point.originalPriceCents > point.priceCents && (
                      <p className="text-[#475569] dark:text-[#94A3B8] font-price">
                        Preço &ldquo;De&rdquo;:{" "}
                        <span className="line-through">
                          {formatBRL(point.originalPriceCents)}
                        </span>
                      </p>
                    )}
                  <p className="text-[#475569] dark:text-[#94A3B8]">
                    Estoque:{" "}
                    <strong className="text-[#111827] dark:text-[#F8FAFC]">
                      {point.inStock ? "Disponível" : "Indisponível"}
                    </strong>
                  </p>
                </div>
              );
            }}
          />
          {averagePriceCents > 0 && (
            <ReferenceLine
              y={Number((averagePriceCents / 100).toFixed(2))}
              stroke="#57534E"
              strokeDasharray="4 4"
              label={{
                value: `Média ${formatBRL(averagePriceCents)}`,
                position: "insideTopRight",
                fill: "#57534E",
                fontSize: 11,
              }}
            />
          )}
          {targetPriceCents && (
            <ReferenceLine
              y={Number((targetPriceCents / 100).toFixed(2))}
              stroke="#065F46"
              strokeDasharray="5 3"
              label={{
                value: `Alvo ${formatBRL(targetPriceCents)}`,
                position: "insideBottomRight",
                fill: "#065F46",
                fontSize: 11,
              }}
            />
          )}
          <Area
            type="monotone"
            dataKey="priceReais"
            stroke="#1D4ED8"
            strokeWidth={2.4}
            fill="url(#cobaltDataFill)"
            activeDot={{ r: 5, fill: "#D9381E", stroke: "#FFFFFF", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
