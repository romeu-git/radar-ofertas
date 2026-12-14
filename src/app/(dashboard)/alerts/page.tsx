import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/auth/guards";
import { AlertsClient, type AlertLogItem } from "@/components/alerts/alerts-client";

export const dynamic = "force-dynamic";

export default async function AlertsPage() {
  const user = await requirePageUser();

  const logs = await prisma.notificationLog.findMany({
    where: user.role === "ADMIN" ? undefined : { userId: user.id },
    include: {
      monitor: {
        include: {
          product: { select: { id: true, title: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const serialized: AlertLogItem[] = logs.map((l) => ({
    id: l.id,
    channel: l.channel,
    eventType: l.eventType,
    triggerReason: l.triggerReason,
    status: l.status,
    recipient: l.recipient,
    subject: l.subject,
    message: l.message,
    affiliateUrl: l.affiliateUrl,
    priceCents: l.priceCents,
    errorMessage: l.errorMessage,
    createdAt: l.createdAt.toISOString(),
    productId: l.monitor?.product?.id ?? null,
    productTitle: l.monitor?.product?.title ?? null,
  }));

  return <AlertsClient logs={serialized} />;
}
