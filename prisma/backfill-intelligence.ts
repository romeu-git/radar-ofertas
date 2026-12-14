import { prisma } from "../src/lib/db";
import { backfillAllProductsIntelligence } from "../src/lib/intelligence/materialize";

async function main() {
  // Atualiza ícone de produtos adicionados manualmente que pegaram /products/airpods.svg por engano
  await prisma.product.updateMany({
    where: {
      externalId: { not: "MLB3948271650" },
      imageUrl: "/products/airpods.svg",
    },
    data: {
      imageUrl: "/products/default.svg",
    },
  });

  const count = await backfillAllProductsIntelligence();
  console.log(`Materialized intelligence backfilled for ${count} products.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
