import { getEnvConfig } from "@/lib/env";
import type {
  NotificationChannel,
  NotificationPayload,
  NotificationSendResult,
} from "@/lib/notifications/types";

export class EmailChannel implements NotificationChannel {
  readonly type = "EMAIL" as const;

  isConfigured(): boolean {
    return Boolean(getEnvConfig().notifications.resendApiKey);
  }

  validateRecipient(recipient: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.trim());
  }

  async send(payload: NotificationPayload): Promise<NotificationSendResult> {
    const { resendApiKey, emailFrom } = getEnvConfig().notifications;

    if (!resendApiKey) {
      return {
        channel: "EMAIL",
        status: "MOCK_SENT",
        providerMessageId: `mock_email_${Date.now()}`,
        sentAt: new Date(),
      };
    }

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [payload.recipient],
          subject: payload.subject,
          text: `${payload.message}\n\nAcessar oferta: ${payload.affiliateUrl}`,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        return {
          channel: "EMAIL",
          status: "FAILED",
          errorMessage: `Resend API (${response.status}): ${errText.slice(0, 200)}`,
          sentAt: new Date(),
        };
      }

      const json = (await response.json()) as { id?: string };
      return {
        channel: "EMAIL",
        status: "SENT",
        providerMessageId: json.id ?? String(Date.now()),
        sentAt: new Date(),
      };
    } catch (err) {
      return {
        channel: "EMAIL",
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message : "Erro ao enviar E-mail",
        sentAt: new Date(),
      };
    }
  }
}
