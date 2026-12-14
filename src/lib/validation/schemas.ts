import { z } from "zod";

export const MarketplaceEnum = z.enum(["MERCADO_LIVRE", "AMAZON", "SHOPEE"]);
export const AlertChannelEnum = z.enum(["TELEGRAM", "EMAIL", "WHATSAPP"]);
export const DigestFrequencyEnum = z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY"]);
export const DigestChannelEnum = z.enum(["EMAIL", "TELEGRAM"]);
export const SimulationModeEnum = z.enum([
  "NONE",
  "REALISTIC_JITTER",
  "FORCE_DROP",
  "FAKE_PROMO",
  "SIMULATE_OUT_OF_STOCK",
  "SIMULATE_RESTOCK",
]);
export const BroadcastProviderEnum = z.enum([
  "TELEGRAM_BOT",
  "EVOLUTION_API",
  "WHATSAPP_CLOUD",
]);

export const loginSchema = z.object({
  email: z.string().email("Informe um e-mail válido"),
  password: z.string().min(4, "A senha deve ter ao menos 4 caracteres"),
});

export const registerSchema = z.object({
  name: z.string().min(2, "Informe seu nome completo").max(80),
  email: z.string().email("Informe um e-mail válido"),
  password: z
    .string()
    .min(8, "A senha deve ter ao menos 8 caracteres")
    .regex(/[A-Za-z]/, "A senha deve incluir pelo menos uma letra")
    .regex(/[0-9]/, "A senha deve incluir pelo menos um número"),
});

export const previewUrlSchema = z.object({
  url: z
    .string()
    .trim()
    .url("Cole uma URL válida começando com http:// ou https://"),
});

export const createMonitorSchema = z
  .object({
    url: z.string().trim().url("Informe uma URL válida do produto"),
    overrideTitle: z.string().trim().min(3).max(180).optional(),
    overridePriceReais: z
      .number()
      .positive("Preço atual real deve ser maior que zero")
      .nullable()
      .optional(),
    targetPriceReais: z.number().positive("Preço-alvo deve ser maior que zero").nullable().optional(),
    minDropPercent: z
      .number()
      .min(1, "Queda mínima deve ser ao menos 1%")
      .max(95, "Queda mínima máxima é 95%")
      .nullable()
      .optional(),
    notifyOnRestock: z.boolean().default(true),
    alertChannel: AlertChannelEnum.default("EMAIL"),
    digestFrequency: DigestFrequencyEnum.default("NONE"),
    digestChannel: DigestChannelEnum.nullable().optional(),
    cooldownHours: z.number().int().min(1).max(168).default(24),
  })
  .superRefine((data, ctx) => {
    if (
      (data.targetPriceReais === null || data.targetPriceReais === undefined) &&
      (data.minDropPercent === null || data.minDropPercent === undefined)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Configure pelo menos um preço-alvo ou uma queda percentual mínima.",
        path: ["targetPriceReais"],
      });
    }

    if (data.digestFrequency !== "NONE" && !data.digestChannel) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Selecione E-mail ou Telegram para o resumo periódico (WhatsApp não é permitido para resumos por controle de custos).",
        path: ["digestChannel"],
      });
    }
  });

export const updateMonitorSchema = z
  .object({
    targetPriceReais: z.number().positive().nullable().optional(),
    minDropPercent: z.number().min(1).max(95).nullable().optional(),
    notifyOnRestock: z.boolean().optional(),
    alertChannel: AlertChannelEnum.optional(),
    digestFrequency: DigestFrequencyEnum.optional(),
    digestChannel: DigestChannelEnum.nullable().optional(),
    cooldownHours: z.number().int().min(1).max(168).optional(),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.digestFrequency &&
      data.digestFrequency !== "NONE" &&
      !data.digestChannel
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Resumos periódicos exigem canal E-mail ou Telegram.",
        path: ["digestChannel"],
      });
    }
  });

export const updateUserSettingsSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  telegramChatId: z.string().max(64).nullable().optional(),
  whatsappPhone: z.string().max(32).nullable().optional(),
});

export const checkPricesRequestSchema = z.object({
  productId: z.string().optional(),
  simulationMode: SimulationModeEnum.default("REALISTIC_JITTER"),
  triggerSource: z.enum(["CRON", "MANUAL_ADMIN", "SIMULATION"]).default("MANUAL_ADMIN"),
  bypassCooldown: z.boolean().default(false),
});

export const createManualBroadcastSchema = z
  .object({
    url: z.string().trim().url("Informe uma URL válida do produto"),
    title: z.string().trim().min(3, "Informe o título da oferta").max(180).optional(),
    originalPriceReais: z.number().positive("Preço 'de' deve ser positivo"),
    promoPriceReais: z.number().positive("Preço 'por' deve ser positivo"),
    couponCode: z.string().trim().max(40).nullable().optional(),
  })
  .refine((data) => data.promoPriceReais < data.originalPriceReais, {
    message: "O preço promocional ('Por') deve ser menor que o preço original ('De').",
    path: ["promoPriceReais"],
  });

export const updateBroadcastSchema = z.object({
  couponCode: z.string().trim().max(40).nullable().optional(),
  formattedMessage: z.string().min(10).max(2000).optional(),
  status: z.enum(["PENDING", "APPROVED", "DISCARDED"]).optional(),
});

export const dispatchBroadcastSchema = z.object({
  channelIds: z.array(z.string()).min(1, "Selecione ao menos um grupo/canal de destino"),
  formattedMessage: z.string().min(10).max(2000).optional(),
});

export const createBroadcastChannelSchema = z.object({
  name: z.string().trim().min(2).max(100),
  provider: BroadcastProviderEnum,
  webhookUrl: z.string().trim().url("Informe uma URL de webhook válida"),
  targetId: z.string().trim().min(2, "Informe o Chat ID ou Group JID"),
  authToken: z.string().trim().max(300).optional(),
  isActive: z.boolean().default(true),
});
