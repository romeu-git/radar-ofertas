export type BuySignalVerdict =
  | "BUY_NOW"
  | "GOOD_DEAL"
  | "WAIT"
  | "AVOID"
  | "OUT_OF_STOCK";

export interface BuySignalInput {
  currentPriceCents: number;
  effectivePriceCents?: number;
  allTimeLowCents: number | null;
  average30dCents: number | null;
  isAtAllTimeLow: boolean;
  isFakePromo: boolean;
  inStock: boolean;
  couponDiscountCents?: number;
}

export interface BuySignalResult {
  score: number; // 0..100
  verdict: BuySignalVerdict;
  label: string;
  reason: string;
  tone: "emerald" | "blue" | "amber" | "crimson" | "neutral";
}

/**
 * Motor determinístico de decisão "Comprar Agora vs. Esperar" (0 a 100).
 * Combina proximidade da mínima histórica, desconto real frente à média de 30 dias,
 * impacto de cupom ativo elegível e veto absoluto contra falsas promoções.
 */
export function computeBuySignal(input: BuySignalInput): BuySignalResult {
  if (!input.inStock) {
    return {
      score: 0,
      verdict: "OUT_OF_STOCK",
      label: "Sem estoque",
      reason: "Produto indisponível agora. Ative o alerta de volta ao estoque (Restock Alert).",
      tone: "neutral",
    };
  }

  if (input.isFakePromo) {
    return {
      score: 12,
      verdict: "AVOID",
      label: "Evitar • Falsa Promoção",
      reason: "Preço inflado artificialmente frente ao histórico recente. Aguarde queda real.",
      tone: "crimson",
    };
  }

  const effective = input.effectivePriceCents ?? input.currentPriceCents;
  const avg = input.average30dCents ?? input.currentPriceCents;
  const low = input.allTimeLowCents ?? input.currentPriceCents;
  const couponCents = Math.max(0, input.couponDiscountCents ?? 0);

  let score = 55;

  // 1. Proximidade da mínima histórica (até +25 pts)
  if (input.isAtAllTimeLow || effective <= low) {
    score += 25;
  } else if (low > 0) {
    const gapAboveLow = (effective - low) / low;
    if (gapAboveLow <= 0.05) score += 18;
    else if (gapAboveLow <= 0.12) score += 8;
    else if (gapAboveLow >= 0.25) score -= 12;
  }

  // 2. Desconto real vs média de 30 dias (-18 a +20 pts)
  if (avg > 0) {
    const discountVsAvg = ((avg - effective) / avg) * 100;
    if (discountVsAvg >= 15) score += 20;
    else if (discountVsAvg >= 8) score += 12;
    else if (discountVsAvg >= 3) score += 5;
    else if (discountVsAvg <= -10) score -= 18;
    else if (discountVsAvg <= -4) score -= 8;
  }

  // 3. Bônus por cupom elegível ativo (+6 a +12 pts)
  if (couponCents > 0 && input.currentPriceCents > 0) {
    const couponPct = (couponCents / input.currentPriceCents) * 100;
    score += couponPct >= 10 ? 12 : 6;
  }

  score = Math.max(5, Math.min(100, Math.round(score)));

  if (score >= 80) {
    return {
      score,
      verdict: "BUY_NOW",
      label: `Comprar Agora (${score}/100)`,
      reason:
        couponCents > 0
          ? "Mínima ou desconto real relevante potencializado por cupom ativo."
          : "Preço excelente frente à mínima histórica e à média dos últimos 30 dias.",
      tone: "emerald",
    };
  }

  if (score >= 62) {
    return {
      score,
      verdict: "GOOD_DEAL",
      label: `Bom Momento (${score}/100)`,
      reason: "Valor abaixo ou competitivo em relação à média recente do mercado.",
      tone: "blue",
    };
  }

  if (score >= 38) {
    return {
      score,
      verdict: "WAIT",
      label: `Aguardar Queda (${score}/100)`,
      reason: "Preço próximo ou acima do padrão recente. Defina um preço-alvo e espere o alerta.",
      tone: "amber",
    };
  }

  return {
    score,
    verdict: "AVOID",
    label: `Caro no Momento (${score}/100)`,
    reason: "Muito acima do menor preço histórico registrado. Recomendado aguardar promoção.",
    tone: "crimson",
  };
}
