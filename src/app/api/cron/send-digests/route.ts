import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnvConfig } from "@/lib/env";
import { getSession } from "@/lib/auth/session";
import { safeCompareSecret } from "@/lib/security/crypto";
import { runPeriodicDigestsJob } from "@/lib/jobs/send-digests.service";

const sendDigestsBodySchema = z.object({
  frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY"]).optional(),
  force: z.boolean().default(false),
});

function hasValidCronBearer(request: Request): boolean {
  const authHeader = request.headers.get("authorization") ?? "";
  const cronSecret = getEnvConfig().cronSecret;
  if (!cronSecret || !authHeader.startsWith("Bearer ")) return false;
  return safeCompareSecret(authHeader.slice("Bearer ".length), cronSecret);
}

export async function POST(request: Request) {
  const isBearer = hasValidCronBearer(request);
  const session = isBearer ? null : await getSession();

  if (!isBearer && session?.role !== "ADMIN") {
    return NextResponse.json(
      {
        error:
          "Não autorizado. Envie Authorization: Bearer <CRON_SECRET> ou acesse como ADMIN.",
      },
      { status: 401 }
    );
  }

  let rawBody: unknown = {};
  try {
    rawBody = await request.json();
  } catch {
    rawBody = {};
  }

  const parsed = sendDigestsBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Parâmetros inválidos." },
      { status: 400 }
    );
  }

  const summary = await runPeriodicDigestsJob(parsed.data);
  return NextResponse.json({ summary });
}

/**
 * GET exige exclusivamente Bearer CRON_SECRET para prevenir CSRF em agendadores externos.
 */
export async function GET(request: Request) {
  if (!hasValidCronBearer(request)) {
    return NextResponse.json(
      { error: "GET exige header Authorization: Bearer <CRON_SECRET>." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const freq = searchParams.get("frequency");
  const validFreq =
    freq === "DAILY" || freq === "WEEKLY" || freq === "MONTHLY"
      ? freq
      : undefined;

  const summary = await runPeriodicDigestsJob({ frequency: validFreq });
  return NextResponse.json({ summary });
}
