export type NotificationChannelType = "TELEGRAM" | "EMAIL" | "WHATSAPP";
export type DigestFrequency = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY";
export type DigestChannelType = "EMAIL" | "TELEGRAM";

export interface NotificationPayload {
  userId: string;
  monitorId?: string;
  eventType: "PRICE_ALERT" | "RESTOCK_ALERT" | "DIGEST";
  triggerReason:
    | "TARGET_PRICE"
    | "PERCENT_DROP"
    | "BOTH"
    | "RESTOCK"
    | "SCHEDULED_DIGEST";
  recipient: string;
  subject: string;
  message: string;
  affiliateUrl: string;
  productTitle: string;
  currentPriceCents: number;
  previousPriceCents?: number;
  dropPercent?: number;
  isHistoricalLow?: boolean;
}

export interface NotificationSendResult {
  channel: NotificationChannelType;
  status: "SENT" | "MOCK_SENT" | "FAILED";
  providerMessageId?: string;
  errorMessage?: string;
  sentAt: Date;
}

export interface CooldownDecision {
  allowed: boolean;
  reason?: string;
  nextAllowedAt?: Date;
}

export interface NotificationChannel {
  readonly type: NotificationChannelType;

  isConfigured(): boolean;
  validateRecipient(recipient: string): boolean;
  send(payload: NotificationPayload): Promise<NotificationSendResult>;
}
