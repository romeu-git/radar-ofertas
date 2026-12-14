import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/auth/guards";
import { getSession } from "@/lib/auth/session";
import { SecurityClient } from "@/components/security/security-client";
import type { PlanTier } from "@/lib/billing/entitlements";

export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const [user, session] = await Promise.all([requirePageUser(), getSession()]);

  const [sessions, auditLogs] = await Promise.all([
    prisma.session.findMany({
      where: {
        userId: user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.auditLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const plan: PlanTier =
    user.plan === "PRO" || user.plan === "AGENCY" ? user.plan : "FREE";

  return (
    <SecurityClient
      currentPlan={plan}
      isAdmin={user.role === "ADMIN"}
      currentSessionId={session?.sessionId ?? ""}
      sessions={sessions.map((s) => ({
        id: s.id,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        createdAt: s.createdAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
      }))}
      auditLogs={auditLogs.map((l) => ({
        id: l.id,
        action: l.action,
        resource: l.resource,
        ipAddress: l.ipAddress,
        createdAt: l.createdAt.toISOString(),
      }))}
    />
  );
}
