"use client";

import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  MousePointerClick,
  Wallet,
  Ticket,
  TrendingUp,
  ExternalLink,
  Award,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";
import { formatBRL, getMarketplaceMeta } from "@/lib/utils";

interface DailySeriesPoint {
  label: string;
  MERCADO_LIVRE: number;
  AMAZON: number;
  SHOPEE: number;
  total: number;
}

interface MarketplaceRow {
  marketplace: string;
  clicks: number;
  potentialCommissionCents: number;
  estimatedRevenueCents: number;
}

interface SourceRow {
  source: string;
  label: string;
  clicks: number;
  potentialCommissionCents: number;
}

interface TopProductRow {
  id: string;
  title: string;
  marketplace: string;
  currentPriceCents: number;
  clickCount: number;
}

interface AnalyticsClientProps {
  totalClicksAllTime: number;
  clicks30d: number;
  clicksWithCoupon30d: number;
  totalPotentialCommission30dCents: number;
  estimatedRevenue30dCents: number;
  conversionRatePercent: number;
  dailySeries: DailySeriesPoint[];
  marketplaceBreakdown: MarketplaceRow[];
  sourceBreakdown: SourceRow[];
  topProducts: TopProductRow[];
}

export function AnalyticsClient({
  totalClicksAllTime,
  clicks30d,
  clicksWithCoupon30d,
  totalPotentialCommission30dCents,
  estimatedRevenue30dCents,
  conversionRatePercent,
  dailySeries,
  marketplaceBreakdown,
  sourceBreakdown,
  topProducts,
}: AnalyticsClientProps) {
  const couponSharePercent =
    clicks30d > 0 ? Math.round((clicksWithCoupon30d / clicks30d) * 100) : 0;
  const topSource = sourceBreakdown[0];

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D63010] dark:text-[#FF4D2D]">
          <TrendingUp className="h-3.5 w-3.5" />
          Telemetria de Monetização (Admin)
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC] mt-1">
          Performance de Afiliados
        </h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">
          Cliques rastreados via{" "}
          <code className="font-mono text-xs bg-[#EEF2F7] dark:bg-white/10 text-[#111827] dark:text-[#F8FAFC] px-1.5 py-0.5 rounded">
            /api/out/[productId]
          </code>{" "}
          por marketplace, canal de origem e estimativa de comissão.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8]">
              <span>Cliques (30 dias)</span>
              <MousePointerClick className="h-4 w-4 text-[#EA3815] dark:text-[#FF4D2D]" />
            </div>
            <p className="text-2xl font-extrabold font-price text-[#111827] dark:text-[#F8FAFC]">
              {clicks30d}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
              {totalClicksAllTime} cliques acumulados no histórico
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8]">
              <span>Receita estimada (conv. {conversionRatePercent}%)</span>
              <Wallet className="h-4 w-4 text-[#047857] dark:text-[#22C55E]" />
            </div>
            <p className="text-2xl font-extrabold font-price text-[#047857] dark:text-[#22C55E]">
              {formatBRL(estimatedRevenue30dCents)}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
              Potencial bruto 100%: {formatBRL(totalPotentialCommission30dCents)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8]">
              <span>Cliques com cupom</span>
              <Ticket className="h-4 w-4 text-[#D97706] dark:text-[#FBBF24]" />
            </div>
            <p className="text-2xl font-extrabold font-price text-[#111827] dark:text-[#F8FAFC]">
              {couponSharePercent}%
            </p>
            <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
              {clicksWithCoupon30d} de {clicks30d} cliques levaram cupom
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8]">
              <span>Canal campeão</span>
              <Award className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
            </div>
            <p className="text-lg font-bold text-[#111827] dark:text-[#F8FAFC] truncate pt-1">
              {topSource ? topSource.label : "Sem cliques"}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
              {topSource
                ? `${topSource.clicks} cliques nos últimos 30 dias`
                : "Dispare cliques nas ofertas"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Chart: Cliques por dia (cores oficiais das marcas) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Cliques diários por Marketplace (últimos 14 dias)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EE" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B7280" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#111318",
                    borderColor: "#272C38",
                    borderRadius: 8,
                    color: "#F3F4F6",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="MERCADO_LIVRE"
                  name="Mercado Livre"
                  stackId="mp"
                  fill="#FFE600"
                  stroke="#2D3277"
                  strokeWidth={1}
                />
                <Bar
                  dataKey="AMAZON"
                  name="Amazon Brasil"
                  stackId="mp"
                  fill="#146EB4"
                />
                <Bar
                  dataKey="SHOPEE"
                  name="Shopee"
                  stackId="mp"
                  fill="#EE4D2D"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Quebra por Marketplace + Origem */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Desempenho por Marketplace</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {marketplaceBreakdown.map((row) => {
              const mp = getMarketplaceMeta(row.marketplace);
              const pct =
                clicks30d > 0 ? Math.round((row.clicks / clicks30d) * 100) : 0;
              return (
                <div
                  key={row.marketplace}
                  className="rounded-lg border border-[#E2E8F0] dark:border-white/10 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <MarketplaceTag marketplace={row.marketplace} className="text-xs" />
                    <div className="text-right">
                      <span className="font-price text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                        {row.clicks} cliques ({pct}%)
                      </span>
                      <span className="block text-[11px] text-[#047857] dark:text-[#22C55E] font-price">
                        Est.: {formatBRL(row.estimatedRevenueCents)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#EEF2F7] dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(pct, row.clicks > 0 ? 4 : 0)}%`,
                        backgroundColor:
                          row.marketplace === "MERCADO_LIVRE"
                            ? "#2D3277"
                            : row.marketplace === "AMAZON"
                              ? "#146EB4"
                              : mp.primaryHex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Origem do Tráfego (Canal)</CardTitle>
          </CardHeader>
          <CardContent>
            {sourceBreakdown.length === 0 ? (
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] py-6 text-center">
                Nenhum clique registrado nos últimos 30 dias.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sourceBreakdown.map((row) => {
                  const pct =
                    clicks30d > 0
                      ? Math.round((row.clicks / clicks30d) * 100)
                      : 0;
                  return (
                    <div
                      key={row.source}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] dark:border-white/10 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                          {row.label}
                        </p>
                        <p className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                          ?source={row.source}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-price text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                          {row.clicks} ({pct}%)
                        </p>
                        <p className="text-[11px] font-price text-[#475569] dark:text-[#94A3B8]">
                          Potencial: {formatBRL(row.potentialCommissionCents)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Produtos Clicados */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top Produtos com Mais Cliques</CardTitle>
        </CardHeader>
        <CardContent>
          {topProducts.length === 0 ? (
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] py-4 text-center">
              Nenhum clique registrado ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-white/10 text-left text-xs uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                    <th className="pb-2.5 pr-4">Produto</th>
                    <th className="pb-2.5 px-3">Marketplace</th>
                    <th className="pb-2.5 px-3 text-right">Preço Atual</th>
                    <th className="pb-2.5 pl-3 text-right">Cliques</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10">
                  {topProducts.map((p) => {
                    return (
                      <tr key={p.id} className="hover:bg-[#F6F8FC] dark:hover:bg-white/[0.03]">
                        <td className="py-2.5 pr-4 font-medium text-[#111827] dark:text-[#F8FAFC]">
                          <Link
                            href={`/products/${p.id}`}
                            className="hover:text-[#D63010] dark:hover:text-[#FF4D2D] inline-flex items-center gap-1.5"
                          >
                            <span className="line-clamp-1">{p.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                          </Link>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <MarketplaceTag marketplace={p.marketplace} />
                        </td>
                        <td className="py-2.5 px-3 text-right font-price text-[#111827] dark:text-[#F8FAFC] whitespace-nowrap">
                          {formatBRL(p.currentPriceCents)}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-price font-bold text-[#D63010] dark:text-[#FF4D2D]">
                          {p.clickCount}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
