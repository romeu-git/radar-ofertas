import { prisma } from "@/lib/db";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import { evaluateNotificationCooldown } from "@/lib/notifications/cooldown";
import { EmailChannel } from "@/lib/notifications/channels/email.channel";
import { TelegramChannel } from "@/lib/notifications/channels/telegram.channel";
import { WhatsAppChannel } from "@/lib/notifications/channels/whatsapp.channel";
import type {
  NotificationChannel,
  NotificationChannelType,
  NotificationPayload,
} from "@/lib/notifications/types";
import { formatBRL, formatPercent } from "@/lib/utils";

const CHANNELS: Record<NotificationChannelType, NotificationChannel> = {
  TELEGRAM: new TelegramChannel(),
  EMAIL: new EmailChannel(),
  WHATSAPP: new WhatsAppChannel(),
};

export function getNotificationChannel(
  type: NotificationChannelType
): NotificationChannel {
  return CHANNELS[type];
}

export interface TriggerEvaluation {
  shouldAlert: boolean;
  triggerReason: "TARGET_PRICE" | "PERCENT_DROP" | "BOTH" | null;
  dropPercent: number;
}

export function evaluateMonitorTrigger(params: {
  currentPriceCents: number;
  initialPriceCents: number;
  targetPriceCents: number | null;
  minDropPercent: number | null;
  inStock: boolean;
}): TriggerEvaluation {
  if (!params.inStock) {
    return { shouldAlert: false, triggerReason: null, dropPercent: 0 };
  }

  const dropPercent =
    params.initialPriceCents > 0
      ? Number(
          (
            ((params.initialPriceCents - params.currentPriceCents) /
              params.initialPriceCents) *
            100
          ).toFixed(1)
        )
      : 0;

  const hitTarget =
    params.targetPriceCents !== null &&
    params.currentPriceCents <= params.targetPriceCents;

  const hitDrop =
    params.minDropPercent !== null && dropPercent >= params.minDropPercent;

  if (hitTarget && hitDrop) {
    return { shouldAlert: true, triggerReason: "BOTH", dropPercent };
  }
  if (hitTarget) {
    return { shouldAlert: true, triggerReason: "TARGET_PRICE", dropPercent };
  }
  if (hitDrop) {
    return { shouldAlert: true, triggerReason: "PERCENT_DROP", dropPercent };
  }
  return { shouldAlert: false, triggerReason: null, dropPercent };
}

export async function dispatchMonitorAlert(params: {
  monitorId: string;
  isHistoricalLow: boolean;
  bypassCooldown?: boolean;
}): Promise<{ outcome: "SENT" | "MOCK_SENT" | "SKIPPED_COOLDOWN" | "FAILED" | "NOT_TRIGGERED" }> {
  const monitor = await prisma.priceMonitor.findUnique({
    where: { id: params.monitorId },
    include: {
      user: true,
      product: true,
    },
  });

  if (!monitor || !monitor.isActive) {
    return { outcome: "NOT_TRIGGERED" };
  }

  const evaluation = evaluateMonitorTrigger({
    currentPriceCents: monitor.product.currentPriceCents,
    initialPriceCents: monitor.initialPriceCents,
    targetPriceCents: monitor.targetPriceCents,
    minDropPercent: monitor.minDropPercent,
    inStock: monitor.product.inStock,
  });

  if (!evaluation.shouldAlert || !evaluation.triggerReason) {
    return { outcome: "NOT_TRIGGERED" };
  }

  const channelType = monitor.alertChannel as NotificationChannelType;
  const channel = getNotificationChannel(channelType);

  const recipient =
    channelType === "EMAIL"
      ? monitor.user.email
      : channelType === "TELEGRAM"
        ? monitor.user.telegramChatId || "@usuario_demo_telegram"
        : monitor.user.whatsappPhone || "+5511999990000";

  // Reescrita obrigatória de link de afiliado antes de qualquer disparo
  const { affiliateUrl } = rewriteToAffiliateUrl(monitor.product.canonicalUrl);

  const cooldown = evaluateNotificationCooldown({
    lastAlertedAt: monitor.lastAlertedAt,
    lastAlertedPriceCents: monitor.lastAlertedPriceCents,
    currentPriceCents: monitor.product.currentPriceCents,
    cooldownHours: monitor.cooldownHours,
    bypassCooldown: params.bypassCooldown,
  });

  const subject = `${params.isHistoricalLow ? "🔥 Menor preço histórico: " : "📉 Alerta de preço: "}${monitor.product.title}`;

  if (!cooldown.allowed) {
    await prisma.notificationLog.create({
      data: {
        userId: monitor.userId,
        monitorId: monitor.id,
        channel: channelType,
        eventType: "PRICE_ALERT",
        triggerReason: evaluation.triggerReason,
        status: "SKIPPED_COOLDOWN",
        recipient,
        subject,
        message: cooldown.reason ?? "Alerta suprimido por cooldown anti-spam.",
        affiliateUrl,
        priceCents: monitor.product.currentPriceCents,
      },
    });
    return { outcome: "SKIPPED_COOLDOWN" };
  }

  const reasons: string[] = [];
  if (
    evaluation.triggerReason === "TARGET_PRICE" ||
    evaluation.triggerReason === "BOTH"
  ) {
    reasons.push(`abaixo do preço-alvo de ${formatBRL(monitor.targetPriceCents)}`);
  }
  if (
    evaluation.triggerReason === "PERCENT_DROP" ||
    evaluation.triggerReason === "BOTH"
  ) {
    reasons.push(`queda de ${formatPercent(evaluation.dropPercent)} frente ao preço inicial`);
  }

  const message = `O produto "${monitor.product.title}" caiu para ${formatBRL(
    monitor.product.currentPriceCents
  )} (${reasons.join(" e ")}).${
    params.isHistoricalLow ? " Este é o menor preço histórico registrado!" : ""
  }`;

  const payload: NotificationPayload = {
    userId: monitor.userId,
    monitorId: monitor.id,
    eventType: "PRICE_ALERT",
    triggerReason: evaluation.triggerReason,
    recipient,
    subject,
    message,
    affiliateUrl,
    productTitle: monitor.product.title,
    currentPriceCents: monitor.product.currentPriceCents,
    previousPriceCents: monitor.initialPriceCents,
    dropPercent: evaluation.dropPercent,
    isHistoricalLow: params.isHistoricalLow,
  };

  const result = await channel.send(payload);

  await prisma.notificationLog.create({
    data: {
      userId: monitor.userId,
      monitorId: monitor.id,
      channel: channelType,
      eventType: "PRICE_ALERT",
      triggerReason: evaluation.triggerReason,
      status: result.status,
      recipient,
      subject,
      message,
      affiliateUrl,
      priceCents: monitor.product.currentPriceCents,
      errorMessage: result.errorMessage ?? null,
    },
  });

  if (result.status === "SENT" || result.status === "MOCK_SENT") {
    await prisma.priceMonitor.update({
      where: { id: monitor.id },
      data: {
        lastAlertedAt: new Date(),
        lastAlertedPriceCents: monitor.product.currentPriceCents,
      },
    });
  }

  return { outcome: result.status };
}

/**
 * Dispara alerta imediato quando um produto monitorado transiciona de OUT_OF_STOCK -> IN_STOCK.
 */
export async function dispatchRestockAlert(params: {
  monitorId: string;
}): Promise<{ outcome: "SENT" | "MOCK_SENT" | "FAILED" | "NOT_TRIGGERED" }> {
  const monitor = await prisma.priceMonitor.findUnique({
    where: { id: params.monitorId },
    include: { user: true, product: true },
  });

  if (
    !monitor ||
    !monitor.isActive ||
    !monitor.notifyOnRestock ||
    !monitor.product.inStock
  ) {
    return { outcome: "NOT_TRIGGERED" };
  }

  const channelType = monitor.alertChannel as NotificationChannelType;
  const channel = getNotificationChannel(channelType);

  const recipient =
    channelType === "EMAIL"
      ? monitor.user.email
      : channelType === "TELEGRAM"
        ? monitor.user.telegramChatId || "@usuario_demo_telegram"
        : monitor.user.whatsappPhone || "+5511999990000";

  const { affiliateUrl } = rewriteToAffiliateUrl(monitor.product.canonicalUrl);
  const subject = `📦 Voltou ao estoque: ${monitor.product.title}`;
  const message = `Boa notícia! O produto "${monitor.product.title}" voltou a ficar disponível por ${formatBRL(
    monitor.product.currentPriceCents
  )}. Garanta antes que esgote novamente.`;

  const result = await channel.send({
    userId: monitor.userId,
    monitorId: monitor.id,
    eventType: "RESTOCK_ALERT",
    triggerReason: "RESTOCK",
    recipient,
    subject,
    message,
    affiliateUrl,
    productTitle: monitor.product.title,
    currentPriceCents: monitor.product.currentPriceCents,
  });

  await prisma.notificationLog.create({
    data: {
      userId: monitor.userId,
      monitorId: monitor.id,
      channel: channelType,
      eventType: "RESTOCK_ALERT",
      triggerReason: "RESTOCK",
      status: result.status,
      recipient,
      subject,
      message,
      affiliateUrl,
      priceCents: monitor.product.currentPriceCents,
      errorMessage: result.errorMessage ?? null,
    },
  });

  return { outcome: result.status };
}
