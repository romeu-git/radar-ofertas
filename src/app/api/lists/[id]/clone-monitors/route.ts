import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { getPlanEntitlements } from "@/lib/billing/entitlements";
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";

/**
 * Permite que um usuário autenticado comece a monitorar todos os produtos
 * de uma vitrine pública (/u/[slug]) em 1 clique, respeitando os limites do seu plano.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const ip = getClientIp(request);
  const rate = await checkRateLimitDistributed(
    `clone-wishlist:${user.userId}:${ip}`,
    10,
    10 * 60 * 1000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Muitas solicitações em sequência. Aguarde ${rate.retryAfterSeconds}s.` },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const { id } = await context.params;
  const list = await prisma.wishlist.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: {
            select: {
              id: true,
              canonicalUrl: true,
              currentPriceCents: true,
            },
          },
        },
      },
    },
  });

  if (!list || (!list.isPublic && list.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Vitrine não encontrada ou privada." },
      { status: 404 }
    );
  }

  const entitlements = getPlanEntitlements(user.plan, user.role);
  let currentCount = await prisma.priceMonitor.count({
    where: { userId: user.userId },
  });

  let createdCount = 0;
  let existingCount = 0;
  let skippedLimitCount = 0;

  for (const item of list.items) {
    const already = await prisma.priceMonitor.findUnique({
      where: {
        userId_productId: {
          userId: user.userId,
          productId: item.productId,
        },
      },
      select: { id: true },
    });

    if (already) {
      existingCount += 1;
      continue;
    }

    if (currentCount >= entitlements.maxMonitors) {
      skippedLimitCount += 1;
      continue;
    }

    const targetPriceCents = Math.round(item.product.currentPriceCents * 0.9);

    await prisma.priceMonitor.create({
      data: {
        userId: user.userId,
        productId: item.productId,
        originalSubmittedUrl: item.product.canonicalUrl,
        initialPriceCents: item.product.currentPriceCents,
        targetPriceCents,
        minDropPercent: 10,
        notifyOnRestock: true,
        alertChannel: "EMAIL",
        cooldownHours: 24,
        isActive: true,
      },
    });

    currentCount += 1;
    createdCount += 1;
  }

  return NextResponse.json({
    ok: true,
    createdCount,
    existingCount,
    skippedLimitCount,
    maxMonitors: entitlements.maxMonitors,
  });
}
