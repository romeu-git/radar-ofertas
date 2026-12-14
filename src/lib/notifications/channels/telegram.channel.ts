import { getEnvConfig } from "@/lib/env";
import type {
  NotificationChannel,
  NotificationPayload,
  NotificationSendResult,
} from "@/lib/notifications/types";

export class TelegramChannel implements NotificationChannel {
  readonly type = "TELEGRAM" as const;

  isConfigured(): boolean {
    return Boolean(getEnvConfig().notifications.telegramBotToken);
  }

  validateRecipient(recipient: string): boolean {
    return /^-?\d{5,20}$/.test(recipient.trim()) || recipient.trim().startsWith("@");
  }

  async send(payload: NotificationPayload): Promise<NotificationSendResult> {
    const token = getEnvConfig().notifications.telegramBotToken;

    if (!token) {
      return {
        channel: "TELEGRAM",
        status: "MOCK_SENT",
        providerMessageId: `mock_tg_${Date.now()}`,
        sentAt: new Date(),
      };
    }

    try {
      const response = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: payload.recipient,
            text: `${payload.subject}\n\n${payload.message}\n\n${payload.affiliateUrl}`,
            disable_web_page_preview: false,
          }),
        }
      );

      if (!response.ok) {
        const errText = await response.text();
        return {
          channel: "TELEGRAM",
          status: "FAILED",
          errorMessage: `Telegram API (${response.status}): ${errText.slice(0, 200)}`,
          sentAt: new Date(),
        };
      }

      const json = (await response.json()) as { result?: { message_id?: number } };
      return {
        channel: "TELEGRAM",
        status: "SENT",
        providerMessageId: String(json.result?.message_id ?? Date.now()),
        sentAt: new Date(),
      };
    } catch (err) {
      return {
        channel: "TELEGRAM",
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message : "Erro ao enviar Telegram",
        sentAt: new Date(),
      };
    }
  }
}
