import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth/guards";
import { validateSafeWebhookUrl } from "@/lib/broadcasts/webhook-sender";
import { recordAuditLog } from "@/lib/security/audit";
import { encryptSecret } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/rate-limit";
import { createBroadcastChannelSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const channels = await prisma.broadcastChannelConfig.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      provider: true,
      webhookUrl: true,
      targetId: true,
      isActive: true,
      authToken: true,
      createdAt: true,
    },
  });

  // Nunca retornar authToken em plaintext na API
  return NextResponse.json({
    channels: channels.map(({ authToken, ...rest }) => ({
      ...rest,
      hasAuthToken: Boolean(authToken && authToken.trim().length > 0),
    })),
  });
}

export async function POST(request: Request) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = createBroadcastChannelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados do canal inválidos." },
      { status: 400 }
    );
  }

  const safety = validateSafeWebhookUrl(parsed.data.webhookUrl);
  if (!safety.valid) {
    return NextResponse.json({ error: safety.reason }, { status: 400 });
  }

  const encryptedToken = parsed.data.authToken?.trim()
    ? encryptSecret(parsed.data.authToken.trim())
    : "";

  const channel = await prisma.broadcastChannelConfig.create({
    data: {
      name: parsed.data.name,
      provider: parsed.data.provider,
      webhookUrl: parsed.data.webhookUrl,
      targetId: parsed.data.targetId,
      authToken: encryptedToken,
      isActive: parsed.data.isActive,
    },
    select: {
      id: true,
      name: true,
      provider: true,
      webhookUrl: true,
      targetId: true,
      isActive: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    userId: user.userId,
    action: "WEBHOOK_CHANNEL_CREATED",
    resource: channel.id,
    ipAddress: getClientIp(request),
    metadata: { provider: channel.provider, name: channel.name },
  });

  return NextResponse.json(
    {
      channel: {
        ...channel,
        hasAuthToken: Boolean(parsed.data.authToken?.trim()),
      },
    },
    { status: 201 }
  );
}
