const DEV_AUTH_FALLBACK =
  "radar-ofertas-mvp-dev-secret-change-in-production-32chars";
const DEV_CRON_FALLBACK = "radar-cron-secret-dev-2026";
const DEV_ENCRYPTION_FALLBACK =
  "radar-ofertas-aes256-dev-encryption-key-change-in-prod";

export function getEnvConfig() {
  const isProduction = process.env.NODE_ENV === "production";
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  const isProdRuntime = isProduction && !isBuildPhase;

  const readAffiliateEnv = (key: string, devFallback: string): string => {
    const value = process.env[key]?.trim();
    if (value) return value;
    // Em produção, nunca permitir fallback silencioso para tags fictícias
    return isProduction ? "" : devFallback;
  };

  const authSecret =
    process.env.AUTH_SECRET ?? (isProdRuntime ? "" : DEV_AUTH_FALLBACK);
  const cronSecret =
    process.env.CRON_SECRET ?? (isProdRuntime ? "" : DEV_CRON_FALLBACK);
  const encryptionKey =
    process.env.ENCRYPTION_KEY ??
    (isProdRuntime ? "" : DEV_ENCRYPTION_FALLBACK);

  if (isProdRuntime && (!authSecret || authSecret.length < 24)) {
    throw new Error(
      "AUTH_SECRET obrigatório (mínimo 24 caracteres) em ambiente de produção."
    );
  }
  if (isProdRuntime && (!cronSecret || cronSecret.length < 16)) {
    throw new Error(
      "CRON_SECRET obrigatório (mínimo 16 caracteres) em ambiente de produção."
    );
  }
  if (isProdRuntime && (!encryptionKey || encryptionKey.length < 24)) {
    throw new Error(
      "ENCRYPTION_KEY obrigatório (mínimo 24 caracteres) em ambiente de produção."
    );
  }

  return {
    databaseUrl: process.env.DATABASE_URL ?? "file:./dev.db",
    authSecret,
    cronSecret,
    encryptionKey,
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    useMockScrapers:
      (process.env.USE_MOCK_SCRAPERS ?? "true").toLowerCase() !== "false",
    defaultAlertCooldownHours: Number.parseInt(
      process.env.DEFAULT_ALERT_COOLDOWN_HOURS ?? "24",
      10
    ),
    billing: {
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
      mercadoPagoWebhookSecret: process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "",
    },
    marketplaces: {
      mercadoLivreAccessToken: process.env.MERCADOLIVRE_ACCESS_TOKEN ?? "",
      mercadoLivreClientId: process.env.MERCADOLIVRE_CLIENT_ID ?? "",
      mercadoLivreClientSecret: process.env.MERCADOLIVRE_CLIENT_SECRET ?? "",
    },
    affiliates: {
      amazonTag: readAffiliateEnv("AMAZON_AFFILIATE_TAG", "radarofertas-20"),
      mercadoLivreMattTool: readAffiliateEnv(
        "MERCADOLIVRE_AFFILIATE_MATT_TOOL",
        "98765432"
      ),
      mercadoLivreMattWord: readAffiliateEnv(
        "MERCADOLIVRE_AFFILIATE_MATT_WORD",
        "radarofertas"
      ),
      shopeeAffiliateId: readAffiliateEnv(
        "SHOPEE_AFFILIATE_ID",
        "radar_ofertas_br"
      ),
      shopeeSubId: readAffiliateEnv("SHOPEE_SUB_ID", "dashboard"),
    },
    notifications: {
      telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? "",
      resendApiKey: process.env.RESEND_API_KEY ?? "",
      emailFrom: process.env.EMAIL_FROM ?? "alertas@radarofertas.com.br",
      whatsappWebhookUrl: process.env.WHATSAPP_WEBHOOK_URL ?? "",
      whatsappApiToken: process.env.WHATSAPP_API_TOKEN ?? "",
    },
  };
}
