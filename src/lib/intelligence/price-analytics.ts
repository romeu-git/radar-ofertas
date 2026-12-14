export interface SnapshotPoint {
  priceCents: number;
  originalPriceCents: number | null;
  inStock: boolean;
  checkedAt: Date | string;
}

export interface FakePromoAnalysis {
  isFakePromo: boolean;
  severity: "NONE" | "WARNING" | "HIGH";
  reason: string | null;
}

export interface PriceIntelligenceSummary {
  currentPriceCents: number;
  originalPriceCents: number | null;
  allTimeLowCents: number;
  allTimeLowAt: string | null;
  allTimeHighCents: number;
  averagePriceCents: number;
  change30dPercent: number | null;
  discountVsAveragePercent: number | null;
  isAtAllTimeLow: boolean;
  fakePromo: FakePromoAnalysis;
  snapshotCount: number;
}

function toTimestamp(d: Date | string): number {
  return typeof d === "string" ? new Date(d).getTime() : d.getTime();
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((acc, n) => acc + n, 0) / nums.length;
}

/**
 * Calcula indicadores históricos de preço e detecta padrões de "Falsa Promoção" ("metade do dobro").
 */
export function analyzePriceHistory(
  snapshots: SnapshotPoint[]
): PriceIntelligenceSummary {
  if (snapshots.length === 0) {
    return {
      currentPriceCents: 0,
      originalPriceCents: null,
      allTimeLowCents: 0,
      allTimeLowAt: null,
      allTimeHighCents: 0,
      averagePriceCents: 0,
      change30dPercent: null,
      discountVsAveragePercent: null,
      isAtAllTimeLow: false,
      fakePromo: { isFakePromo: false, severity: "NONE", reason: null },
      snapshotCount: 0,
    };
  }

  const sorted = [...snapshots].sort(
    (a, b) => toTimestamp(a.checkedAt) - toTimestamp(b.checkedAt)
  );

  const latest = sorted[sorted.length - 1];
  const latestTs = toTimestamp(latest.checkedAt);
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  let allTimeLow = sorted[0];
  let allTimeHighCents = sorted[0].priceCents;

  for (const snap of sorted) {
    if (snap.priceCents < allTimeLow.priceCents) {
      allTimeLow = snap;
    }
    if (snap.priceCents > allTimeHighCents) {
      allTimeHighCents = snap.priceCents;
    }
  }

  const last30d = sorted.filter((s) => latestTs - toTimestamp(s.checkedAt) <= thirtyDaysMs);
  const referenceWindow = last30d.length > 0 ? last30d : sorted;
  const averagePriceCents = Math.round(avg(referenceWindow.map((s) => s.priceCents)));

  // Variação nos últimos 30 dias (primeiro ponto da janela de 30d vs preço atual)
  const oldestIn30d = referenceWindow[0];
  const change30dPercent =
    oldestIn30d && oldestIn30d.priceCents > 0
      ? Number(
          (
            ((latest.priceCents - oldestIn30d.priceCents) / oldestIn30d.priceCents) *
            100
          ).toFixed(1)
        )
      : null;

  const discountVsAveragePercent =
    averagePriceCents > 0
      ? Number(
          (((averagePriceCents - latest.priceCents) / averagePriceCents) * 100).toFixed(1)
        )
      : null;

  const isAtAllTimeLow =
    sorted.length >= 2 && latest.priceCents <= allTimeLow.priceCents;

  // ============================================================================
  // DETECTOR DE "FALSA PROMOÇÃO"
  // ============================================================================
  const baselineWindow = referenceWindow.filter(
    (s) => latestTs - toTimestamp(s.checkedAt) > sevenDaysMs
  );
  const recentWindow = referenceWindow.filter(
    (s) => latestTs - toTimestamp(s.checkedAt) <= sevenDaysMs
  );

  const baselineAvg =
    baselineWindow.length >= 3
      ? avg(baselineWindow.map((s) => s.priceCents))
      : averagePriceCents;

  let fakePromo: FakePromoAnalysis = {
    isFakePromo: false,
    severity: "NONE",
    reason: null,
  };

  // Regra B ("Metade do dobro"): pico artificial >= +15% nos últimos 7 dias seguido de retorno ao preço normal/mais alto
  if (baselineWindow.length >= 3 && recentWindow.length >= 2) {
    const recentPeak = Math.max(...recentWindow.map((s) => s.priceCents));
    const hadArtificialSpike = recentPeak >= baselineAvg * 1.15;
    const advertisedDiscount =
      latest.originalPriceCents !== null &&
      latest.originalPriceCents >= latest.priceCents * 1.15;
    const notActuallyCheaper = latest.priceCents >= baselineAvg * 0.98;

    if (hadArtificialSpike && advertisedDiscount && notActuallyCheaper) {
      fakePromo = {
        isFakePromo: true,
        severity: "HIGH",
        reason:
          "Padrão de 'metade do dobro': o preço subiu abruptamente nos últimos dias antes de anunciar desconto, mas o valor atual não é menor que a média histórica.",
      };
    }
  }

  // Regra A ("Preço 'De' inflado"): originalPrice > 20% acima da média de 30d enquanto o preço atual está igual/acima da média
  if (
    !fakePromo.isFakePromo &&
    latest.originalPriceCents !== null &&
    baselineAvg > 0 &&
    latest.originalPriceCents >= baselineAvg * 1.2 &&
    latest.priceCents >= baselineAvg * 0.99
  ) {
    fakePromo = {
      isFakePromo: true,
      severity: "WARNING",
      reason:
        "Preço 'De' inflado: o valor riscado está muito acima da média dos últimos 30 dias, mas o preço atual está igual ou acima do normal.",
    };
  }

  return {
    currentPriceCents: latest.priceCents,
    originalPriceCents: latest.originalPriceCents,
    allTimeLowCents: allTimeLow.priceCents,
    allTimeLowAt: new Date(allTimeLow.checkedAt).toISOString(),
    allTimeHighCents,
    averagePriceCents,
    change30dPercent,
    discountVsAveragePercent,
    isAtAllTimeLow,
    fakePromo,
    snapshotCount: sorted.length,
  };
}
