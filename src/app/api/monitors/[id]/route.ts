import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { updateMonitorSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.priceMonitor.findUnique({ where: { id } });

  if (!existing || (existing.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Monitoramento não encontrado." },
      { status: 404 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = updateMonitorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const nextTargetPriceCents =
    parsed.data.targetPriceReais !== undefined
      ? parsed.data.targetPriceReais === null
        ? null
        : Math.round(parsed.data.targetPriceReais * 100)
      : existing.targetPriceCents;

  const nextMinDropPercent =
    parsed.data.minDropPercent !== undefined
      ? parsed.data.minDropPercent
      : existing.minDropPercent;

  if (nextTargetPriceCents === null && nextMinDropPercent === null) {
    return NextResponse.json(
      {
        error:
          "Mantenha ao menos um preço-alvo ou uma queda percentual mínima configurada.",
      },
      { status: 400 }
    );
  }

  const nextFreq = parsed.data.digestFrequency ?? existing.digestFrequency;

  const updated = await prisma.priceMonitor.update({
    where: { id },
    data: {
      targetPriceCents: nextTargetPriceCents,
      minDropPercent: nextMinDropPercent,
      ...(parsed.data.notifyOnRestock !== undefined
        ? { notifyOnRestock: parsed.data.notifyOnRestock }
        : {}),
      ...(parsed.data.alertChannel ? { alertChannel: parsed.data.alertChannel } : {}),
      ...(parsed.data.digestFrequency ? { digestFrequency: parsed.data.digestFrequency } : {}),
      digestChannel:
        nextFreq === "NONE"
          ? null
          : parsed.data.digestChannel !== undefined
            ? parsed.data.digestChannel
            : existing.digestChannel,
      ...(parsed.data.cooldownHours !== undefined
        ? { cooldownHours: parsed.data.cooldownHours }
        : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    },
  });

  return NextResponse.json({ monitor: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.priceMonitor.findUnique({ where: { id } });

  if (!existing || (existing.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Monitoramento não encontrado." },
      { status: 404 }
    );
  }

  await prisma.priceMonitor.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
