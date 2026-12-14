import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { clearSessionCookie, revokeAllUserSessions } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/security/audit";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const now = new Date();

  // Higiene automática: limpa tokens expirados deste usuário sem bloquear a leitura
  await Promise.all([
    prisma.passwordResetToken.deleteMany({
      where: { userId: user.userId, expiresAt: { lt: now } },
    }),
    prisma.session.deleteMany({
      where: {
        userId: user.userId,
        OR: [{ expiresAt: { lt: now } }, { revokedAt: { not: null } }],
      },
    }),
  ]).catch(() => {});

  const [sessions, auditLogs] = await Promise.all([
    prisma.session.findMany({
      where: {
        userId: user.userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.auditLog.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  return NextResponse.json({
    currentSessionId: user.sessionId,
    sessions,
    auditLogs,
  });
}

/**
 * Revoga uma sessão específica (?sessionId=...) ou TODAS as sessões ativas do usuário.
 */
export async function DELETE(request: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const targetSessionId = searchParams.get("sessionId")?.trim();

  if (targetSessionId) {
    // Valida posse estrita (anti-IDOR)
    const target = await prisma.session.findUnique({
      where: { id: targetSessionId },
      select: { id: true, userId: true },
    });

    if (!target || target.userId !== user.userId) {
      return NextResponse.json(
        { error: "Sessão não encontrada." },
        { status: 404 }
      );
    }

    await prisma.session.update({
      where: { id: target.id },
      data: { revokedAt: new Date() },
    });

    const isCurrent = target.id === user.sessionId;
    if (isCurrent) {
      await clearSessionCookie();
    }

    await recordAuditLog({
      userId: user.userId,
      action: "SESSION_REVOKED_SINGLE",
      resource: `session:${target.id}`,
      ipAddress: getClientIp(request),
      metadata: { isCurrent },
    });

    return NextResponse.json({ ok: true, revokedCurrent: isCurrent });
  }

  const count = await revokeAllUserSessions(user.userId);
  await clearSessionCookie();
  await recordAuditLog({
    userId: user.userId,
    action: "SESSION_REVOKED_ALL",
    resource: "auth/sessions",
    ipAddress: getClientIp(request),
    metadata: { revokedCount: count },
  });

  return NextResponse.json({ ok: true, revokedCount: count });
}
