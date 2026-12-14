import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth/guards";
import { formatBroadcastPost } from "@/lib/broadcasts/formatter";
import { updateBroadcastSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.broadcastOffer.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }
  const parsed = updateBroadcastSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const nextCoupon =
    parsed.data.couponCode !== undefined
      ? parsed.data.couponCode?.trim().toUpperCase() || null
      : existing.couponCode;

  const nextMessage =
    parsed.data.formattedMessage ??
    (parsed.data.couponCode !== undefined
      ? formatBroadcastPost({
          marketplace: existing.marketplace,
          title: existing.title,
          originalPriceCents: existing.originalPriceCents,
          promoPriceCents: existing.promoPriceCents,
          discountPercent: existing.discountPercent,
          couponCode: nextCoupon,
          affiliateUrl: existing.affiliateUrl,
          productId: existing.productId,
          isHistoricalLow: existing.isHistoricalLow,
        })
      : existing.formattedMessage);

  const updated = await prisma.broadcastOffer.update({
    where: { id },
    data: {
      couponCode: nextCoupon,
      formattedMessage: nextMessage,
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
    },
  });

  return NextResponse.json({ offer: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.broadcastOffer.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
  }
  await prisma.broadcastOffer.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
