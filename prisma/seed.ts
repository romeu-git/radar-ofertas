import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { analyzePriceHistory } from "../src/lib/intelligence/price-analytics";

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return d;
}

interface SeedProductSpec {
  marketplace: "MERCADO_LIVRE" | "AMAZON" | "SHOPEE";
  externalId: string;
  canonicalUrl: string;
  title: string;
  imageUrl: string;
  sellerName: string;
  targetPriceCents: number;
  minDropPercent: number;
  alertChannel: "TELEGRAM" | "EMAIL" | "WHATSAPP";
  digestFrequency: "NONE" | "DAILY" | "WEEKLY" | "MONTHLY";
  digestChannel: "EMAIL" | "TELEGRAM" | null;
  buildHistory: () => Array<{
    daysAgo: number;
    priceCents: number;
    originalPriceCents: number | null;
    inStock: boolean;
  }>;
}

const PRODUCTS: SeedProductSpec[] = [
  {
    marketplace: "MERCADO_LIVRE",
    externalId: "MLB3948271650",
    canonicalUrl: "https://produto.mercadolivre.com.br/MLB-3948271650",
    title: "Apple AirPods Pro (2ª geração) com Estojo de Recarga MagSafe USB-C",
    imageUrl: "/products/airpods.svg",
    sellerName: "Loja Oficial Apple Brasil",
    targetPriceCents: 159900,
    minDropPercent: 12,
    alertChannel: "TELEGRAM",
    digestFrequency: "WEEKLY",
    digestChannel: "TELEGRAM",
    buildHistory: () => {
      const series: Array<{
        daysAgo: number;
        priceCents: number;
        originalPriceCents: number | null;
        inStock: boolean;
      }> = [];
      for (let d = 30; d >= 0; d--) {
        let price = 189900;
        let orig: number | null = 219900;
        if (d > 20) price = 194900 - ((30 - d) % 3) * 1500;
        else if (d > 10) price = 187900 + ((d % 4) - 1) * 1000;
        else if (d > 2) price = 179900 + (d % 2) * 2000;
        else if (d === 2) price = 174900;
        else if (d === 1) price = 169900;
        else {
          // Hoje: menor preço histórico!
          price = 149900;
          orig = 199900;
        }
        series.push({
          daysAgo: d,
          priceCents: price,
          originalPriceCents: orig,
          inStock: true,
        });
      }
      return series;
    },
  },
  {
    marketplace: "MERCADO_LIVRE",
    externalId: "MLB4182930411",
    canonicalUrl: "https://produto.mercadolivre.com.br/MLB-4182930411",
    title: "Fritadeira Elétrica Air Fryer Philco 5,5L Digital Painel Touch Inox",
    imageUrl: "/products/airfryer.svg",
    sellerName: "MegaEletro Oficial",
    targetPriceCents: 32990,
    minDropPercent: 15,
    alertChannel: "EMAIL",
    digestFrequency: "DAILY",
    digestChannel: "EMAIL",
    buildHistory: () => {
      // Padrão clássico de "Falsa Promoção" ("metade do dobro")
      const series = [];
      for (let d = 30; d >= 0; d--) {
        let price = 37990;
        let orig: number | null = 41990;
        if (d >= 6) {
          price = 37490 + ((d % 3) * 500);
          orig = 41990;
        } else if (d >= 2 && d <= 5) {
          // Pico artificial antes da "promoção"
          price = 54990;
          orig = 58990;
        } else {
          // Hoje: anunciado com "desconto" de R$ 589,90 por R$ 389,90 (mais caro que a média!)
          price = 38990;
          orig = 58990;
        }
        series.push({
          daysAgo: d,
          priceCents: price,
          originalPriceCents: orig,
          inStock: true,
        });
      }
      return series;
    },
  },
  {
    marketplace: "AMAZON",
    externalId: "B0CFPWLGF2",
    canonicalUrl: "https://www.amazon.com.br/dp/B0CFPWLGF2",
    title: 'Kindle Paperwhite 16 GB (12ª Geração) Tela 7" Antirreflexo à Prova d\'Água',
    imageUrl: "/products/kindle.svg",
    sellerName: "Amazon.com.br",
    targetPriceCents: 72000,
    minDropPercent: 10,
    alertChannel: "WHATSAPP",
    digestFrequency: "WEEKLY",
    digestChannel: "EMAIL",
    buildHistory: () => {
      const series = [];
      for (let d = 30; d >= 0; d--) {
        let price = 84900;
        if (d > 22) price = 84900;
        else if (d > 14) price = 82900;
        else if (d === 12 || d === 11) price = 71900; // Promoção relâmpago passada
        else if (d > 4) price = 81900;
        else price = 74900;
        series.push({
          daysAgo: d,
          priceCents: price,
          originalPriceCents: 84900,
          inStock: true,
        });
      }
      return series;
    },
  },
  {
    marketplace: "AMAZON",
    externalId: "B09B8VGCR8",
    canonicalUrl: "https://www.amazon.com.br/dp/B09B8VGCR8",
    title: "Echo Dot (5ª Geração) Smart Speaker com Alexa e Áudio Melhorado — Preto",
    imageUrl: "/products/echodot.svg",
    sellerName: "Amazon.com.br",
    targetPriceCents: 29900,
    minDropPercent: 15,
    alertChannel: "EMAIL",
    digestFrequency: "MONTHLY",
    digestChannel: "EMAIL",
    buildHistory: () => {
      const series = [];
      for (let d = 30; d >= 0; d--) {
        const wave = [42900, 41900, 39900, 37900, 34900, 35900][d % 6];
        series.push({
          daysAgo: d,
          priceCents: d === 0 ? 35900 : wave,
          originalPriceCents: 42900,
          inStock: d !== 8,
        });
      }
      return series;
    },
  },
  {
    marketplace: "SHOPEE",
    externalId: "482910344_23948102934",
    canonicalUrl: "https://shopee.com.br/product/482910344/23948102934",
    title: "Fone de Ouvido Bluetooth QCY T13 ANC Cancelamento Ativo de Ruído 30h",
    imageUrl: "/products/qcy.svg",
    sellerName: "QCY Official Store BR",
    targetPriceCents: 12990,
    minDropPercent: 15,
    alertChannel: "TELEGRAM",
    digestFrequency: "DAILY",
    digestChannel: "TELEGRAM",
    buildHistory: () => {
      const series = [];
      for (let d = 30; d >= 0; d--) {
        let price = 16990;
        if (d > 15) price = 17490 - (d % 3) * 200;
        else if (d > 2) price = 15990 + (d % 2) * 500;
        else if (d === 1) price = 14990;
        else price = 11990; // Queda real hoje!
        series.push({
          daysAgo: d,
          priceCents: price,
          originalPriceCents: 18990,
          inStock: true,
        });
      }
      return series;
    },
  },
  {
    marketplace: "SHOPEE",
    externalId: "918273645_19283746501",
    canonicalUrl: "https://shopee.com.br/product/918273645/19283746501",
    title: "Teclado Mecânico Sem Fio Aula F75 75% Gasket Mount RGB Switch Reaper",
    imageUrl: "/products/keyboard.svg",
    sellerName: "Periféricos Brasil Store",
    targetPriceCents: 28900,
    minDropPercent: 12,
    alertChannel: "WHATSAPP",
    digestFrequency: "NONE",
    digestChannel: null,
    buildHistory: () => {
      const series = [];
      for (let d = 30; d >= 0; d--) {
        let price = 35990;
        if (d > 20) price = 38990;
        else if (d > 10) price = 36490;
        else if (d > 0) price = 34990;
        else price = 33990;
        series.push({
          daysAgo: d,
          priceCents: price,
          originalPriceCents: 39990,
          inStock: true,
        });
      }
      return series;
    },
  },
];

async function main() {
  console.log("Seeding Radar de Ofertas database...");

  const adminPasswordHash = await bcrypt.hash("admin123", 10);
  const demoPasswordHash = await bcrypt.hash("demo123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@radarofertas.com.br" },
    update: {},
    create: {
      name: "Rafael (Admin)",
      email: "admin@radarofertas.com.br",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      telegramChatId: "-1001928374655",
      whatsappPhone: "+5511999990001",
    },
  });

  const demo = await prisma.user.upsert({
    where: { email: "demo@radarofertas.com.br" },
    update: {},
    create: {
      name: "Usuário Demo",
      email: "demo@radarofertas.com.br",
      passwordHash: demoPasswordHash,
      role: "USER",
      telegramChatId: "558291044",
      whatsappPhone: "+5511988880002",
    },
  });

  const createdProducts: Record<string, { id: string; title: string; currentPriceCents: number; originalPriceCents: number | null }> = {};

  for (const spec of PRODUCTS) {
    const history = spec.buildHistory();
    const latest = history[history.length - 1];
    const oldest = history[0];
    const intel = analyzePriceHistory(
      history.map((h) => ({
        priceCents: h.priceCents,
        originalPriceCents: h.originalPriceCents,
        inStock: h.inStock,
        checkedAt: daysAgo(h.daysAgo),
      }))
    );

    const product = await prisma.product.upsert({
      where: {
        marketplace_externalId: {
          marketplace: spec.marketplace,
          externalId: spec.externalId,
        },
      },
      update: {
        title: spec.title,
        imageUrl: spec.imageUrl,
        currentPriceCents: latest.priceCents,
        originalPriceCents: latest.originalPriceCents,
        inStock: latest.inStock,
        sellerName: spec.sellerName,
        priceSource: "MOCK",
        allTimeLowCents: intel.allTimeLowCents,
        allTimeLowAt: intel.allTimeLowAt ? new Date(intel.allTimeLowAt) : null,
        allTimeHighCents: intel.allTimeHighCents,
        avg30dCents: intel.averagePriceCents,
        change30dPercent: intel.change30dPercent,
        discountVsAvgPercent: intel.discountVsAveragePercent,
        isAtAllTimeLow: intel.isAtAllTimeLow,
        isFakePromo: intel.fakePromo.isFakePromo,
        fakePromoSeverity: intel.fakePromo.severity,
        fakePromoReason: intel.fakePromo.reason,
        snapshotCount: history.length,
        lastCheckedAt: new Date(),
      },
      create: {
        marketplace: spec.marketplace,
        externalId: spec.externalId,
        canonicalUrl: spec.canonicalUrl,
        title: spec.title,
        imageUrl: spec.imageUrl,
        currentPriceCents: latest.priceCents,
        originalPriceCents: latest.originalPriceCents,
        inStock: latest.inStock,
        sellerName: spec.sellerName,
        priceSource: "MOCK",
        allTimeLowCents: intel.allTimeLowCents,
        allTimeLowAt: intel.allTimeLowAt ? new Date(intel.allTimeLowAt) : null,
        allTimeHighCents: intel.allTimeHighCents,
        avg30dCents: intel.averagePriceCents,
        change30dPercent: intel.change30dPercent,
        discountVsAvgPercent: intel.discountVsAveragePercent,
        isAtAllTimeLow: intel.isAtAllTimeLow,
        isFakePromo: intel.fakePromo.isFakePromo,
        fakePromoSeverity: intel.fakePromo.severity,
        fakePromoReason: intel.fakePromo.reason,
        snapshotCount: history.length,
        clickCount: Math.floor(Math.random() * 40) + 12,
        lastCheckedAt: new Date(),
      },
    });

    createdProducts[spec.externalId] = product;

    const existingSnapshots = await prisma.priceSnapshot.count({
      where: { productId: product.id },
    });

    if (existingSnapshots === 0) {
      await prisma.priceSnapshot.createMany({
        data: history.map((h) => ({
          productId: product.id,
          priceCents: h.priceCents,
          originalPriceCents: h.originalPriceCents,
          inStock: h.inStock,
          sellerName: spec.sellerName,
          checkedAt: daysAgo(h.daysAgo),
        })),
      });
    }

    await prisma.priceMonitor.upsert({
      where: {
        userId_productId: {
          userId: admin.id,
          productId: product.id,
        },
      },
      update: {},
      create: {
        userId: admin.id,
        productId: product.id,
        originalSubmittedUrl: spec.canonicalUrl,
        initialPriceCents: oldest.priceCents,
        targetPriceCents: spec.targetPriceCents,
        minDropPercent: spec.minDropPercent,
        alertChannel: spec.alertChannel,
        digestFrequency: spec.digestFrequency,
        digestChannel: spec.digestChannel,
        cooldownHours: 24,
        isActive: true,
      },
    });
  }

  // Vincular 3 produtos ao usuário demo
  for (const extId of ["MLB3948271650", "B0CFPWLGF2", "482910344_23948102934"]) {
    const prod = createdProducts[extId];
    if (!prod) continue;
    await prisma.priceMonitor.upsert({
      where: {
        userId_productId: { userId: demo.id, productId: prod.id },
      },
      update: {},
      create: {
        userId: demo.id,
        productId: prod.id,
        originalSubmittedUrl: PRODUCTS.find((p) => p.externalId === extId)!.canonicalUrl,
        initialPriceCents: prod.originalPriceCents ?? prod.currentPriceCents,
        targetPriceCents: Math.round(prod.currentPriceCents * 0.95),
        minDropPercent: 10,
        alertChannel: "EMAIL",
        digestFrequency: "WEEKLY",
        digestChannel: "EMAIL",
        cooldownHours: 24,
        isActive: true,
      },
    });
  }

  // Canais de Broadcast pré-configurados (modo webhook configurável)
  const existingChannels = await prisma.broadcastChannelConfig.count();
  if (existingChannels === 0) {
    await prisma.broadcastChannelConfig.createMany({
      data: [
        {
          name: "Telegram — Canal Ofertas Tech BR",
          provider: "TELEGRAM_BOT",
          webhookUrl: "https://api.telegram.org/bot<TOKEN>/sendMessage",
          targetId: "-1001928374655",
          authToken: "",
          isActive: true,
        },
        {
          name: "WhatsApp — Grupo VIP Achadinhos (Evolution API)",
          provider: "EVOLUTION_API",
          webhookUrl: "https://evolution.seudominio.com.br/message/sendText/ofertas-vip",
          targetId: "120363042918273645@g.us",
          authToken: "",
          isActive: true,
        },
      ],
    });
  }

  // Ofertas iniciais na Central de Grupos
  const existingOffers = await prisma.broadcastOffer.count();
  const airpods = createdProducts["MLB3948271650"];
  const qcy = createdProducts["482910344_23948102934"];

  if (existingOffers === 0 && airpods && qcy) {
    await prisma.broadcastOffer.create({
      data: {
        productId: airpods.id,
        source: "AUTO_DROP",
        marketplace: "MERCADO_LIVRE",
        title: airpods.title,
        imageUrl: "/products/airpods.svg",
        originalPriceCents: 199900,
        promoPriceCents: 149900,
        discountPercent: 25.0,
        couponCode: "TECH100",
        affiliateUrl:
          "https://produto.mercadolivre.com.br/MLB-3948271650?matt_tool=98765432&matt_word=radarofertas",
        isHistoricalLow: true,
        isFakePromoFlagged: false,
        formattedMessage: [
          "🔥 *MENOR PREÇO HISTÓRICO — MERCADO LIVRE*",
          "",
          "🎧 Apple AirPods Pro (2ª geração) com Estojo de Recarga MagSafe USB-C",
          "",
          "💸 De: ~R$ 1.999,00~",
          "✅ *Por: R$ 1.499,00* (-25% OFF)",
          "🎟️ Cupom: `TECH100`",
          "",
          "🛒 Garanta aqui: https://produto.mercadolivre.com.br/MLB-3948271650?matt_tool=98765432&matt_word=radarofertas",
        ].join("\n"),
        status: "PENDING",
      },
    });

    await prisma.broadcastOffer.create({
      data: {
        productId: qcy.id,
        source: "AUTO_DROP",
        marketplace: "SHOPEE",
        title: qcy.title,
        imageUrl: "/products/qcy.svg",
        originalPriceCents: 18990,
        promoPriceCents: 11990,
        discountPercent: 36.9,
        couponCode: "SHOPEE20",
        affiliateUrl:
          "https://shopee.com.br/product/482910344/23948102934?af_siteid=0&pid=affiliates&c=radar_ofertas_br&sub_id=dashboard",
        isHistoricalLow: true,
        isFakePromoFlagged: false,
        formattedMessage: [
          "🔥 *OFERTA DETECTADA — SHOPEE*",
          "",
          "🎵 Fone de Ouvido Bluetooth QCY T13 ANC Cancelamento Ativo de Ruído 30h",
          "",
          "💸 De: ~R$ 189,90~",
          "✅ *Por: R$ 119,90* (-37% OFF)",
          "🎟️ Cupom: `SHOPEE20`",
          "",
          "🛒 Garanta aqui: https://shopee.com.br/product/482910344/23948102934?af_siteid=0&pid=affiliates&c=radar_ofertas_br&sub_id=dashboard",
        ].join("\n"),
        status: "SENT",
        approvedById: admin.id,
        sentAt: new Date(Date.now() - 1000 * 60 * 90),
      },
    });
  }

  // Logs iniciais de notificação
  const existingLogs = await prisma.notificationLog.count();
  if (existingLogs === 0 && airpods) {
    const airpodsMonitor = await prisma.priceMonitor.findUnique({
      where: { userId_productId: { userId: admin.id, productId: airpods.id } },
    });
    if (airpodsMonitor) {
      await prisma.notificationLog.createMany({
        data: [
          {
            userId: admin.id,
            monitorId: airpodsMonitor.id,
            channel: "TELEGRAM",
            eventType: "PRICE_ALERT",
            triggerReason: "BOTH",
            status: "MOCK_SENT",
            recipient: "-1001928374655",
            subject: "Queda de preço detectada: Apple AirPods Pro (2ª geração)",
            message:
              "O produto atingiu R$ 1.499,00 (abaixo do seu alvo de R$ 1.599,00 e -21% abaixo do preço inicial).",
            affiliateUrl:
              "https://produto.mercadolivre.com.br/MLB-3948271650?matt_tool=98765432&matt_word=radarofertas",
            priceCents: 149900,
            createdAt: new Date(Date.now() - 1000 * 60 * 120),
          },
          {
            userId: admin.id,
            monitorId: airpodsMonitor.id,
            channel: "TELEGRAM",
            eventType: "PRICE_ALERT",
            triggerReason: "TARGET_PRICE",
            status: "SKIPPED_COOLDOWN",
            recipient: "-1001928374655",
            subject: "Alerta suprimido por cooldown anti-spam",
            message:
              "Disparo bloqueado pela trava anti-spam de 24h (último alerta enviado há 2h pelo mesmo preço).",
            affiliateUrl:
              "https://produto.mercadolivre.com.br/MLB-3948271650?matt_tool=98765432&matt_word=radarofertas",
            priceCents: 149900,
            createdAt: new Date(Date.now() - 1000 * 60 * 30),
          },
        ],
      });
    }
  }

  console.log("Seed concluído com sucesso!");
  console.log("Admin: admin@radarofertas.com.br / admin123");
  console.log("Demo:  demo@radarofertas.com.br / demo123");
}

main()
  .catch((err) => {
    console.error("Erro no seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
