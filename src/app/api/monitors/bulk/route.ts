import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { getPlanEntitlements } from "@/lib/billing/entitlements";
import { recomputeProductIntelligence } from "@/lib/intelligence/materialize";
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
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";

const bulkImportSchema = z.object({
  urlsText: z.string().min(8, "Cole pelo menos uma URL válida."),
  minDropPercent: z.number().min(1).max(95).default(10),
  alertChannel: z.enum(["TELEGRAM", "EMAIL", "WHATSAPP"]).default("EMAIL"),
  notifyOnRestock: z.boolean().default(true),
  cooldownHours: z.number().int().min(1).max(168).default(24),
});

export interface BulkImportItemResult {
  url: string;
  status: "CREATED" | "EXISTING" | "INVALID" | "LIMIT_REACHED";
  title?: string;
  marketplace?: string;
  reason?: string;
}

export async function POST(request: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const ip = getClientIp(request);
  const rate = await checkRateLimitDistributed(
    `bulk-monitors:${user.userId}:${ip}`,
    10,
    10 * 60 * 1000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Muitas importações em lote em sequência. Aguarde ${rate.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = bulkImportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const entitlements = getPlanEntitlements(user.plan, user.role);
  if (
    parsed.data.alertChannel === "WHATSAPP" &&
    !entitlements.allowWhatsAppAlerts
  ) {
    return NextResponse.json(
      {
        error: `Alertas via WhatsApp exigem plano Pro ou superior (seu plano: ${entitlements.label}).`,
      },
      { status: 403 }
    );
  }

  // Extrai URLs separadas por quebra de linha, vírgula ou ponto e vírgula (máx. 20 por lote)
  const rawTokens = parsed.data.urlsText
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const uniqueUrls = Array.from(new Set(rawTokens)).slice(0, 20);
  if (uniqueUrls.length === 0) {
    return NextResponse.json(
      { error: "Nenhuma URL encontrada no texto informado." },
      { status: 400 }
    );
  }

  let currentCount = await prisma.priceMonitor.count({
    where: { userId: user.userId },
  });

  const results: BulkImportItemResult[] = [];

  for (const rawUrl of uniqueUrls) {
    try {
      const detectedBeforeExpand = detectMarketplaceFromUrl(rawUrl);
      if (detectedBeforeExpand) {
        assertMarketplaceAvailable(detectedBeforeExpand);
      }

      const shortRes = await resolveShortMarketplaceUrl(rawUrl);
      const { normalized, adapter } = resolveAdapterForUrl(shortRes.resolvedUrl);
      assertMarketplaceAvailable(normalized.marketplace);

      let product = await prisma.product.findUnique({
        where: {
          marketplace_externalId: {
            marketplace: normalized.marketplace,
            externalId: normalized.externalId,
          },
        },
      });

      const alreadyMonitored = product
        ? await prisma.priceMonitor.findUnique({
            where: {
              userId_productId: {
                userId: user.userId,
                productId: product.id,
              },
            },
          })
        : null;

      if (alreadyMonitored && product) {
        results.push({
          url: rawUrl,
          status: "EXISTING",
          title: product.title,
          marketplace: product.marketplace,
          reason: "Já monitorado na sua conta.",
        });
        continue;
      }

      if (currentCount >= entitlements.maxMonitors) {
        results.push({
          url: rawUrl,
          status: "LIMIT_REACHED",
          marketplace: normalized.marketplace,
          reason: `Limite de ${entitlements.maxMonitors} monitoramentos do plano ${entitlements.label} atingido.`,
        });
        continue;
      }

      if (!product) {
        const metadata = await adapter.fetchProduct(normalized);
        product = await prisma.product.create({
          data: {
            marketplace: metadata.marketplace,
            externalId: metadata.externalId,
            canonicalUrl: metadata.canonicalUrl,
            title: metadata.title,
            imageUrl: metadata.imageUrl,
            currentPriceCents: metadata.priceCents,
            originalPriceCents: metadata.originalPriceCents,
            inStock: metadata.inStock,
            sellerName: metadata.sellerName,
            priceSource: metadata.priceSource,
            lastCheckedAt: metadata.checkedAt,
          },
        });

        await prisma.priceSnapshot.create({
          data: {
            productId: product.id,
            priceCents: metadata.priceCents,
            originalPriceCents: metadata.originalPriceCents,
            inStock: metadata.inStock,
            sellerName: metadata.sellerName,
            checkedAt: metadata.checkedAt,
          },
        });

        await recomputeProductIntelligence(product.id);
      }

      const targetPriceCents = Math.round(
        product.currentPriceCents * (1 - parsed.data.minDropPercent / 100)
      );

      await prisma.priceMonitor.create({
        data: {
          userId: user.userId,
          productId: product.id,
          originalSubmittedUrl: rawUrl,
          initialPriceCents: product.currentPriceCents,
          targetPriceCents,
          minDropPercent: parsed.data.minDropPercent,
          notifyOnRestock: parsed.data.notifyOnRestock,
          alertChannel: parsed.data.alertChannel,
          cooldownHours: parsed.data.cooldownHours,
          isActive: true,
        },
      });

      currentCount += 1;
      results.push({
        url: rawUrl,
        status: "CREATED",
        title: product.title,
        marketplace: product.marketplace,
      });
    } catch (err) {
      if (err instanceof MarketplaceComingSoonError) {
        results.push({
          url: rawUrl,
          status: "INVALID",
          marketplace: err.marketplace,
          reason: err.message,
        });
        continue;
      }
      results.push({
        url: rawUrl,
        status: "INVALID",
        reason:
          err instanceof UnsupportedMarketplaceUrlError
            ? err.message
            : "URL inválida ou não suportada.",
      });
    }
  }

  return NextResponse.json({
    createdCount: results.filter((r) => r.status === "CREATED").length,
    existingCount: results.filter((r) => r.status === "EXISTING").length,
    invalidCount: results.filter((r) => r.status === "INVALID").length,
    limitReachedCount: results.filter((r) => r.status === "LIMIT_REACHED").length,
    results,
  });
}
