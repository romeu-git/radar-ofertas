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
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D9381E]">
          <TrendingUp className="h-3.5 w-3.5" />
          Telemetria de Monetização (Admin)
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-[#111318] mt-1">
          Performance de Afiliados
        </h1>
        <p className="text-sm text-[#4B5563] mt-0.5">
          Cliques rastreados via{" "}
          <code className="font-mono text-xs bg-[#F1F3F9] px-1.5 py-0.5 rounded">
            /api/out/[productId]
          </code>{" "}
          por marketplace, canal de origem e estimativa de comissão.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#6B7280]">
              <span>Cliques (30 dias)</span>
              <MousePointerClick className="h-4 w-4 text-[#D9381E]" />
            </div>
            <p className="text-2xl font-extrabold font-mono text-[#111318]">
              {clicks30d}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              {totalClicksAllTime} cliques acumulados no histórico
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#6B7280]">
              <span>Receita estimada (conv. {conversionRatePercent}%)</span>
              <Wallet className="h-4 w-4 text-[#059669]" />
            </div>
            <p className="text-2xl font-extrabold font-mono text-[#059669]">
              {formatBRL(estimatedRevenue30dCents)}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              Potencial bruto 100%: {formatBRL(totalPotentialCommission30dCents)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#6B7280]">
              <span>Cliques com cupom</span>
              <Ticket className="h-4 w-4 text-[#D97706]" />
            </div>
            <p className="text-2xl font-extrabold font-mono text-[#111318]">
              {couponSharePercent}%
            </p>
            <p className="text-[11px] text-[#6B7280]">
              {clicksWithCoupon30d} de {clicks30d} cliques levaram cupom
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#6B7280]">
              <span>Canal campeão</span>
              <Award className="h-4 w-4 text-[#2D3277]" />
            </div>
            <p className="text-lg font-bold text-[#111318] truncate pt-1">
              {topSource ? topSource.label : "Sem cliques"}
            </p>
            <p className="text-[11px] text-[#6B7280]">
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
                  className="rounded-lg border border-[#E2E6EE] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <MarketplaceTag marketplace={row.marketplace} className="text-xs" />
                    <div className="text-right">
                      <span className="font-mono text-sm font-bold text-[#111318]">
                        {row.clicks} cliques ({pct}%)
                      </span>
                      <span className="block text-[11px] text-[#059669] font-mono">
                        Est.: {formatBRL(row.estimatedRevenueCents)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#F1F3F9] overflow-hidden">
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
              <p className="text-sm text-[#6B7280] py-6 text-center">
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
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E6EE] px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#111318]">
                          {row.label}
                        </p>
                        <p className="text-[11px] font-mono text-[#6B7280]">
                          ?source={row.source}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold text-[#111318]">
                          {row.clicks} ({pct}%)
                        </p>
                        <p className="text-[11px] font-mono text-[#4B5563]">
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
            <p className="text-sm text-[#6B7280] py-4 text-center">
              Nenhum clique registrado ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E2E6EE] text-left text-xs uppercase tracking-wider text-[#6B7280]">
                    <th className="pb-2.5 pr-4">Produto</th>
                    <th className="pb-2.5 px-3">Marketplace</th>
                    <th className="pb-2.5 px-3 text-right">Preço Atual</th>
                    <th className="pb-2.5 pl-3 text-right">Cliques</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F9]">
                  {topProducts.map((p) => {
                    return (
                      <tr key={p.id} className="hover:bg-[#F8F9FC]">
                        <td className="py-2.5 pr-4 font-medium text-[#111318]">
                          <Link
                            href={`/products/${p.id}`}
                            className="hover:text-[#D9381E] inline-flex items-center gap-1.5"
                          >
                            <span className="line-clamp-1">{p.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 text-[#9CA3AF]" />
                          </Link>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <MarketplaceTag marketplace={p.marketplace} />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#111318] whitespace-nowrap">
                          {formatBRL(p.currentPriceCents)}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-bold text-[#D9381E]">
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
