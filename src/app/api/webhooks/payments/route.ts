import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import { recordAuditLog } from "@/lib/security/audit";
import { verifyHmacSha256Hex } from "@/lib/security/crypto";

const paymentWebhookPayloadSchema = z.object({
  id: z.string().min(3),
  type: z.enum([
    "subscription.activated",
    "subscription.canceled",
    "payment.succeeded",
  ]),
  data: z.object({
    userEmail: z.string().email(),
    plan: z.enum(["FREE", "PRO", "AGENCY"]),
    customerId: z.string().optional(),
  }),
});

/**
 * Endpoint de webhook de pagamento preparado para Stripe / Mercado Pago / Asaas:
 * - Verifica assinatura criptográfica HMAC-SHA256 com comparação constant-time.
 * - Garante idempotência via tabela WebhookEvent (unique externalEventId).
 * - Atualiza plano do usuário e grava trilha imutável em AuditLog.
 */
export async function POST(request: Request) {
  const providerHeader = (
    request.headers.get("x-payment-provider") ?? "STRIPE"
  ).toUpperCase();
  const signature =
    request.headers.get("x-webhook-signature") ??
    request.headers.get("stripe-signature") ??
    "";

  const { stripeWebhookSecret, mercadoPagoWebhookSecret } =
    getEnvConfig().billing;
  const secret =
    providerHeader === "MERCADO_PAGO"
      ? mercadoPagoWebhookSecret
      : stripeWebhookSecret;

  if (!secret) {
    return NextResponse.json(
      { error: "Webhook secret não configurado no servidor." },
      { status: 503 }
    );
  }

  const contentLen = Number.parseInt(
    request.headers.get("content-length") ?? "0",
    10
  );
  if (Number.isFinite(contentLen) && contentLen > 65_536) {
    return NextResponse.json(
      { error: "Payload de webhook excede o limite máximo (64 KB)." },
      { status: 413 }
    );
  }

  const rawBody = await request.text();
  if (rawBody.length > 65_536) {
    return NextResponse.json(
      { error: "Payload de webhook excede o limite máximo (64 KB)." },
      { status: 413 }
    );
  }

  if (!verifyHmacSha256Hex(rawBody, signature, secret)) {
    return NextResponse.json(
      { error: "Assinatura criptográfica do webhook inválida." },
      { status: 401 }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const parsed = paymentWebhookPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Evento inválido." },
      { status: 400 }
    );
  }

  const { id: externalEventId, type: eventType, data } = parsed.data;

  // Idempotência: evita reprocessamento em retries do gateway
  const existing = await prisma.webhookEvent.findUnique({
    where: { externalEventId },
  });
  if (existing) {
    return NextResponse.json({ ok: true, idempotentDuplicate: true });
  }

  const user = await prisma.user.findUnique({
    where: { email: data.userEmail.toLowerCase().trim() },
  });

  if (!user) {
    return NextResponse.json(
      { error: "Usuário do evento de pagamento não encontrado." },
      { status: 404 }
    );
  }

  const targetPlan =
    eventType === "subscription.canceled" ? "FREE" : data.plan;

  await prisma.$transaction([
    prisma.webhookEvent.create({
      data: {
        provider: providerHeader,
        externalEventId,
        eventType,
        payload: rawBody.slice(0, 4000),
      },
    }),
    prisma.user.update({
      where: { id: user.id },
      data: {
        plan: targetPlan,
        ...(data.customerId ? { stripeCustomerId: data.customerId } : {}),
      },
    }),
  ]);

  await recordAuditLog({
    userId: user.id,
    action: "PLAN_UPDATED",
    resource: `webhooks/${providerHeader}`,
    metadata: {
      externalEventId,
      eventType,
      previousPlan: user.plan,
      newPlan: targetPlan,
    },
  });

  return NextResponse.json({
    ok: true,
    userId: user.id,
    plan: targetPlan,
  });
}
