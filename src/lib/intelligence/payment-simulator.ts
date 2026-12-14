export interface PaymentSimulationInput {
  storePriceCents: number;
  couponDiscountCents?: number;
  pixDiscountPercent?: number;
  cashbackPercent?: number;
  installmentsCount?: number;
  /** Rendimento mensal líquido estimado (ex: 0.85% CDI líquido/mês) para comparar valor do dinheiro no tempo */
  monthlyYieldPercent?: number;
}

export interface PaymentSimulationResult {
  priceAfterCouponCents: number;
  pixGrossCents: number;
  pixDiscountCents: number;
  pixCashbackCents: number;
  pixEffectiveCents: number;
  installmentsCount: number;
  installmentTotalCents: number;
  installmentMonthlyCents: number;
  installmentCashbackCents: number;
  installmentEffectiveCents: number;
  installmentPresentValueCents: number;
  recommendation: "PIX" | "INSTALLMENTS";
  savingsWithRecommendedCents: number;
  explanation: string;
}

/**
 * Calcula e compara o custo líquido real entre pagar à vista no Pix (com desconto + cashback)
 * versus parcelado sem juros (com cashback e valor presente ajustado pelo rendimento mensal).
 */
export function simulatePaymentOptions(
  input: PaymentSimulationInput
): PaymentSimulationResult {
  const coupon = Math.max(0, input.couponDiscountCents ?? 0);
  const priceAfterCouponCents = Math.max(100, input.storePriceCents - coupon);

  const pixDiscountPct = Math.min(30, Math.max(0, input.pixDiscountPercent ?? 5));
  const cashbackPct = Math.min(30, Math.max(0, input.cashbackPercent ?? 4));
  const installmentsCount = Math.min(24, Math.max(1, Math.round(input.installmentsCount ?? 10)));
  const monthlyRate = Math.max(0, input.monthlyYieldPercent ?? 0.85) / 100;

  // Opção 1: Pix à vista
  const pixDiscountCents = Math.round(
    (priceAfterCouponCents * pixDiscountPct) / 100
  );
  const pixGrossCents = Math.max(100, priceAfterCouponCents - pixDiscountCents);
  const pixCashbackCents = Math.round((pixGrossCents * cashbackPct) / 100);
  const pixEffectiveCents = Math.max(0, pixGrossCents - pixCashbackCents);

  // Opção 2: Parcelado sem juros
  const installmentTotalCents = priceAfterCouponCents;
  const installmentMonthlyCents = Math.round(
    installmentTotalCents / installmentsCount
  );
  const installmentCashbackCents = Math.round(
    (installmentTotalCents * cashbackPct) / 100
  );
  const installmentEffectiveCents = Math.max(
    0,
    installmentTotalCents - installmentCashbackCents
  );

  // Valor presente das parcelas (trazido a valor presente pelo rendimento mensal)
  let pvSum = 0;
  if (monthlyRate === 0) {
    pvSum = installmentTotalCents;
  } else {
    const exactPayment = installmentTotalCents / installmentsCount;
    for (let k = 1; k <= installmentsCount; k++) {
      pvSum += exactPayment / Math.pow(1 + monthlyRate, k);
    }
  }
  const installmentPresentValueCents = Math.max(
    0,
    Math.round(pvSum - installmentCashbackCents)
  );

  const recommendation =
    pixEffectiveCents <= installmentPresentValueCents ? "PIX" : "INSTALLMENTS";

  const savingsWithRecommendedCents = Math.abs(
    installmentPresentValueCents - pixEffectiveCents
  );

  const explanation =
    recommendation === "PIX"
      ? `O Pix à vista (${pixDiscountPct}% OFF + ${cashbackPct}% cashback) supera o rendimento do parcelamento em ${installmentsCount}x sem juros.`
      : `Parcelar em ${installmentsCount}x sem juros mantendo o dinheiro rendendo (~${(monthlyRate * 100).toFixed(2)}%/mês) traz custo presente menor que o desconto de ${pixDiscountPct}% no Pix.`;

  return {
    priceAfterCouponCents,
    pixGrossCents,
    pixDiscountCents,
    pixCashbackCents,
    pixEffectiveCents,
    installmentsCount,
    installmentTotalCents,
    installmentMonthlyCents,
    installmentCashbackCents,
    installmentEffectiveCents,
    installmentPresentValueCents,
    recommendation,
    savingsWithRecommendedCents,
    explanation,
  };
}
