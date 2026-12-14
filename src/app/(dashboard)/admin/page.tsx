import { prisma } from "@/lib/db";
import { requirePageAdmin } from "@/lib/auth/guards";
import { AdminSimulatorClient } from "@/components/admin/simulator-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requirePageAdmin();

  const [products, recentRuns] = await Promise.all([
    prisma.product.findMany({
      select: {
        id: true,
        title: true,
        marketplace: true,
        currentPriceCents: true,
      },
      orderBy: { title: "asc" },
    }),
    prisma.priceCheckRun.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  return (
    <AdminSimulatorClient
      products={products}
      recentRuns={recentRuns.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
