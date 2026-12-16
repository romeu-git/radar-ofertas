"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Trophy,
  Ticket,
  Sparkles,
  CheckCircle2,
  QrCode,
  LayoutGrid,
  Table2,
  List,
  Check,
  ChevronDown,
  X,
  Cloud,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BuyWithCouponButton } from "@/components/deals/buy-with-coupon-button";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { formatBRL, getMarketplaceMeta } from "@/lib/utils";
import { simulatePaymentOptions } from "@/lib/intelligence/payment-simulator";
import type { DashboardCompareItem } from "@/app/(dashboard)/compare/page";

type CompareViewMode = "cards" | "table" | "compact";

const VIEW_MODES: Array<{
  id: CompareViewMode;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: "cards", label: "Cards", icon: LayoutGrid },
  { id: "table", label: "Tabela", icon: Table2 },
  { id: "compact", label: "Lista", icon: List },
];

export function CompareClient({
  comparisons,
  initialSelectedIds,
}: {
  comparisons: DashboardCompareItem[];
  initialSelectedIds: string[];
}) {
  const [viewMode, setViewMode] = useState<CompareViewMode>("cards");
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>(initialSelectedIds);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [savingPref, setSavingPref] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [dropdownOpen]);

  const visibleComparisons = useMemo(() => {
    const selectedSet = new Set(selectedCompareIds);
    return comparisons.filter((c) => selectedSet.has(c.canonicalId));
  }, [comparisons, selectedCompareIds]);

  const activeViewIndex = VIEW_MODES.findIndex((m) => m.id === viewMode);

  async function persistCompareSelection(nextIds: string[]) {
    setSavingPref(true);
    try {
      const res = await fetch("/api/auth/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ compareSelectedIds: nextIds }),
      });
      if (res.ok) {
        setSavedNotice(true);
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = setTimeout(() => setSavedNotice(false), 2000);
      }
    } catch {
      // silencioso
    } finally {
      setSavingPref(false);
    }
  }

  function toggleCompareItem(canonicalId: string) {
    setSelectedCompareIds((prev) => {
      const next = prev.includes(canonicalId)
        ? prev.filter((id) => id !== canonicalId)
        : [...prev, canonicalId];
      void persistCompareSelection(next);
      return next;
    });
  }

  function removeCompareItem(canonicalId: string) {
    setSelectedCompareIds((prev) => {
      const next = prev.filter((id) => id !== canonicalId);
      void persistCompareSelection(next);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho padronizado com o Dashboard + seletor Cards/Tabela/Lista com motion */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Comparador de Preços
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
            Compare ofertas do mesmo produto entre marketplaces com o melhor cupom aplicado.
          </p>
        </div>

        {/* Switcher Cards / Tabela / Lista com indicador deslizante suave */}
        <div className="relative inline-grid grid-cols-3 rounded-xl border border-[#E2E8F0] dark:border-white/10 bg-white/90 dark:bg-[#161C2C] p-1 shadow-xs self-start sm:self-auto">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-[#111827] dark:bg-[#D63010] shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none"
            style={{
              width: "calc((100% - 8px) / 3)",
              transform: `translateX(${activeViewIndex * 100}%)`,
            }}
          />
          {VIEW_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                  active
                    ? "text-white"
                    : "text-[#475569] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Seletor em Dropdown "Produtos monitorados" — apenas os selecionados ficam visíveis na tela */}
      {comparisons.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              aria-expanded={dropdownOpen}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white/90 hover:bg-white px-3.5 py-2 text-xs font-bold text-[#111827] shadow-xs transition-colors dark:border-white/15 dark:bg-white/5 dark:text-[#F8FAFC] dark:hover:bg-white/10"
            >
              <span>Produtos monitorados</span>
              <span className="rounded-full bg-[#EEF2F7] text-[#111827] dark:bg-[#D63010]/20 dark:text-[#FF8A75] px-2 py-0.5 text-[10px] font-price">
                {selectedCompareIds.length}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8] transition-transform ${
                  dropdownOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute left-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#E2E8F0] bg-white/95 dark:border-white/10 dark:bg-[#161C2C]/95 backdrop-blur-xl shadow-xl p-2 z-30 space-y-1 max-h-80 overflow-y-auto view-motion-in">
                {comparisons.map((comp) => {
                  const isSelected = selectedCompareIds.includes(comp.canonicalId);
                  return (
                    <button
                      key={comp.canonicalId}
                      type="button"
                      onClick={() => toggleCompareItem(comp.canonicalId)}
                      className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? "bg-[#EEF2F7] text-[#111827] font-semibold dark:bg-white/10 dark:text-[#F8FAFC]"
                          : "hover:bg-[#EEF2F7] text-[#475569] dark:text-[#94A3B8] dark:hover:bg-white/5 dark:hover:text-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <ProductThumbnail
                          imageUrl={comp.imageUrl}
                          customIcon={comp.customIcon}
                          alt={comp.name}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[#111827] dark:text-[#F8FAFC] leading-tight">
                            {comp.name}
                          </p>
                          <p className="text-[10px] text-[#475569] dark:text-[#94A3B8]">
                            {comp.offers.length}{" "}
                            {comp.offers.length === 1 ? "loja" : "lojas"}
                            {comp.winner
                              ? ` • ${formatBRL(comp.winner.effectivePriceCents)}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`h-4 w-4 rounded-md flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? "bg-[#111827] border-[#111827] text-white dark:bg-[#D63010] dark:border-[#D63010]"
                            : "border-[#CBD5E1] bg-white dark:border-white/20 dark:bg-transparent"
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

          {/* Chips apenas dos produtos já adicionados/selecionados */}
          {visibleComparisons.map((comp) => (
            <span
              key={comp.canonicalId}
              className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white/90 pl-1.5 pr-2.5 py-1 text-xs font-medium text-[#111827] shadow-xs dark:border-white/15 dark:bg-white/5 dark:text-[#F8FAFC]"
            >
              <ProductThumbnail
                imageUrl={comp.imageUrl}
                customIcon={comp.customIcon}
                alt={comp.name}
                size="xs"
                className="h-6 w-6 rounded-full border-0 p-0.5"
              />
              <span className="max-w-[170px] truncate">{comp.name}</span>
              <button
                type="button"
                onClick={() => removeCompareItem(comp.canonicalId)}
                aria-label={`Remover ${comp.name} da tela`}
                className="text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}

          {(savingPref || savedNotice) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] text-[#047857] dark:bg-[#22C55E]/15 dark:text-[#4ADE80] border border-[#059669]/25 px-2.5 py-1 text-[10px] font-semibold">
              <Cloud className="h-3 w-3" />
              {savingPref ? "Salvando..." : "Salvo na conta"}
            </span>
          )}
        </div>
      )}

      {/* Conteúdo principal com motion ao alternar entre Cards, Tabela e Lista */}
      {comparisons.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
              Nenhum produto monitorado no Dashboard ainda.
            </p>
            <Button asChild variant="default">
              <Link href="/">Ir para o Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      ) : visibleComparisons.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
              Selecione produtos em &ldquo;Produtos monitorados&rdquo; para comparar.
            </p>
            <Button
              onClick={() => setDropdownOpen(true)}
              variant="default"
              size="sm"
            >
              Escolher produtos
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div key={viewMode} className="view-motion-in">
          {viewMode === "cards" ? (
            /* ==================== VISÃO 1: CARDS ==================== */
            <div className="space-y-5">
              {visibleComparisons.map((comp) => (
                <Card key={comp.canonicalId} className="overflow-hidden">
                  <div className="bg-[#111827] dark:bg-[#0B0F19]/90 border-b border-white/10 text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductThumbnail
                        imageUrl={comp.imageUrl}
                        customIcon={comp.customIcon}
                        alt={comp.name}
                        size="sm"
                        className="bg-white/95 border-0"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/products/${comp.primaryProductId}`}
                          className="text-base sm:text-lg font-bold truncate block hover:underline decoration-white/60 underline-offset-4"
                        >
                          {comp.name}
                        </Link>
                        <p className="text-[11px] text-white/65">
                          {comp.offers.length}{" "}
                          {comp.offers.length === 1 ? "loja monitorada" : "lojas comparadas"}
                        </p>
                      </div>
                    </div>

                    {comp.winner && comp.savingsVsHighestCents > 0 && (
                      <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-xs text-[#F8FAFC] shrink-0">
                        <Trophy className="h-4 w-4 text-[#22C55E]" />
                        <span>
                          Economize{" "}
                          <strong className="font-price text-white">
                            {formatBRL(comp.savingsVsHighestCents)}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>

                  <CardContent
                    className={`p-5 grid grid-cols-1 gap-4 ${
                      comp.offers.length === 1
                        ? "md:grid-cols-1 max-w-xl"
                        : comp.offers.length === 2
                          ? "md:grid-cols-2"
                          : "md:grid-cols-3"
                    }`}
                  >
                    {comp.offers.map((offer, idx) => {
                      const mkt = getMarketplaceMeta(offer.marketplace);
                      const isWinner = offer.isBestDeal;
                      const rankLabel =
                        idx === 0
                          ? "1º Melhor Preço"
                          : idx === comp.offers.length - 1
                            ? `${idx + 1}º Mais caro`
                            : `${idx + 1}º Lugar`;

                      const pixSim = isWinner
                        ? simulatePaymentOptions({
                            storePriceCents: offer.currentPriceCents,
                            couponDiscountCents: offer.bestCoupon?.discountCents ?? 0,
                            pixDiscountPercent: 5,
                            cashbackPercent: 4,
                            installmentsCount: offer.marketplace === "AMAZON" ? 10 : 12,
                          })
                        : null;

                      return (
                        <div
                          key={offer.id}
                          className={`rounded-2xl p-4 flex flex-col justify-between gap-4 transition-all border ${
                            isWinner
                              ? "border-[#059669]/40 bg-[#ECFDF5]/60 dark:border-[#22C55E]/35 dark:bg-[#0B0F19]/75 shadow-sm"
                              : "border-[#E2E8F0] bg-[#F6F8FC]/70 dark:border-white/10 dark:bg-white/[0.03]"
                          }`}
                        >
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <MarketplaceTag marketplace={offer.marketplace} />

                              {isWinner ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#047857] text-white px-2.5 py-0.5 text-[11px] font-bold">
                                  <Trophy className="h-3 w-3" />
                                  {rankLabel}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-[#CBD5E1] dark:border-white/15 bg-transparent px-2.5 py-0.5 text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                                  {rankLabel}
                                </span>
                              )}
                            </div>

                            <div className="space-y-1">
                              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                                <strong className="text-[#111827] dark:text-[#F8FAFC]">
                                  {offer.sellerName ?? mkt.label}
                                </strong>
                              </p>
                              <div className="flex items-baseline gap-2">
                                {offer.bestCoupon && (
                                  <span className="text-xs line-through text-[#64748B] dark:text-[#94A3B8] font-price">
                                    {formatBRL(offer.currentPriceCents)}
                                  </span>
                                )}
                                <span
                                  className={`text-2xl font-extrabold font-price ${
                                    isWinner
                                      ? "text-[#047857] dark:text-[#22C55E]"
                                      : "text-[#111827] dark:text-[#F8FAFC]"
                                  }`}
                                >
                                  {formatBRL(offer.effectivePriceCents)}
                                </span>
                              </div>
                              {pixSim && (
                                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] flex items-center gap-1 pt-0.5">
                                  <QrCode className="h-3 w-3 text-[#047857] dark:text-[#22C55E] shrink-0" />
                                  <span>
                                    Pix est.:{" "}
                                    <strong className="font-price text-[#111827] dark:text-[#F8FAFC]">
                                      {formatBRL(pixSim.pixEffectiveCents)}
                                    </strong>
                                  </span>
                                </p>
                              )}
                            </div>

                            {offer.bestCoupon ? (
                              <div className="coupon-ticket rounded-xl px-3 py-2 text-xs space-y-0.5">
                                <p className="font-mono font-bold flex items-center gap-1.5">
                                  <Ticket className="h-3.5 w-3.5 shrink-0" />
                                  {offer.bestCoupon.code} (-{formatBRL(offer.bestCoupon.discountCents)})
                                </p>
                              </div>
                            ) : (
                              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3 opacity-70" />
                                Sem cupom elegível
                              </p>
                            )}

                            {isWinner && offer.isAtAllTimeLow && (
                              <Badge variant="success">
                                <Sparkles className="h-3 w-3" />
                                Menor preço histórico
                              </Badge>
                            )}
                          </div>

                          <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10">
                            <BuyWithCouponButton
                              productId={offer.id}
                              couponCode={offer.bestCoupon?.code}
                              source="COMPARE"
                              variant={isWinner ? "default" : "outline"}
                              className="w-full"
                              label={
                                offer.bestCoupon
                                  ? `Cupom ${offer.bestCoupon.code} + Ir`
                                  : "Ir para loja"
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : viewMode === "table" ? (
            /* ==================== VISÃO 2: TABELA ==================== */
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-white/10 bg-[#F6F8FC] dark:bg-white/[0.03] text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                      <th className="py-3 px-4">Produto</th>
                      <th className="py-3 px-3">Loja</th>
                      <th className="py-3 px-3">Posição</th>
                      <th className="py-3 px-3 text-right">Preço Loja</th>
                      <th className="py-3 px-3">Cupom</th>
                      <th className="py-3 px-3 text-right">Preço Efetivo</th>
                      <th className="py-3 px-3 text-right">Pix Est.</th>
                      <th className="py-3 px-4 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                    {visibleComparisons.flatMap((comp) =>
                      comp.offers.map((offer, idx) => {
                        const isWinner = offer.isBestDeal;
                        const pixSim = simulatePaymentOptions({
                          storePriceCents: offer.currentPriceCents,
                          couponDiscountCents: offer.bestCoupon?.discountCents ?? 0,
                          pixDiscountPercent: 5,
                          cashbackPercent: 4,
                          installmentsCount: offer.marketplace === "AMAZON" ? 10 : 12,
                        });
                        const rankLabel =
                          idx === 0
                            ? "1º Melhor"
                            : idx === comp.offers.length - 1
                              ? `${idx + 1}º Mais caro`
                              : `${idx + 1}º Lugar`;

                        return (
                          <tr
                            key={`${comp.canonicalId}-${offer.id}`}
                            className={
                              isWinner
                                ? "bg-[#ECFDF5]/60 dark:bg-[#22C55E]/[0.07] transition-colors"
                                : "hover:bg-[#F6F8FC] dark:hover:bg-white/[0.03] transition-colors"
                            }
                          >
                            <td className="py-3 px-4 max-w-[260px]">
                              {idx === 0 ? (
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <ProductThumbnail
                                    imageUrl={comp.imageUrl}
                                    customIcon={comp.customIcon}
                                    alt={comp.name}
                                    size="xs"
                                  />
                                  <div className="min-w-0">
                                    <Link
                                      href={`/products/${comp.primaryProductId}`}
                                      className="font-bold text-[#111827] dark:text-[#F8FAFC] hover:text-[#D63010] dark:hover:text-[#FF4D2D] hover:underline truncate block"
                                    >
                                      {comp.name}
                                    </Link>
                                    {comp.savingsVsHighestCents > 0 && (
                                      <p className="text-[10px] text-[#047857] dark:text-[#22C55E] font-semibold">
                                        Economize {formatBRL(comp.savingsVsHighestCents)}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] pl-9">
                                  ↳ mesma oferta
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <MarketplaceTag marketplace={offer.marketplace} compact />
                            </td>
                            <td className="py-3 px-3">
                              {isWinner ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#047857] text-white px-2 py-0.5 text-[10px] font-bold">
                                  <Trophy className="h-2.5 w-2.5" />
                                  {rankLabel}
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8]">
                                  {rankLabel}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-price text-[#475569] dark:text-[#94A3B8]">
                              {formatBRL(offer.currentPriceCents)}
                            </td>
                            <td className="py-3 px-3">
                              {offer.bestCoupon ? (
                                <span className="coupon-ticket inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold">
                                  <Ticket className="h-3 w-3" />
                                  {offer.bestCoupon.code}
                                </span>
                              ) : (
                                <span className="text-[#64748B] dark:text-[#94A3B8]">—</span>
                              )}
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-price text-sm font-extrabold ${
                                isWinner
                                  ? "text-[#047857] dark:text-[#22C55E]"
                                  : "text-[#111827] dark:text-[#F8FAFC]"
                              }`}
                            >
                              {formatBRL(offer.effectivePriceCents)}
                            </td>
                            <td className="py-3 px-3 text-right font-price text-[#047857] dark:text-[#22C55E] font-semibold">
                              {formatBRL(pixSim.pixEffectiveCents)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <BuyWithCouponButton
                                productId={offer.id}
                                couponCode={offer.bestCoupon?.code}
                                source="COMPARE"
                                variant={isWinner ? "default" : "outline"}
                                className="h-8 text-xs px-3"
                                label={offer.bestCoupon ? "Cupom + Ir" : "Ir à loja"}
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            /* ==================== VISÃO 3: LISTA ==================== */
            <div className="space-y-3">
              {visibleComparisons.map((comp) => {
                const winner = comp.winner ?? comp.offers[0];
                if (!winner) return null;
                const otherOffers = comp.offers.slice(1);

                return (
                  <Card
                    key={comp.canonicalId}
                    className="border-l-4 border-l-[#047857] dark:border-l-[#22C55E] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <ProductThumbnail
                        imageUrl={comp.imageUrl}
                        customIcon={comp.customIcon}
                        alt={comp.name}
                        size="sm"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <MarketplaceTag marketplace={winner.marketplace} compact />
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#047857] text-white px-2 py-0.5 text-[10px] font-bold">
                            <Trophy className="h-2.5 w-2.5" />
                            1º Melhor Preço
                          </span>
                          {winner.bestCoupon && (
                            <span className="coupon-ticket inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold">
                              <Ticket className="h-3 w-3" />
                              {winner.bestCoupon.code} (-{formatBRL(winner.bestCoupon.discountCents)})
                            </span>
                          )}
                        </div>

                        <Link
                          href={`/products/${comp.primaryProductId}`}
                          className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] hover:text-[#D63010] dark:hover:text-[#FF4D2D] hover:underline truncate block"
                        >
                          {comp.name}
                        </Link>

                        {otherOffers.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            {otherOffers.map((o, i) => (
                              <span
                                key={o.id}
                                className="inline-flex items-center gap-1 rounded-md bg-[#EEF2F7] dark:bg-white/10 px-2 py-0.5"
                              >
                                <span>{i + 2}º</span>
                                <span>{getMarketplaceMeta(o.marketplace).shortLabel}:</span>
                                <strong className="font-price text-[#111827] dark:text-[#F8FAFC]">
                                  {formatBRL(o.effectivePriceCents)}
                                </strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-4 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#E2E8F0] dark:border-white/10">
                      <div className="text-left lg:text-right">
                        <div className="flex items-baseline gap-2 lg:justify-end">
                          {winner.bestCoupon && (
                            <span className="text-xs line-through text-[#64748B] dark:text-[#94A3B8] font-price">
                              {formatBRL(winner.currentPriceCents)}
                            </span>
                          )}
                          <span className="text-xl font-extrabold font-price text-[#047857] dark:text-[#22C55E]">
                            {formatBRL(winner.effectivePriceCents)}
                          </span>
                        </div>
                        {comp.savingsVsHighestCents > 0 && (
                          <p className="text-[11px] font-semibold text-[#047857] dark:text-[#22C55E]">
                            Economize {formatBRL(comp.savingsVsHighestCents)}
                          </p>
                        )}
                      </div>

                      <BuyWithCouponButton
                        productId={winner.id}
                        couponCode={winner.bestCoupon?.code}
                        source="COMPARE"
                        variant="default"
                        label={winner.bestCoupon ? "Cupom + Ir" : "Ir para loja"}
                      />
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
