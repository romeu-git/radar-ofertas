"use client";

import { useMemo, useState } from "react";
import { Calculator, CreditCard, QrCode, Sparkles } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { simulatePaymentOptions } from "@/lib/intelligence/payment-simulator";
import { formatBRL } from "@/lib/utils";

interface PaymentSimulatorCardProps {
  storePriceCents: number;
  bestCouponCode?: string | null;
  bestCouponDiscountCents?: number;
}

export function PaymentSimulatorCard({
  storePriceCents,
  bestCouponCode,
  bestCouponDiscountCents = 0,
}: PaymentSimulatorCardProps) {
  const [pixDiscount, setPixDiscount] = useState("5");
  const [cashback, setCashback] = useState("4");
  const [installments, setInstallments] = useState("10");

  const result = useMemo(
    () =>
      simulatePaymentOptions({
        storePriceCents,
        couponDiscountCents: bestCouponDiscountCents,
        pixDiscountPercent: Number.parseFloat(pixDiscount) || 0,
        cashbackPercent: Number.parseFloat(cashback) || 0,
        installmentsCount: Number.parseInt(installments, 10) || 1,
      }),
    [storePriceCents, bestCouponDiscountCents, pixDiscount, cashback, installments]
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[#D9381E]" />
            Simulador: Pix + Cashback vs. Parcelado sem Juros
          </CardTitle>
          <Badge variant={result.recommendation === "PIX" ? "success" : "accent"}>
            <Sparkles className="h-3 w-3" />
            Melhor opção: {result.recommendation === "PIX" ? "Pix à vista" : `${result.installmentsCount}x sem juros`}
          </Badge>
        </div>
        <CardDescription>
          Simule o custo líquido real combinando{" "}
          {bestCouponCode
            ? `cupom ${bestCouponCode} (-${formatBRL(bestCouponDiscountCents)}), `
            : ""}
          desconto no Pix, cashback (Méliuz/Inter/Nubank) e rendimento do parcelamento (~0,85%/mês).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label htmlFor="sim-pix" className="text-xs text-[#4B5563]">
              Desconto Pix (%)
            </Label>
            <Input
              id="sim-pix"
              type="number"
              min="0"
              max="30"
              step="0.5"
              value={pixDiscount}
              onChange={(e) => setPixDiscount(e.target.value)}
              className="font-price"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sim-cb" className="text-xs text-[#4B5563]">
              Cashback (%)
            </Label>
            <Input
              id="sim-cb"
              type="number"
              min="0"
              max="25"
              step="0.5"
              value={cashback}
              onChange={(e) => setCashback(e.target.value)}
              className="font-price"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sim-inst" className="text-xs text-[#4B5563]">
              Parcelas sem juros
            </Label>
            <Input
              id="sim-inst"
              type="number"
              min="1"
              max="24"
              value={installments}
              onChange={(e) => setInstallments(e.target.value)}
              className="font-price"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Card Pix */}
          <div
            className={`rounded-xl border p-4 space-y-1.5 ${
              result.recommendation === "PIX"
                ? "border-2 border-[#047857] bg-[#ECFDF5]/40"
                : "border-[#E5E7EB] bg-[#F8F9FC]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111318] flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-[#047857]" />
                À vista no Pix
              </span>
              {result.recommendation === "PIX" && (
                <Badge variant="success">Vantagem</Badge>
              )}
            </div>
            <p className="text-2xl font-extrabold font-price text-[#047857]">
              {formatBRL(result.pixEffectiveCents)}
            </p>
            <p className="text-[11px] text-[#4B5563] font-price">
              Paga {formatBRL(result.pixGrossCents)} • Cashback volta{" "}
              {formatBRL(result.pixCashbackCents)}
            </p>
          </div>

          {/* Card Parcelado */}
          <div
            className={`rounded-xl border p-4 space-y-1.5 ${
              result.recommendation === "INSTALLMENTS"
                ? "border-2 border-[#1D4ED8] bg-[#EFF6FF]/50"
                : "border-[#E5E7EB] bg-[#F8F9FC]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111318] flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-[#1D4ED8]" />
                Parcelado {result.installmentsCount}x sem juros
              </span>
              {result.recommendation === "INSTALLMENTS" && (
                <Badge variant="accent">Vantagem</Badge>
              )}
            </div>
            <p className="text-2xl font-extrabold font-price text-[#111318]">
              {result.installmentsCount}x {formatBRL(result.installmentMonthlyCents)}
            </p>
            <p className="text-[11px] text-[#4B5563] font-price">
              Valor presente líq.: {formatBRL(result.installmentPresentValueCents)} • Cashback{" "}
              {formatBRL(result.installmentCashbackCents)}
            </p>
          </div>
        </div>

        <p className="text-xs text-[#4B5563] bg-[#F1F3F9] rounded-lg px-3 py-2 border border-[#E5E7EB]">
          <strong className="text-[#111318]">Análise:</strong> {result.explanation} (diferença estimada de{" "}
          <strong className="font-price text-[#111318]">
            {formatBRL(result.savingsWithRecommendedCents)}
          </strong>
          ).
        </p>
      </CardContent>
    </Card>
  );
}
