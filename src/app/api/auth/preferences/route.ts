import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";

const preferencesSchema = z.object({
  compareSelectedIds: z.array(z.string().min(1).max(60)).max(30).optional(),
  chartSelectedIds: z.array(z.string().min(1).max(60)).max(10).optional(),
});

function parseIdList(raw: string | null | undefined): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string");
    }
  } catch {
    // ignore
  }
  return null;
}

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const dbUser = await prisma.user.findUnique({
    where: { id: user.userId },
    select: {
      compareSelectedIdsJson: true,
      chartSelectedIdsJson: true,
    },
  });

  return NextResponse.json({
    compareSelectedIds: parseIdList(dbUser?.compareSelectedIdsJson),
    chartSelectedIds: parseIdList(dbUser?.chartSelectedIdsJson),
  });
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

  const parsed = preferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Preferências inválidas." },
      { status: 400 }
    );
  }

  const data: {
    compareSelectedIdsJson?: string;
    chartSelectedIdsJson?: string;
  } = {};

  if (parsed.data.compareSelectedIds !== undefined) {
    data.compareSelectedIdsJson = JSON.stringify(
      Array.from(new Set(parsed.data.compareSelectedIds))
    );
  }
  if (parsed.data.chartSelectedIds !== undefined) {
    data.chartSelectedIdsJson = JSON.stringify(
      Array.from(new Set(parsed.data.chartSelectedIds))
    );
  }

  const updated = await prisma.user.update({
    where: { id: user.userId },
    data,
    select: {
      compareSelectedIdsJson: true,
      chartSelectedIdsJson: true,
    },
  });

  return NextResponse.json({
    ok: true,
    compareSelectedIds: parseIdList(updated.compareSelectedIdsJson),
    chartSelectedIds: parseIdList(updated.chartSelectedIdsJson),
  });
}
