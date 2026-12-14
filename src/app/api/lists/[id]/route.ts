import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { wishlistThemeSchema } from "@/lib/wishlists/theme";

const updateWishlistSchema = z.object({
  title: z.string().trim().min(3).max(90).optional(),
  description: z.string().trim().max(240).optional().nullable(),
  displayAuthor: z.string().trim().max(60).optional().nullable(),
  isPublic: z.boolean().optional(),
  theme: wishlistThemeSchema.optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.wishlist.findUnique({ where: { id } });
  if (!existing || (existing.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Lista não encontrada." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = updateWishlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const updated = await prisma.wishlist.update({
    where: { id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description?.trim() || null }
        : {}),
      ...(parsed.data.displayAuthor !== undefined
        ? { displayAuthor: parsed.data.displayAuthor?.trim() || null }
        : {}),
      ...(parsed.data.isPublic !== undefined
        ? { isPublic: parsed.data.isPublic }
        : {}),
      ...(parsed.data.theme !== undefined
        ? { themeJson: JSON.stringify(parsed.data.theme) }
        : {}),
    },
  });

  return NextResponse.json({ list: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.wishlist.findUnique({ where: { id } });
  if (!existing || (existing.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Lista não encontrada." },
      { status: 404 }
    );
  }

  await prisma.wishlist.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
