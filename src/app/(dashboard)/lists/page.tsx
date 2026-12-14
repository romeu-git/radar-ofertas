import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/auth/guards";
import { getPlanEntitlements } from "@/lib/billing/entitlements";
import { parseWishlistTheme } from "@/lib/wishlists/theme";
import { ListsClient } from "@/components/lists/lists-client";

export const dynamic = "force-dynamic";

export default async function ListsPage() {
  const user = await requirePageUser();
  const entitlements = getPlanEntitlements(user.plan, user.role);

  const [lists, userMonitors] = await Promise.all([
    prisma.wishlist.findMany({
      where: { userId: user.id },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                marketplace: true,
                currentPriceCents: true,
                originalPriceCents: true,
                inStock: true,
                imageUrl: true,
                customIcon: true,
                isAtAllTimeLow: true,
              },
            },
          },
          orderBy: [{ position: "asc" }, { addedAt: "desc" }],
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.priceMonitor.findMany({
      where: { userId: user.id, isActive: true },
      include: {
        product: {
          select: {
            id: true,
            title: true,
            marketplace: true,
            currentPriceCents: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const catalogProducts =
    userMonitors.length > 0
      ? userMonitors.map((m) => m.product)
      : await prisma.product.findMany({
          take: 25,
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            title: true,
            marketplace: true,
            currentPriceCents: true,
          },
        });

  return (
    <ListsClient
      initialLists={lists.map((l) => ({
        id: l.id,
        slug: l.slug,
        title: l.title,
        description: l.description,
        displayAuthor: l.displayAuthor,
        theme: parseWishlistTheme(l.themeJson),
        isPublic: l.isPublic,
        viewsCount: l.viewsCount,
        createdAt: l.createdAt.toISOString(),
        items: l.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          position: item.position,
          note: item.note,
          product: item.product,
        })),
      }))}
      availableProducts={catalogProducts}
      maxWishlists={entitlements.maxWishlists}
      planLabel={entitlements.label}
    />
  );
}
