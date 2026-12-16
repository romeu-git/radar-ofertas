import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth/guards";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import { formatBroadcastPost } from "@/lib/broadcasts/formatter";
import {
  assertMarketplaceAvailable,
  resolveAdapterForUrl,
} from "@/lib/marketplaces/registry";
import {
  MarketplaceComingSoonError,
  UnsupportedMarketplaceUrlError,
} from "@/lib/marketplaces/url-parser";
import { createManualBroadcastSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const offers = await prisma.broadcastOffer.findMany({
    where: status && status !== "ALL" ? { status } : undefined,
    include: {
      product: { select: { id: true, title: true, currentPriceCents: true } },
      dispatches: {
        orderBy: { dispatchedAt: "desc" },
        include: { channelConfig: { select: { name: true, provider: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const channels = await prisma.broadcastChannelConfig.findMany({
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ offers, channels });
}

export async function POST(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = createManualBroadcastSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const { normalized, adapter } = resolveAdapterForUrl(parsed.data.url);
    assertMarketplaceAvailable(normalized.marketplace);
    const metadata = await adapter.fetchProduct(normalized);
    const { affiliateUrl } = rewriteToAffiliateUrl(normalized.canonicalUrl);

    const originalPriceCents = Math.round(parsed.data.originalPriceReais * 100);
    const promoPriceCents = Math.round(parsed.data.promoPriceReais * 100);
    const discountPercent =
      originalPriceCents > promoPriceCents
        ? Number(
            (
              ((originalPriceCents - promoPriceCents) / originalPriceCents) *
              100
            ).toFixed(1)
          )
        : 0;

    const title = parsed.data.title?.trim() || metadata.title;
    const couponCode = parsed.data.couponCode?.trim().toUpperCase() || null;

    const formattedMessage = formatBroadcastPost({
      marketplace: normalized.marketplace,
      title,
      originalPriceCents,
      promoPriceCents,
      discountPercent,
      couponCode,
      affiliateUrl,
      isHistoricalLow: false,
    });

    const offer = await prisma.broadcastOffer.create({
      data: {
        source: "MANUAL",
        marketplace: normalized.marketplace,
        title,
        imageUrl: metadata.imageUrl,
        originalPriceCents,
        promoPriceCents,
        discountPercent,
        couponCode,
        affiliateUrl,
        isHistoricalLow: false,
        isFakePromoFlagged: false,
        formattedMessage,
        status: "PENDING",
      },
      include: { dispatches: true },
    });

    return NextResponse.json({ offer }, { status: 201 });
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao criar oferta manual." },
      { status: 500 }
    );
  }
}
