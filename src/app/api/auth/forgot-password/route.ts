import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import { recordAuditLog } from "@/lib/security/audit";
import { generateSecureToken, sha256Hex } from "@/lib/security/crypto";
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";

const forgotSchema = z.object({
  email: z.string().email("Informe um e-mail válido"),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = await checkRateLimitDistributed(
    `forgot:ip:${ip}`,
    5,
    15 * 60 * 1000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas solicitações de recuperação. Aguarde alguns minutos." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "E-mail inválido." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email } });

  // Resposta uniforme para não vazar se o e-mail existe em produção
  let devResetToken: string | undefined;

  if (user) {
    const rawToken = generateSecureToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 min

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    await recordAuditLog({
      userId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      resource: "auth/forgot-password",
      ipAddress: ip,
    });

    if (getEnvConfig().useMockScrapers || !getEnvConfig().notifications.resendApiKey) {
      devResetToken = rawToken;
    }
  }

  return NextResponse.json({
    ok: true,
    message:
      "Se o e-mail estiver cadastrado, enviamos instruções válidas por 15 minutos.",
    ...(devResetToken ? { devResetToken } : {}),
  });
}
