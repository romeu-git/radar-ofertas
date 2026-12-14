import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import {
  estimateCommissionCents,
  normalizeClickSource,
} from "@/lib/affiliates/analytics";
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";
import { isAutomatedBotUserAgent } from "@/lib/security/bot-guard";

export async function GET(
  request: Request,
  context: { params: Promise<{ productId: string }> }
) {
  const ip = getClientIp(request);
  const rate = await checkRateLimitDistributed(
    `affiliate-out:${ip}`,
    45,
    5 * 60 * 1000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas requisições em sequência. Tente novamente em instantes." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const { productId } = await context.params;
  const { searchParams } = new URL(request.url);
  const couponCode =
    searchParams.get("coupon")?.trim().toUpperCase().slice(0, 40) || null;
  const source = normalizeClickSource(searchParams.get("source"));

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      marketplace: true,
      canonicalUrl: true,
      currentPriceCents: true,
    },
  });

  if (!product) {
    return NextResponse.json(
      { error: "Produto não encontrado." },
      { status: 404 }
    );
  }

  const userAgent = request.headers.get("user-agent");
  const isBot = isAutomatedBotUserAgent(userAgent);

  // Bots (Googlebot, WhatsApp/Telegram link previewers, etc.) ainda recebem o 302,
  // mas NÃO inflam contagem de cliques nem estimativa de receita de afiliados.
  if (!isBot) {
    const estimatedCommissionCents = estimateCommissionCents(
      product.marketplace,
      product.currentPriceCents
    );

    await prisma.$transaction([
      prisma.product.update({
        where: { id: product.id },
        data: { clickCount: { increment: 1 } },
      }),
      prisma.affiliateClickEvent.create({
        data: {
          productId: product.id,
          marketplace: product.marketplace,
          source,
          couponCode,
          priceAtClickCents: product.currentPriceCents,
          estimatedCommissionCents,
        },
      }),
    ]);
  }

  const { affiliateUrl } = rewriteToAffiliateUrl(product.canonicalUrl);
  const finalUrl = new URL(affiliateUrl);

  // Mantém metadado não-invasivo no hash para leitura automática pela Extensão Chrome/Edge do Radar de Ofertas
  if (couponCode) {
    finalUrl.hash = `radar_coupon=${encodeURIComponent(couponCode)}`;
  }

  const response = NextResponse.redirect(finalUrl.toString(), { status: 302 });
  response.headers.set(
    "X-Radar-Click-Tracked",
    isBot ? "bot-ignored" : "tracked"
  );
  return response;
}
