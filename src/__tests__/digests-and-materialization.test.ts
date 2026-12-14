import { describe, expect, it } from "vitest";
import { isDigestDue } from "@/lib/jobs/send-digests.service";
import { readMaterializedIntelligence } from "@/lib/intelligence/materialize";
import { normalizeProductUrl } from "@/lib/marketplaces/url-parser";

describe("High-Priority Improvements & Mercado Livre Catalog Normalization", () => {
  it("normalizes Mercado Livre catalog URLs with #fragment tracking params", () => {
    const url =
      "https://www.mercadolivre.com.br/barra-fixa-porta-ajustavel-exercicios-musculacao-flexao-com-nivel-treino-calistenia-shopthis/p/MLB46401915#reco_item_pos=2&reco_backend=item_decorator&da_id=second_best_navigation_trend";
    const parsed = normalizeProductUrl(url);

    expect(parsed.marketplace).toBe("MERCADO_LIVRE");
    expect(parsed.externalId).toBe("MLB46401915");
    expect(parsed.resourceType).toBe("CATALOG");
    expect(parsed.canonicalUrl).toBe(
      "https://www.mercadolivre.com.br/p/MLB46401915"
    );
    expect(parsed.strippedParams).toContain("reco_item_pos");
    expect(parsed.strippedParams).toContain("da_id");
  });

  it("evaluates periodic digest due windows accurately for DAILY, WEEKLY, MONTHLY", () => {
    const now = new Date("2026-12-13T12:00:00Z");

    expect(isDigestDue("DAILY", null, now)).toBe(true);
    expect(
      isDigestDue("DAILY", new Date("2026-12-13T00:00:00Z"), now) // 12h ago
    ).toBe(false);
    expect(
      isDigestDue("DAILY", new Date("2026-12-12T10:00:00Z"), now) // 26h ago
    ).toBe(true);
    expect(
      isDigestDue("WEEKLY", new Date("2026-12-10T12:00:00Z"), now) // 3d ago
    ).toBe(false);
    expect(
      isDigestDue("WEEKLY", new Date("2026-12-05T12:00:00Z"), now) // 8d ago
    ).toBe(true);
    expect(
      isDigestDue("MONTHLY", new Date("2026-12-01T12:00:00Z"), now, true) // forced
    ).toBe(true);
  });

  it("maps materialized Product columns in O(1) without loading snapshots", () => {
    const summary = readMaterializedIntelligence({
      currentPriceCents: 149900,
      originalPriceCents: 199900,
      allTimeLowCents: 149900,
      allTimeLowAt: new Date("2026-12-13T00:00:00Z"),
      allTimeHighCents: 194900,
      avg30dCents: 184000,
      change30dPercent: -23.1,
      discountVsAvgPercent: 18.5,
      isAtAllTimeLow: true,
      isFakePromo: false,
      fakePromoSeverity: "NONE",
      fakePromoReason: null,
      snapshotCount: 31,
    });

    expect(summary.isAtAllTimeLow).toBe(true);
    expect(summary.averagePriceCents).toBe(184000);
    expect(summary.allTimeLowCents).toBe(149900);
    expect(summary.change30dPercent).toBe(-23.1);
    expect(summary.snapshotCount).toBe(31);
    expect(summary.fakePromo.isFakePromo).toBe(false);
  });
});
