import { describe, expect, it } from "vitest";
import { analyzePriceHistory } from "@/lib/intelligence/price-analytics";

function makeDateDaysAgo(days: number): Date {
  const d = new Date("2026-12-12T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d;
}

describe("Price Intelligence & Fake Promo Detection", () => {
  it("identifies all-time low, average, and 30d drop on a genuine deal", () => {
    const snapshots = [];
    for (let d = 30; d >= 1; d--) {
      snapshots.push({
        priceCents: 200000,
        originalPriceCents: 220000,
        inStock: true,
        checkedAt: makeDateDaysAgo(d),
      });
    }
    snapshots.push({
      priceCents: 150000,
      originalPriceCents: 200000,
      inStock: true,
      checkedAt: makeDateDaysAgo(0),
    });

    const summary = analyzePriceHistory(snapshots);
    expect(summary.isAtAllTimeLow).toBe(true);
    expect(summary.allTimeLowCents).toBe(150000);
    expect(summary.change30dPercent).toBe(-25);
    expect(summary.fakePromo.isFakePromo).toBe(false);
  });

  it("detects 'metade do dobro' (fake promo spike before discount)", () => {
    const snapshots = [];
    // 25 dias em R$ 380,00
    for (let d = 30; d >= 6; d--) {
      snapshots.push({
        priceCents: 38000,
        originalPriceCents: 41000,
        inStock: true,
        checkedAt: makeDateDaysAgo(d),
      });
    }
    // Pico artificial para R$ 550,00 nos últimos dias
    for (let d = 5; d >= 2; d--) {
      snapshots.push({
        priceCents: 55000,
        originalPriceCents: 59000,
        inStock: true,
        checkedAt: makeDateDaysAgo(d),
      });
    }
    // Hoje anunciado "De R$ 590 por R$ 390"
    snapshots.push({
      priceCents: 39000,
      originalPriceCents: 59000,
      inStock: true,
      checkedAt: makeDateDaysAgo(0),
    });

    const summary = analyzePriceHistory(snapshots);
    expect(summary.fakePromo.isFakePromo).toBe(true);
    expect(summary.fakePromo.severity).toBe("HIGH");
    expect(summary.fakePromo.reason).toContain("metade do dobro");
  });

  it("detects inflated 'De' price when current price is not actually cheaper", () => {
    const snapshots = [];
    for (let d = 15; d >= 1; d--) {
      snapshots.push({
        priceCents: 10000,
        originalPriceCents: 11000,
        inStock: true,
        checkedAt: makeDateDaysAgo(d),
      });
    }
    snapshots.push({
      priceCents: 10200,
      originalPriceCents: 16000,
      inStock: true,
      checkedAt: makeDateDaysAgo(0),
    });

    const summary = analyzePriceHistory(snapshots);
    expect(summary.fakePromo.isFakePromo).toBe(true);
    expect(summary.fakePromo.severity).toBe("WARNING");
  });
});
