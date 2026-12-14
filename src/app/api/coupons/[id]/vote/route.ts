import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { computeCouponSuccessRate } from "@/lib/intelligence/best-deal";
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";

const voteSchema = z.object({
  worked: z.boolean(),
});

/**
 * Voto único por usuário (CouponVote @@unique([userId, couponId])) com rate-limit distribuído.
 * Evita inflação artificial da taxa de acerto; permite trocar o voto (👍 <-> 👎) de forma atômica.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const ip = getClientIp(request);
  const rate = await checkRateLimitDistributed(
    `coupon-vote:${user.userId}:${ip}`,
    20,
    5 * 60 * 1000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Muitos votos em sequência. Aguarde ${rate.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const { id } = await context.params;
  const existingCoupon = await prisma.coupon.findUnique({ where: { id } });
  if (!existingCoupon) {
    return NextResponse.json(
      { error: "Cupom não encontrado." },
      { status: 404 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = voteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Voto inválido." }, { status: 400 });
  }

  const desiredWorked = parsed.data.worked;
  const previousVote = await prisma.couponVote.findUnique({
    where: {
      userId_couponId: {
        userId: user.userId,
        couponId: id,
      },
    },
  });

  if (previousVote && previousVote.worked === desiredWorked) {
    return NextResponse.json({
      alreadyVoted: true,
      userVote: desiredWorked ? "WORKED" : "FAILED",
      coupon: {
        ...existingCoupon,
        successRatePercent: computeCouponSuccessRate(
          existingCoupon.workedCount,
          existingCoupon.failedCount
        ),
      },
    });
  }

  let updatedCoupon;
  if (!previousVote) {
    const [, coupon] = await prisma.$transaction([
      prisma.couponVote.create({
        data: {
          userId: user.userId,
          couponId: id,
          worked: desiredWorked,
        },
      }),
      prisma.coupon.update({
        where: { id },
        data: desiredWorked
          ? { workedCount: { increment: 1 } }
          : { failedCount: { increment: 1 } },
      }),
    ]);
    updatedCoupon = coupon;
  } else {
    // Usuário trocou de voto (ex: 👍 -> 👎): ajusta contadores atomicamente sem duplicar
    const [, coupon] = await prisma.$transaction([
      prisma.couponVote.update({
        where: { id: previousVote.id },
        data: { worked: desiredWorked },
      }),
      prisma.coupon.update({
        where: { id },
        data: desiredWorked
          ? {
              workedCount: { increment: 1 },
              failedCount: { set: Math.max(0, existingCoupon.failedCount - 1) },
            }
          : {
              failedCount: { increment: 1 },
              workedCount: { set: Math.max(0, existingCoupon.workedCount - 1) },
            },
      }),
    ]);
    updatedCoupon = coupon;
  }

  return NextResponse.json({
    alreadyVoted: false,
    switched: Boolean(previousVote),
    userVote: desiredWorked ? "WORKED" : "FAILED",
    coupon: {
      ...updatedCoupon,
      successRatePercent: computeCouponSuccessRate(
        updatedCoupon.workedCount,
        updatedCoupon.failedCount
      ),
    },
  });
}
