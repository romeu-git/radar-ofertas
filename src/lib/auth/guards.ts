import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession, type SessionPayload } from "@/lib/auth/session";

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      plan: true,
      emailVerifiedAt: true,
      telegramChatId: true,
      whatsappPhone: true,
    },
  });
  return user;
}

export async function requirePageUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requirePageAdmin() {
  const user = await requirePageUser();
  if (user.role !== "ADMIN") {
    redirect("/");
  }
  return user;
}

export async function requireApiUser(): Promise<
  { user: SessionPayload; error: null } | { user: null; error: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Autenticação necessária." },
        { status: 401 }
      ),
    };
  }
  return { user: session, error: null };
}

export async function requireApiAdmin(): Promise<
  { user: SessionPayload; error: null } | { user: null; error: NextResponse }
> {
  const result = await requireApiUser();
  if (result.error) return result;
  if (result.user.role !== "ADMIN") {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Acesso restrito a administradores." },
        { status: 403 }
      ),
    };
  }
  return result;
}
