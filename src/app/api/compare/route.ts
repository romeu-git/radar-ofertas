import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiAdmin, requireApiUser } from "@/lib/auth/guards";
import { rankCanonicalProductOffers } from "@/lib/intelligence/best-deal";
import { slugifyWishlistTitle } from "@/lib/affiliates/analytics";

const groupProductsSchema = z.object({
  canonicalId: z.string().min(1).optional(),
  name: z.string().trim().min(3, "Informe o nome do produto unificado.").max(120).optional(),
  brand: z.string().trim().max(60).optional().nullable(),
  category: z.string().trim().min(2).max(40).default("TECH"),
  productIds: z
    .array(z.string().min(1))
    .min(2, "Selecione pelo menos 2 ofertas para comparar.")
    .max(10),
});

export async function GET() {
  const { error } = await requireApiUser();
  if (error) return error;

  const [canonicals, activeCoupons] = await Promise.all([
    prisma.canonicalProduct.findMany({
      include: {
        listings: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.coupon.findMany({
      where: { isActive: true },
    }),
  ]);

  const comparisons = canonicals
    .filter((c) => c.listings.length > 0)
    .map((c) =>
      rankCanonicalProductOffers(c, c.listings, activeCoupons, new Date(), {
        ignoreFakePromoPenalty: true,
      })
    );

  return NextResponse.json({ comparisons });
}

export async function POST(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = groupProductsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos para agrupamento." },
      { status: 400 }
    );
  }

  const uniqueProductIds = Array.from(new Set(parsed.data.productIds));
  const products = await prisma.product.findMany({
    where: { id: { in: uniqueProductIds } },
    select: { id: true, imageUrl: true, title: true },
  });

  if (products.length < 2) {
    return NextResponse.json(
      { error: "Selecione pelo menos 2 produtos válidos existentes no catálogo." },
      { status: 400 }
    );
  }

  let canonicalId = parsed.data.canonicalId;

  if (canonicalId) {
    const existing = await prisma.canonicalProduct.findUnique({
      where: { id: canonicalId },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Grupo canônico não encontrado." },
        { status: 404 }
      );
    }
  } else {
    const groupName = parsed.data.name?.trim();
    if (!groupName) {
      return NextResponse.json(
        { error: "Informe um nome para o novo grupo comparativo." },
        { status: 400 }
      );
    }

    const baseSlug = slugifyWishlistTitle(groupName);
    let slug = baseSlug;
    for (let i = 0; i < 5; i++) {
      const exists = await prisma.canonicalProduct.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (!exists) break;
      slug = `${baseSlug.slice(0, 40)}-${Math.random().toString(36).slice(2, 6)}`;
    }

    const created = await prisma.canonicalProduct.create({
      data: {
        slug,
        name: groupName,
        brand: parsed.data.brand?.trim() || null,
        category: parsed.data.category.toUpperCase(),
        imageUrl: products.find((p) => p.imageUrl)?.imageUrl ?? null,
      },
    });
    canonicalId = created.id;
  }

  await prisma.product.updateMany({
    where: { id: { in: products.map((p) => p.id) } },
    data: { canonicalProductId: canonicalId },
  });

  return NextResponse.json(
    { ok: true, canonicalId, linkedCount: products.length },
    { status: 201 }
  );
}

export async function DELETE(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const canonicalId = searchParams.get("canonicalId")?.trim();
  if (!canonicalId) {
    return NextResponse.json(
      { error: "Informe canonicalId." },
      { status: 400 }
    );
  }

  await prisma.$transaction([
    prisma.product.updateMany({
      where: { canonicalProductId: canonicalId },
      data: { canonicalProductId: null },
    }),
    prisma.canonicalProduct.delete({
      where: { id: canonicalId },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
