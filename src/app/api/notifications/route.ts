import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";

export async function GET(request: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const channel = searchParams.get("channel");
  const status = searchParams.get("status");

  const logs = await prisma.notificationLog.findMany({
    where: {
      ...(user.role === "ADMIN" ? {} : { userId: user.userId }),
      ...(channel && channel !== "ALL" ? { channel } : {}),
      ...(status && status !== "ALL" ? { status } : {}),
    },
    include: {
      user: { select: { name: true, email: true } },
      monitor: {
        include: {
          product: { select: { id: true, title: true, marketplace: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ logs });
}
