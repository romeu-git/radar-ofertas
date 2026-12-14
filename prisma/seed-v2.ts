import { prisma } from "../src/lib/db";
import { backfillAllProductsIntelligence } from "../src/lib/intelligence/materialize";

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function daysAgo(days: number): Date {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return d;
}

/**
 * Seed incremental v2: popula Hub Central de Cupons, Produtos Canônicos Cross-Marketplace,
 * planos dos usuários (Admin=AGENCY, Demo=FREE) e sparklines materializadas sem apagar dados do usuário.
 */
async function main() {
  console.log("Seeding v2: Plans, Coupon Hub, and Cross-Marketplace Comparator...");

  // 1. Atualizar planos dos usuários seed
  await prisma.user.updateMany({
    where: { email: "admin@radarofertas.com.br" },
    data: { plan: "AGENCY", emailVerifiedAt: new Date() },
  });
  await prisma.user.updateMany({
    where: { email: "demo@radarofertas.com.br" },
    data: { plan: "FREE", emailVerifiedAt: new Date() },
  });

  // 2. Popular Hub Central de Cupons (Mercado Livre, Amazon Brasil e Shopee)
  const coupons = [
    {
      marketplace: "MERCADO_LIVRE",
      code: "TECH100",
      title: "R$ 100 OFF em Áudio e Tech acima de R$ 999",
      description: "Válido para compras selecionadas em tecnologia e áudio no Mercado Livre.",
      category: "AUDIO",
      discountType: "FIXED",
      discountValue: 10000,
      minOrderCents: 99900,
      maxDiscountCents: 10000,
      expiresAt: daysFromNow(14),
      isVerified: true,
      workedCount: 84,
      failedCount: 4,
    },
    {
      marketplace: "MERCADO_LIVRE",
      code: "MLAPP10",
      title: "10% OFF em todo o site (teto R$ 120)",
      description: "Cupom relâmpago para compras acima de R$ 199 no app ou site.",
      category: "GERAL",
      discountType: "PERCENT",
      discountValue: 10,
      minOrderCents: 19900,
      maxDiscountCents: 12000,
      expiresAt: daysFromNow(7),
      isVerified: true,
      workedCount: 142,
      failedCount: 11,
    },
    {
      marketplace: "MERCADO_LIVRE",
      code: "CASA15",
      title: "15% OFF em Eletroportáteis e Casa",
      description: "Aplicável em fritadeiras, cafeteiras e itens de cozinha acima de R$ 250.",
      category: "CASA",
      discountType: "PERCENT",
      discountValue: 15,
      minOrderCents: 25000,
      maxDiscountCents: 9000,
      expiresAt: daysFromNow(10),
      isVerified: true,
      workedCount: 53,
      failedCount: 5,
    },
    {
      marketplace: "AMAZON",
      code: "KINDLE10",
      title: "10% OFF em Dispositivos Amazon & Leitura",
      description: "Desconto promocional em Kindle e Echo Dot vendidos pela Amazon.com.br.",
      category: "LEITURA",
      discountType: "PERCENT",
      discountValue: 10,
      minOrderCents: 30000,
      maxDiscountCents: 10000,
      expiresAt: daysFromNow(12),
      isVerified: true,
      workedCount: 97,
      failedCount: 3,
    },
    {
      marketplace: "AMAZON",
      code: "PRIME50",
      title: "R$ 50 OFF para membros Prime acima de R$ 499",
      description: "Cupom promocional elegível em produtos enviados pela Amazon Brasil.",
      category: "GERAL",
      discountType: "FIXED",
      discountValue: 5000,
      minOrderCents: 49900,
      maxDiscountCents: 5000,
      expiresAt: daysFromNow(9),
      isVerified: true,
      workedCount: 68,
      failedCount: 7,
    },
    {
      marketplace: "AMAZON",
      code: "APPAMAZON30",
      title: "R$ 30 OFF na compra pelo app Amazon",
      description: "Válido em pedidos acima de R$ 150 vendidos e entregues pela Amazon.",
      category: "GERAL",
      discountType: "FIXED",
      discountValue: 3000,
      minOrderCents: 15000,
      maxDiscountCents: 3000,
      expiresAt: daysFromNow(18),
      isVerified: true,
      workedCount: 112,
      failedCount: 9,
    },
    {
      marketplace: "SHOPEE",
      code: "SHOPEE20",
      title: "R$ 20 OFF em pedidos acima de R$ 99",
      description: "Cupom oficial Shopee Brasil válido para lojas oficiais e indicadas.",
      category: "GERAL",
      discountType: "FIXED",
      discountValue: 2000,
      minOrderCents: 9900,
      maxDiscountCents: 2000,
      expiresAt: daysFromNow(6),
      isVerified: true,
      workedCount: 210,
      failedCount: 14,
    },
    {
      marketplace: "SHOPEE",
      code: "TECH15OFF",
      title: "15% OFF em Periféricos e Áudio (teto R$ 80)",
      description: "Desconto especial em teclados mecânicos, mouses e fones Bluetooth.",
      category: "PERIFERICOS",
      discountType: "PERCENT",
      discountValue: 15,
      minOrderCents: 18000,
      maxDiscountCents: 8000,
      expiresAt: daysFromNow(15),
      isVerified: true,
      workedCount: 79,
      failedCount: 6,
    },
  ];

  for (const c of coupons) {
    await prisma.coupon.upsert({
      where: {
        marketplace_code: { marketplace: c.marketplace, code: c.code },
      },
      update: { ...c, isActive: true },
      create: { ...c, isActive: true },
    });
  }

  // 3. Produtos Canônicos Cross-Marketplace (Mercado Livre vs Amazon Brasil vs Shopee)
  const canonicalSpecs = [
    {
      slug: "apple-airpods-pro-2-usbc",
      name: "Apple AirPods Pro (2ª Geração) com Estojo MagSafe USB-C",
      brand: "Apple",
      ean: "0195949052484",
      category: "AUDIO",
      imageUrl: "/products/airpods.svg",
      existingExternalIds: ["MLB3948271650"],
      extraListings: [
        {
          marketplace: "AMAZON",
          externalId: "B0CHWRXH8B",
          canonicalUrl: "https://www.amazon.com.br/dp/B0CHWRXH8B",
          title: "Apple AirPods Pro (2ª Geração) USB-C — Amazon Brasil",
          priceCents: 162900,
          originalPriceCents: 199900,
          sellerName: "Amazon.com.br",
        },
        {
          marketplace: "SHOPEE",
          externalId: "551029384_24910293844",
          canonicalUrl: "https://shopee.com.br/product/551029384/24910293844",
          title: "Apple AirPods Pro 2ª Geração USB-C Oficial — Shopee Mall",
          priceCents: 167900,
          originalPriceCents: 199900,
          sellerName: "Apple Authorized Shopee Mall",
        },
      ],
    },
    {
      slug: "kindle-paperwhite-16gb-12gen",
      name: 'Kindle Paperwhite 16 GB (12ª Geração) Tela 7" Antirreflexo',
      brand: "Amazon",
      ean: "0840268990312",
      category: "LEITURA",
      imageUrl: "/products/kindle.svg",
      existingExternalIds: ["B0CFPWLGF2"],
      extraListings: [
        {
          marketplace: "MERCADO_LIVRE",
          externalId: "MLB5102938471",
          canonicalUrl: "https://produto.mercadolivre.com.br/MLB-5102938471",
          title: 'Kindle Paperwhite 16GB 12ª Geração 7" — Mercado Livre',
          priceCents: 82900,
          originalPriceCents: 89900,
          sellerName: "Loja Oficial Tech ML",
        },
        {
          marketplace: "SHOPEE",
          externalId: "619283745_28192039481",
          canonicalUrl: "https://shopee.com.br/product/619283745/28192039481",
          title: "Kindle Paperwhite 12ª Geração 16GB Lacrado — Shopee",
          priceCents: 80900,
          originalPriceCents: 87900,
          sellerName: "TechPrime Brasil",
        },
      ],
    },
    {
      slug: "fone-qcy-t13-anc-bluetooth",
      name: "Fone de Ouvido Bluetooth QCY T13 ANC Cancelamento de Ruído",
      brand: "QCY",
      ean: "6957141407929",
      category: "AUDIO",
      imageUrl: "/products/qcy.svg",
      existingExternalIds: ["482910344_23948102934"],
      extraListings: [
        {
          marketplace: "AMAZON",
          externalId: "B0C3QCYT13",
          canonicalUrl: "https://www.amazon.com.br/dp/B0C3QCYT13",
          title: "Fone QCY T13 ANC Bluetooth 5.3 — Amazon Brasil",
          priceCents: 14990,
          originalPriceCents: 18990,
          sellerName: "QCY Brasil Oficial",
        },
        {
          marketplace: "MERCADO_LIVRE",
          externalId: "MLB5291039482",
          canonicalUrl: "https://produto.mercadolivre.com.br/MLB-5291039482",
          title: "Fone QCY T13 ANC Original — Mercado Livre Full",
          priceCents: 15990,
          originalPriceCents: 19990,
          sellerName: "QCY Store Full",
        },
      ],
    },
  ];

  for (const spec of canonicalSpecs) {
    const canonical = await prisma.canonicalProduct.upsert({
      where: { slug: spec.slug },
      update: {
        name: spec.name,
        brand: spec.brand,
        ean: spec.ean,
        category: spec.category,
        imageUrl: spec.imageUrl,
      },
      create: {
        slug: spec.slug,
        name: spec.name,
        brand: spec.brand,
        ean: spec.ean,
        category: spec.category,
        imageUrl: spec.imageUrl,
      },
    });

    // Vincular produtos já existentes
    await prisma.product.updateMany({
      where: { externalId: { in: spec.existingExternalIds } },
      data: {
        canonicalProductId: canonical.id,
        category: spec.category,
      },
    });

    // Criar ofertas complementares dos outros marketplaces para comparação 3-em-1
    for (const extra of spec.extraListings) {
      const prod = await prisma.product.upsert({
        where: {
          marketplace_externalId: {
            marketplace: extra.marketplace,
            externalId: extra.externalId,
          },
        },
        update: {
          canonicalProductId: canonical.id,
          category: spec.category,
          imageUrl: spec.imageUrl,
        },
        create: {
          canonicalProductId: canonical.id,
          marketplace: extra.marketplace,
          externalId: extra.externalId,
          canonicalUrl: extra.canonicalUrl,
          title: extra.title,
          category: spec.category,
          imageUrl: spec.imageUrl,
          currentPriceCents: extra.priceCents,
          originalPriceCents: extra.originalPriceCents,
          inStock: true,
          sellerName: extra.sellerName,
          priceSource: "MOCK",
          lastCheckedAt: new Date(),
        },
      });

      const snapCount = await prisma.priceSnapshot.count({
        where: { productId: prod.id },
      });
      if (snapCount === 0) {
        const snaps = [];
        for (let d = 14; d >= 0; d--) {
          const jitter = ((d % 3) - 1) * 1500;
          snaps.push({
            productId: prod.id,
            priceCents: d === 0 ? extra.priceCents : extra.priceCents + jitter,
            originalPriceCents: extra.originalPriceCents,
            inStock: true,
            sellerName: extra.sellerName,
            checkedAt: daysAgo(d),
          });
        }
        await prisma.priceSnapshot.createMany({ data: snaps });
      }
    }
  }

  // Atualizar categorias dos demais itens seed
  await prisma.product.updateMany({
    where: { externalId: "MLB4182930411" },
    data: { category: "CASA" },
  });
  await prisma.product.updateMany({
    where: { externalId: "918273645_19283746501" },
    data: { category: "PERIFERICOS" },
  });

  const count = await backfillAllProductsIntelligence();
  console.log(`Seed v2 concluído! Inteligência e sparklines materializadas para ${count} produtos.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
