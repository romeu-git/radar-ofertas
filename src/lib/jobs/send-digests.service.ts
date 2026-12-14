import { prisma } from "@/lib/db";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import { getNotificationChannel } from "@/lib/notifications/dispatcher";
import type { DigestChannelType } from "@/lib/notifications/types";
import { formatBRL, formatPercent, getMarketplaceMeta } from "@/lib/utils";

export type SupportedDigestFrequency = "DAILY" | "WEEKLY" | "MONTHLY";

export interface SendDigestsOptions {
  frequency?: SupportedDigestFrequency;
  force?: boolean;
  now?: Date;
}

export interface DigestDispatchItem {
  userId: string;
  userEmail: string;
  frequency: SupportedDigestFrequency;
  channel: DigestChannelType;
  recipient: string;
  monitorsIncluded: number;
  status: "SENT" | "MOCK_SENT" | "FAILED";
}

export interface SendDigestsSummary {
  evaluatedMonitors: number;
  dueMonitors: number;
  digestsSent: number;
  digestsFailed: number;
  blockedWhatsAppCount: number;
  durationMs: number;
  details: DigestDispatchItem[];
}

const FREQUENCY_INTERVAL_MS: Record<SupportedDigestFrequency, number> = {
  DAILY: 24 * 60 * 60 * 1000,
  WEEKLY: 7 * 24 * 60 * 60 * 1000,
  MONTHLY: 30 * 24 * 60 * 60 * 1000,
};

const FREQUENCY_LABEL_PT: Record<SupportedDigestFrequency, string> = {
  DAILY: "Diário",
  WEEKLY: "Semanal",
  MONTHLY: "Mensal",
};

export function isDigestDue(
  frequency: SupportedDigestFrequency,
  lastDigestSentAt: Date | null,
  now: Date = new Date(),
  force = false
): boolean {
  if (force || !lastDigestSentAt) return true;
  const elapsedMs = now.getTime() - lastDigestSentAt.getTime();
  return elapsedMs >= FREQUENCY_INTERVAL_MS[frequency];
}

/**
 * Worker de Resumos Periódicos (Diário, Semanal e Mensal).
 * Restrito estritamente a EMAIL e TELEGRAM para controle de custos (WhatsApp é bloqueado).
 */
export async function runPeriodicDigestsJob(
  options: SendDigestsOptions = {}
): Promise<SendDigestsSummary> {
  const startedAt = Date.now();
  const now = options.now ?? new Date();

  const monitors = await prisma.priceMonitor.findMany({
    where: {
      isActive: true,
      digestFrequency: options.frequency
        ? options.frequency
        : { in: ["DAILY", "WEEKLY", "MONTHLY"] },
    },
    include: {
      user: true,
      product: true,
    },
    orderBy: { createdAt: "asc" },
  });

  let blockedWhatsAppCount = 0;
  const dueGroups = new Map<string, typeof monitors>();

  for (const m of monitors) {
    const freq = m.digestFrequency as SupportedDigestFrequency;
    if (!FREQUENCY_INTERVAL_MS[freq]) continue;

    // Guarda explícita de domínio: WhatsApp jamais é permitido em resumos periódicos
    if (m.digestChannel !== "EMAIL" && m.digestChannel !== "TELEGRAM") {
      if (m.digestChannel === "WHATSAPP") {
        blockedWhatsAppCount += 1;
      }
      continue;
    }

    if (!isDigestDue(freq, m.lastDigestSentAt, now, options.force)) {
      continue;
    }

    const groupKey = `${m.userId}::${freq}::${m.digestChannel}`;
    const list = dueGroups.get(groupKey) ?? [];
    list.push(m);
    dueGroups.set(groupKey, list);
  }

  let digestsSent = 0;
  let digestsFailed = 0;
  let dueMonitors = 0;
  const details: DigestDispatchItem[] = [];

  for (const group of dueGroups.values()) {
    const first = group[0];
    const frequency = first.digestFrequency as SupportedDigestFrequency;
    const channelType = first.digestChannel as DigestChannelType;
    dueMonitors += group.length;

    const recipient =
      channelType === "EMAIL"
        ? first.user.email
        : first.user.telegramChatId || "@usuario_demo_telegram";

    const lines = [
      `Resumo ${FREQUENCY_LABEL_PT[frequency]} — Radar de Ofertas (${group.length} produto(s)):`,
      "",
    ];

    let primaryAffiliateUrl = "";

    for (const item of group) {
      const mkt = getMarketplaceMeta(item.product.marketplace).shortLabel;
      const { affiliateUrl } = rewriteToAffiliateUrl(item.product.canonicalUrl);
      if (!primaryAffiliateUrl) primaryAffiliateUrl = affiliateUrl;

      const flags: string[] = [];
      if (item.product.isAtAllTimeLow && !item.product.isFakePromo) {
        flags.push("MENOR HISTÓRICO");
      }
      if (item.product.isFakePromo) {
        flags.push("ALERTA: FALSA PROMOÇÃO");
      }
      if (
        item.targetPriceCents &&
        item.product.currentPriceCents <= item.targetPriceCents
      ) {
        flags.push("META ATINGIDA");
      }

      const flagStr = flags.length > 0 ? ` [${flags.join(" | ")}]` : "";
      const deltaStr =
        item.product.change30dPercent !== null
          ? ` (30d: ${formatPercent(item.product.change30dPercent, true)})`
          : "";

      lines.push(
        `• [${mkt}] ${item.product.title} — ${formatBRL(item.product.currentPriceCents)}${deltaStr}${flagStr}\n  ${affiliateUrl}`
      );
    }

    const subject = `Resumo ${FREQUENCY_LABEL_PT[frequency]}: ${group.length} produto(s) monitorado(s)`;
    const message = lines.join("\n");
    const channel = getNotificationChannel(channelType);

    const result = await channel.send({
      userId: first.userId,
      monitorId: first.id,
      eventType: "DIGEST",
      triggerReason: "SCHEDULED_DIGEST",
      recipient,
      subject,
      message,
      affiliateUrl: primaryAffiliateUrl,
      productTitle: `${group.length} produto(s) no resumo ${FREQUENCY_LABEL_PT[frequency]}`,
      currentPriceCents: first.product.currentPriceCents,
    });

    await prisma.notificationLog.create({
      data: {
        userId: first.userId,
        monitorId: first.id,
        channel: channelType,
        eventType: "DIGEST",
        triggerReason: "SCHEDULED_DIGEST",
        status: result.status,
        recipient,
        subject,
        message,
        affiliateUrl: primaryAffiliateUrl,
        priceCents: first.product.currentPriceCents,
        errorMessage: result.errorMessage ?? null,
      },
    });

    if (result.status === "SENT" || result.status === "MOCK_SENT") {
      digestsSent += 1;
      await prisma.priceMonitor.updateMany({
        where: { id: { in: group.map((g) => g.id) } },
        data: { lastDigestSentAt: now },
      });
    } else {
      digestsFailed += 1;
    }

    details.push({
      userId: first.userId,
      userEmail: first.user.email,
      frequency,
      channel: channelType,
      recipient,
      monitorsIncluded: group.length,
      status: result.status,
    });
  }

  return {
    evaluatedMonitors: monitors.length,
    dueMonitors,
    digestsSent,
    digestsFailed,
    blockedWhatsAppCount,
    durationMs: Date.now() - startedAt,
    details,
  };
}
