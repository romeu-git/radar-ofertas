import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { getPlanEntitlements } from "@/lib/billing/entitlements";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import {
  readMaterializedIntelligence,
  recomputeProductIntelligence,
} from "@/lib/intelligence/materialize";
import {
  assertMarketplaceAvailable,
  resolveAdapterForUrl,
} from "@/lib/marketplaces/registry";
import { resolveShortMarketplaceUrl } from "@/lib/marketplaces/short-link-resolver";
import {
  MarketplaceComingSoonError,
  UnsupportedMarketplaceUrlError,
  detectMarketplaceFromUrl,
} from "@/lib/marketplaces/url-parser";
import { createMonitorSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  // Leitura O(1): consome métricas materializadas diretamente da tabela Product
  const monitors = await prisma.priceMonitor.findMany({
    where: { userId: user.userId },
    include: {
      product: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const enriched = monitors.map((m) => {
    const intelligence = readMaterializedIntelligence(m.product);
    const affiliate = rewriteToAffiliateUrl(m.product.canonicalUrl);
    return {
      ...m,
      intelligence,
      affiliateUrl: affiliate.affiliateUrl,
    };
  });

  return NextResponse.json({ monitors: enriched });
}

export async function POST(request: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const parsed = createMonitorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    // Enforcement server-side de Entitlements do plano (monetização segura)
    const entitlements = getPlanEntitlements(user.plan, user.role);
    if (
      parsed.data.alertChannel === "WHATSAPP" &&
      !entitlements.allowWhatsAppAlerts
    ) {
      return NextResponse.json(
        {
          error: `Alertas via WhatsApp exigem plano Pro ou superior (seu plano atual: ${entitlements.label}). Use E-mail ou Telegram, ou faça upgrade.`,
        },
        { status: 403 }
      );
    }

    const currentMonitorCount = await prisma.priceMonitor.count({
      where: { userId: user.userId },
    });
    if (currentMonitorCount >= entitlements.maxMonitors) {
      return NextResponse.json(
        {
          error: `Limite de ${entitlements.maxMonitors} monitoramentos atingido no plano ${entitlements.label}. Remova um item ou faça upgrade.`,
        },
        { status: 403 }
      );
    }

    const detectedBeforeExpand = detectMarketplaceFromUrl(parsed.data.url);
    if (detectedBeforeExpand) {
      assertMarketplaceAvailable(detectedBeforeExpand);
    }

    const shortResolution = await resolveShortMarketplaceUrl(parsed.data.url);
    const { normalized, adapter } = resolveAdapterForUrl(
      shortResolution.resolvedUrl
    );
    assertMarketplaceAvailable(normalized.marketplace);
    const canOverrideGlobalCatalog = user.role === "ADMIN";
    const hasManualPrice =
      canOverrideGlobalCatalog &&
      parsed.data.overridePriceReais !== null &&
      parsed.data.overridePriceReais !== undefined;
    const manualPriceCents = hasManualPrice
      ? Math.round(parsed.data.overridePriceReais! * 100)
      : null;

    let product = await prisma.product.findUnique({
      where: {
        marketplace_externalId: {
          marketplace: normalized.marketplace,
          externalId: normalized.externalId,
        },
      },
    });

    const cacheTtlMs = 15 * 60 * 1000;
    const isFreshCache =
      product !== null &&
      !hasManualPrice &&
      Date.now() - product.lastCheckedAt.getTime() < cacheTtlMs;

    if (!product) {
      const metadata = await adapter.fetchProduct(normalized);
      const effectivePrice = manualPriceCents ?? metadata.priceCents;
      const effectiveOriginal =
        manualPriceCents !== null ? null : metadata.originalPriceCents;
      const effectiveSource =
        manualPriceCents !== null ? "MANUAL" : metadata.priceSource;

      product = await prisma.product.create({
        data: {
          marketplace: metadata.marketplace,
          externalId: metadata.externalId,
          canonicalUrl: metadata.canonicalUrl,
          title: parsed.data.overrideTitle?.trim() || metadata.title,
          imageUrl: metadata.imageUrl,
          currentPriceCents: effectivePrice,
          originalPriceCents: effectiveOriginal,
          inStock: metadata.inStock,
          sellerName: metadata.sellerName,
          priceSource: effectiveSource,
          lastCheckedAt: metadata.checkedAt,
        },
      });

      await prisma.priceSnapshot.create({
        data: {
          productId: product.id,
          priceCents: effectivePrice,
          originalPriceCents: effectiveOriginal,
          inStock: metadata.inStock,
          sellerName: metadata.sellerName,
          checkedAt: metadata.checkedAt,
        },
      });

      await recomputeProductIntelligence(product.id);
    } else if (hasManualPrice || !isFreshCache) {
      const metadata = await adapter.fetchProduct(normalized, {
        existingTitle: product.title,
        existingImageUrl: product.imageUrl,
        existingSellerName: product.sellerName,
        previousPriceCents: product.currentPriceCents,
        previousOriginalPriceCents: product.originalPriceCents,
      });

      const effectivePrice = manualPriceCents ?? metadata.priceCents;
      const effectiveOriginal =
        manualPriceCents !== null ? null : metadata.originalPriceCents;
      const effectiveSource =
        manualPriceCents !== null ? "MANUAL" : metadata.priceSource;

      product = await prisma.product.update({
        where: { id: product.id },
        data: {
          ...(canOverrideGlobalCatalog && parsed.data.overrideTitle?.trim()
            ? { title: parsed.data.overrideTitle.trim() }
            : {}),
          currentPriceCents: effectivePrice,
          originalPriceCents: effectiveOriginal,
          inStock: metadata.inStock,
          sellerName: metadata.sellerName,
          priceSource: effectiveSource,
          lastCheckedAt: metadata.checkedAt,
        },
      });

      await prisma.priceSnapshot.create({
        data: {
          productId: product.id,
          priceCents: effectivePrice,
          originalPriceCents: effectiveOriginal,
          inStock: metadata.inStock,
          sellerName: metadata.sellerName,
          checkedAt: metadata.checkedAt,
        },
      });

      await recomputeProductIntelligence(product.id);
    }

    const targetPriceCents =
      parsed.data.targetPriceReais !== null &&
      parsed.data.targetPriceReais !== undefined
        ? Math.round(parsed.data.targetPriceReais * 100)
        : null;

    const monitor = await prisma.priceMonitor.upsert({
      where: {
        userId_productId: {
          userId: user.userId,
          productId: product.id,
        },
      },
      update: {
        targetPriceCents,
        minDropPercent: parsed.data.minDropPercent ?? null,
        notifyOnRestock: parsed.data.notifyOnRestock,
        alertChannel: parsed.data.alertChannel,
        digestFrequency: parsed.data.digestFrequency,
        digestChannel:
          parsed.data.digestFrequency === "NONE"
            ? null
            : parsed.data.digestChannel ?? null,
        cooldownHours: parsed.data.cooldownHours,
        isActive: true,
      },
      create: {
        userId: user.userId,
        productId: product.id,
        originalSubmittedUrl: parsed.data.url,
        initialPriceCents: product.currentPriceCents,
        targetPriceCents,
        minDropPercent: parsed.data.minDropPercent ?? null,
        notifyOnRestock: parsed.data.notifyOnRestock,
        alertChannel: parsed.data.alertChannel,
        digestFrequency: parsed.data.digestFrequency,
        digestChannel:
          parsed.data.digestFrequency === "NONE"
            ? null
            : parsed.data.digestChannel ?? null,
        cooldownHours: parsed.data.cooldownHours,
        isActive: true,
      },
      include: { product: true },
    });

    const affiliate = rewriteToAffiliateUrl(product.canonicalUrl);

    return NextResponse.json(
      {
        monitor,
        affiliate,
        strippedParams: normalized.strippedParams,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof MarketplaceComingSoonError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          marketplace: err.marketplace,
          comingSoon: true,
        },
        { status: err.statusCode }
      );
    }
    if (err instanceof UnsupportedMarketplaceUrlError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Create monitor error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao criar monitoramento.",
      },
      { status: 500 }
    );
  }
}
