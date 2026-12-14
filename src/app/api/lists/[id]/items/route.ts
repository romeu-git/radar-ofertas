import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";

const addItemSchema = z.object({
  productId: z.string().min(1),
  note: z.string().trim().max(160).optional().nullable(),
});

const reorderItemsSchema = z.object({
  orderedProductIds: z.array(z.string().min(1)).min(1).max(200),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const list = await prisma.wishlist.findUnique({ where: { id } });
  if (!list || (list.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Lista não encontrada." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = addItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Produto inválido." },
      { status: 400 }
    );
  }

  const product = await prisma.product.findUnique({
    where: { id: parsed.data.productId },
    select: { id: true },
  });
  if (!product) {
    return NextResponse.json(
      { error: "Produto não encontrado." },
      { status: 404 }
    );
  }

  const maxAgg = await prisma.wishlistItem.aggregate({
    where: { wishlistId: id },
    _max: { position: true },
  });
  const nextPosition = (maxAgg._max.position ?? -1) + 1;

  const item = await prisma.wishlistItem.upsert({
    where: {
      wishlistId_productId: {
        wishlistId: id,
        productId: product.id,
      },
    },
    create: {
      wishlistId: id,
      productId: product.id,
      note: parsed.data.note?.trim() || null,
      position: nextPosition,
    },
    update: {
      note: parsed.data.note?.trim() || null,
    },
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
  });

  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const list = await prisma.wishlist.findUnique({ where: { id } });
  if (!list || (list.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Lista não encontrada." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = reorderItemsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ordem inválida." },
      { status: 400 }
    );
  }

  const uniqueOrderedIds = Array.from(new Set(parsed.data.orderedProductIds));

  await prisma.$transaction(
    uniqueOrderedIds.map((productId, index) =>
      prisma.wishlistItem.updateMany({
        where: {
          wishlistId: id,
          productId,
        },
        data: {
          position: index,
        },
      })
    )
  );

  return NextResponse.json({ ok: true, orderedProductIds: uniqueOrderedIds });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const list = await prisma.wishlist.findUnique({ where: { id } });
  if (!list || (list.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Lista não encontrada." },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId")?.trim();
  if (!productId) {
    return NextResponse.json(
      { error: "Parâmetro productId é obrigatório." },
      { status: 400 }
    );
  }

  await prisma.wishlistItem.deleteMany({
    where: {
      wishlistId: id,
      productId,
    },
  });

  return NextResponse.json({ ok: true });
}
