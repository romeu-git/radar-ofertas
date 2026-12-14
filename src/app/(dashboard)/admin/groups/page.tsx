import { prisma } from "@/lib/db";
import { requirePageAdmin } from "@/lib/auth/guards";
import {
  GroupsClient,
  type BroadcastOfferDTO,
  type BroadcastChannelDTO,
} from "@/components/admin/groups-client";

export const dynamic = "force-dynamic";

export default async function AdminGroupsPage() {
  await requirePageAdmin();

  const [offers, channels] = await Promise.all([
    prisma.broadcastOffer.findMany({
      include: {
        dispatches: {
          orderBy: { dispatchedAt: "desc" },
          include: { channelConfig: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.broadcastChannelConfig.findMany({
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const serializedOffers: BroadcastOfferDTO[] = offers.map((o) => ({
    id: o.id,
    source: o.source,
    marketplace: o.marketplace,
    title: o.title,
    imageUrl: o.imageUrl,
    originalPriceCents: o.originalPriceCents,
    promoPriceCents: o.promoPriceCents,
    discountPercent: o.discountPercent,
    couponCode: o.couponCode,
    affiliateUrl: o.affiliateUrl,
    isHistoricalLow: o.isHistoricalLow,
    isFakePromoFlagged: o.isFakePromoFlagged,
    formattedMessage: o.formattedMessage,
    status: o.status,
    sentAt: o.sentAt ? o.sentAt.toISOString() : null,
    createdAt: o.createdAt.toISOString(),
    dispatches: o.dispatches.map((d) => ({
      id: d.id,
      provider: d.provider,
      status: d.status,
      dispatchedAt: d.dispatchedAt.toISOString(),
      channelName: d.channelConfig?.name ?? d.provider,
    })),
  }));

  const serializedChannels: BroadcastChannelDTO[] = channels.map((c) => ({
    id: c.id,
    name: c.name,
    provider: c.provider,
    webhookUrl: c.webhookUrl,
    targetId: c.targetId,
    isActive: c.isActive,
  }));

  return (
    <GroupsClient offers={serializedOffers} channels={serializedChannels} />
  );
}
