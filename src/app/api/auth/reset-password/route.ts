import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllUserSessions } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/security/audit";
import { sha256Hex } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/rate-limit";

const resetSchema = z.object({
  token: z.string().min(16, "Token inválido."),
  newPassword: z
    .string()
    .min(8, "A nova senha deve ter no mínimo 8 caracteres.")
    .regex(/[A-Za-z]/, "A senha deve conter ao menos uma letra.")
    .regex(/[0-9]/, "A senha deve conter ao menos um número."),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const tokenHash = sha256Hex(parsed.data.token.trim());
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (
    !record ||
    record.usedAt !== null ||
    record.expiresAt.getTime() <= Date.now()
  ) {
    return NextResponse.json(
      { error: "Token de recuperação inválido ou expirado." },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  // Revoga imediatamente todas as sessões anteriores por segurança
  const revoked = await revokeAllUserSessions(record.userId);

  await recordAuditLog({
    userId: record.userId,
    action: "PASSWORD_RESET_COMPLETED",
    resource: "auth/reset-password",
    ipAddress: getClientIp(request),
    metadata: { revokedSessions: revoked },
  });

  return NextResponse.json({
    ok: true,
    message: "Senha redefinida com sucesso. Todas as sessões anteriores foram encerradas.",
  });
}
