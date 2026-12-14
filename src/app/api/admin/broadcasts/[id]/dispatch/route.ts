import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth/guards";
import { sendBroadcastToChannel } from "@/lib/broadcasts/webhook-sender";
import { decryptSecret } from "@/lib/security/crypto";
import { dispatchBroadcastSchema } from "@/lib/validation/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  const { id } = await context.params;
  const offer = await prisma.broadcastOffer.findUnique({ where: { id } });
  if (!offer) {
    return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }
  const parsed = dispatchBroadcastSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Selecione ao menos um canal." },
      { status: 400 }
    );
  }

  const channels = await prisma.broadcastChannelConfig.findMany({
    where: { id: { in: parsed.data.channelIds } },
  });

  if (channels.length === 0) {
    return NextResponse.json(
      { error: "Nenhum canal de destino válido encontrado." },
      { status: 400 }
    );
  }

  const finalMessage = parsed.data.formattedMessage ?? offer.formattedMessage;
  const results = [];
  let anySuccess = false;

  for (const ch of channels) {
    const res = await sendBroadcastToChannel(
      {
        ...ch,
        authToken: ch.authToken ? decryptSecret(ch.authToken) : null,
      },
      finalMessage
    );
    if (res.status === "SENT" || res.status === "MOCK_SENT") {
      anySuccess = true;
    }

    const log = await prisma.broadcastDispatchLog.create({
      data: {
        offerId: offer.id,
        channelConfigId: ch.id,
        provider: ch.provider,
        status: res.status,
        responseBody: res.responseBody,
        errorMessage: res.errorMessage ?? null,
      },
      include: { channelConfig: { select: { name: true, provider: true } } },
    });
    results.push(log);
  }

  const updatedOffer = await prisma.broadcastOffer.update({
    where: { id: offer.id },
    data: {
      formattedMessage: finalMessage,
      status: anySuccess ? "SENT" : "FAILED",
      approvedById: user.userId,
      sentAt: anySuccess ? new Date() : offer.sentAt,
    },
    include: {
      dispatches: {
        orderBy: { dispatchedAt: "desc" },
        include: { channelConfig: { select: { name: true, provider: true } } },
      },
    },
  });

  return NextResponse.json({ offer: updatedOffer, dispatches: results });
}
