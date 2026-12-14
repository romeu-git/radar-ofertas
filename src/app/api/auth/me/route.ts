import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { updateUserSettingsSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const dbUser = await prisma.user.findUnique({
    where: { id: user.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      telegramChatId: true,
      whatsappPhone: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ user: dbUser });
}

export async function PATCH(request: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }
  const parsed = updateUserSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: user.userId },
    data: {
      ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
      ...(parsed.data.telegramChatId !== undefined
        ? { telegramChatId: parsed.data.telegramChatId?.trim() || null }
        : {}),
      ...(parsed.data.whatsappPhone !== undefined
        ? { whatsappPhone: parsed.data.whatsappPhone?.trim() || null }
        : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      telegramChatId: true,
      whatsappPhone: true,
    },
  });

  return NextResponse.json({ user: updated });
}
