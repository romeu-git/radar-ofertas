import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { slugifyWishlistTitle } from "@/lib/affiliates/analytics";
import { getPlanEntitlements } from "@/lib/billing/entitlements";
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";
import {
  DEFAULT_WISHLIST_THEME,
  wishlistThemeSchema,
} from "@/lib/wishlists/theme";

const createWishlistSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Informe um título com pelo menos 3 caracteres.")
    .max(90),
  description: z.string().trim().max(240).optional().nullable(),
  displayAuthor: z.string().trim().max(60).optional().nullable(),
  slug: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9-]{3,50}$/,
      "Slug deve conter apenas letras minúsculas, números e hífens."
    )
    .optional(),
  isPublic: z.boolean().default(true),
  theme: wishlistThemeSchema.optional(),
  initialProductIds: z.array(z.string().min(1)).max(25).optional(),
});

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const lists = await prisma.wishlist.findMany({
    where: { userId: user.userId },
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
        orderBy: { addedAt: "desc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ lists });
}

export async function POST(request: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const ip = getClientIp(request);
  const rate = await checkRateLimitDistributed(
    `lists-create:${user.userId}:${ip}`,
    15,
    10 * 60 * 1000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Muitas vitrines criadas em sequência. Aguarde ${rate.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  // Entitlements por plano (FREE: 2, PRO: 20, AGENCY/ADMIN: 100)
  const entitlements = getPlanEntitlements(user.plan, user.role);
  const currentCount = await prisma.wishlist.count({
    where: { userId: user.userId },
  });
  if (currentCount >= entitlements.maxWishlists) {
    return NextResponse.json(
      {
        error: `Limite do plano ${entitlements.label} atingido (${entitlements.maxWishlists} vitrines). Remova uma vitrine existente ou faça upgrade de plano.`,
      },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createWishlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const baseSlug = parsed.data.slug ?? slugifyWishlistTitle(parsed.data.title);
  let candidateSlug = baseSlug;

  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await prisma.wishlist.findUnique({
      where: { slug: candidateSlug },
      select: { id: true },
    });
    if (!existing) break;
    const suffix = Math.random().toString(36).slice(2, 6);
    candidateSlug = `${baseSlug.slice(0, 42)}-${suffix}`;
  }

  const productIds = Array.from(new Set(parsed.data.initialProductIds ?? []));
  const validProducts =
    productIds.length > 0
      ? await prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true },
        })
      : [];

  const resolvedTheme = parsed.data.theme ?? DEFAULT_WISHLIST_THEME;

  const created = await prisma.wishlist.create({
    data: {
      userId: user.userId,
      title: parsed.data.title,
      description: parsed.data.description?.trim() || null,
      displayAuthor: parsed.data.displayAuthor?.trim() || null,
      themeJson: JSON.stringify(resolvedTheme),
      slug: candidateSlug,
      isPublic: parsed.data.isPublic,
      items: {
        create: validProducts.map((p) => ({ productId: p.id })),
      },
    },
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
      },
    },
  });

  return NextResponse.json({ list: created }, { status: 201 });
}
