import { PrismaClient } from "@prisma/client";
import { estimateCommissionCents } from "../src/lib/affiliates/analytics";

const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.findUnique({
    where: { email: "admin@radarofertas.com.br" },
  });

  if (!admin) {
    console.log("Usuário admin não encontrado. Execute prisma/seed.ts primeiro.");
    return;
  }

  const products = await prisma.product.findMany({
    orderBy: { createdAt: "asc" },
    take: 10,
  });

  if (products.length === 0) {
    console.log("Nenhum produto encontrado para popular a v3.");
    return;
  }

  // 1. Vitrine Pública de Demonstração (/u/setup-home-office-2026)
  const wishlist = await prisma.wishlist.upsert({
    where: { slug: "setup-home-office-2026" },
    update: {},
    create: {
      userId: admin.id,
      slug: "setup-home-office-2026",
      title: "Setup Home Office & Tech 2026",
      description:
        "Seleção curada com histórico verificado, melhor cupom elegível e zero falsas promoções no Mercado Livre, Amazon Brasil e Shopee.",
      isPublic: true,
      viewsCount: 42,
    },
  });

  const curationNotes = [
    "Excelente custo-benefício com histórico estável nos últimos 30 dias.",
    "Menor preço da janela recente usando cupom do Hub.",
    "Ótima opção para produtividade diária e entrega rápida.",
    "Destaque do Comparador entre os três marketplaces.",
  ];

  const featuredProducts = products.slice(0, 4);
  for (let i = 0; i < featuredProducts.length; i++) {
    const product = featuredProducts[i];
    await prisma.wishlistItem.upsert({
      where: {
        wishlistId_productId: {
          wishlistId: wishlist.id,
          productId: product.id,
        },
      },
      update: {},
      create: {
        wishlistId: wishlist.id,
        productId: product.id,
        note: curationNotes[i] ?? null,
      },
    });
  }

  // 2. Telemetria inicial de cliques de afiliados (14 dias) — idempotente
  const existingEvents = await prisma.affiliateClickEvent.count();
  if (existingEvents === 0) {
    const sources = [
      "DASHBOARD",
      "COMPARE",
      "WISHLIST",
      "GROUP",
      "PRODUCT_DETAIL",
      "COUPON",
    ] as const;

    const sampleCoupons: Record<string, string | null> = {
      MERCADO_LIVRE: "MELITECH10",
      AMAZON: "AMAZONPRIME10",
      SHOPEE: "SHOPEE15OFF",
    };

    const clickTotalsByProduct = new Map<string, number>();

    for (let dayOffset = 13; dayOffset >= 0; dayOffset--) {
      const clicksForDay = 2 + (dayOffset % 3); // 2 a 4 cliques/dia (~42 eventos em 14 dias)
      for (let j = 0; j < clicksForDay; j++) {
        const product = products[(dayOffset * 3 + j) % products.length];
        const source = sources[(dayOffset + j * 2) % sources.length];
        const hasCoupon = (dayOffset + j) % 2 === 0;
        const createdAt = new Date(
          Date.now() -
            dayOffset * 24 * 60 * 60 * 1000 -
            (j + 1) * 90 * 60 * 1000
        );

        await prisma.affiliateClickEvent.create({
          data: {
            productId: product.id,
            marketplace: product.marketplace,
            source,
            couponCode: hasCoupon
              ? (sampleCoupons[product.marketplace] ?? null)
              : null,
            priceAtClickCents: product.currentPriceCents,
            estimatedCommissionCents: estimateCommissionCents(
              product.marketplace,
              product.currentPriceCents
            ),
            createdAt,
          },
        });

        clickTotalsByProduct.set(
          product.id,
          (clickTotalsByProduct.get(product.id) ?? 0) + 1
        );
      }
    }

    for (const [productId, count] of clickTotalsByProduct.entries()) {
      await prisma.product.update({
        where: { id: productId },
        data: { clickCount: { increment: count } },
      });
    }

    console.log(
      `Seed v3 concluído: vitrine /u/${wishlist.slug} (${featuredProducts.length} itens) + eventos de cliques criados.`
    );
  } else {
    console.log(
      `Seed v3 idempotente: vitrine /u/${wishlist.slug} ok (${existingEvents} eventos de clique já existentes).`
    );
  }
}

main()
  .catch((err) => {
    console.error("Erro no seed-v3:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
