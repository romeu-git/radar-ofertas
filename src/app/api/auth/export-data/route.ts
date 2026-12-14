import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { recordAuditLog } from "@/lib/security/audit";
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";

/**
 * Portabilidade e acesso aos dados pessoais (LGPD — Lei 13.709/2018, Art. 18).
 * Jamais inclui hashes de senha ou tokens secretos de sessão.
 */
export async function GET(request: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const ip = getClientIp(request);
  const rate = await checkRateLimitDistributed(
    `lgpd-export:${user.userId}:${ip}`,
    5,
    15 * 60 * 1000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Limite de exportações atingido. Tente novamente em ${rate.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const [profile, monitors, wishlists, sessions, notifications, auditLogs] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: user.userId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          plan: true,
          telegramChatId: true,
          whatsappPhone: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.priceMonitor.findMany({
        where: { userId: user.userId },
        include: {
          product: {
            select: {
              marketplace: true,
              externalId: true,
              title: true,
              canonicalUrl: true,
              currentPriceCents: true,
            },
          },
        },
      }),
      prisma.wishlist.findMany({
        where: { userId: user.userId },
        include: {
          items: {
            include: {
              product: { select: { title: true, marketplace: true } },
            },
          },
        },
      }),
      prisma.session.findMany({
        where: { userId: user.userId, revokedAt: null },
        select: {
          id: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
          expiresAt: true,
        },
      }),
      prisma.notificationLog.findMany({
        where: { userId: user.userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.auditLog.findMany({
        where: { userId: user.userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

  await recordAuditLog({
    userId: user.userId,
    action: "LGPD_DATA_EXPORTED",
    resource: "auth/export-data",
    ipAddress: ip,
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    compliance: "LGPD (Lei 13.709/2018 - Art. 18)",
    profile,
    monitors,
    wishlists,
    activeSessions: sessions,
    recentNotifications: notifications,
    securityAuditLogs: auditLogs,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="radar-ofertas-dados-lgpd.json"',
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
