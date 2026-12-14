import { getEnvConfig } from "@/lib/env";
import type {
  NotificationChannel,
  NotificationPayload,
  NotificationSendResult,
} from "@/lib/notifications/types";

export class WhatsAppChannel implements NotificationChannel {
  readonly type = "WHATSAPP" as const;

  isConfigured(): boolean {
    return Boolean(getEnvConfig().notifications.whatsappWebhookUrl);
  }

  validateRecipient(recipient: string): boolean {
    const digits = recipient.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }

  async send(payload: NotificationPayload): Promise<NotificationSendResult> {
    const { whatsappWebhookUrl, whatsappApiToken } = getEnvConfig().notifications;

    if (!whatsappWebhookUrl) {
      return {
        channel: "WHATSAPP",
        status: "MOCK_SENT",
        providerMessageId: `mock_wa_${Date.now()}`,
        sentAt: new Date(),
      };
    }

    try {
      const response = await fetch(whatsappWebhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(whatsappApiToken ? { apikey: whatsappApiToken, Authorization: `Bearer ${whatsappApiToken}` } : {}),
        },
        body: JSON.stringify({
          number: payload.recipient.replace(/\D/g, ""),
          text: `*${payload.subject}*\n\n${payload.message}\n\n🔗 ${payload.affiliateUrl}`,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        return {
          channel: "WHATSAPP",
          status: "FAILED",
          errorMessage: `WhatsApp Webhook (${response.status}): ${errText.slice(0, 200)}`,
          sentAt: new Date(),
        };
      }

      return {
        channel: "WHATSAPP",
        status: "SENT",
        providerMessageId: `wa_${Date.now()}`,
        sentAt: new Date(),
      };
    } catch (err) {
      return {
        channel: "WHATSAPP",
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message : "Erro ao enviar WhatsApp",
        sentAt: new Date(),
      };
    }
  }
}
