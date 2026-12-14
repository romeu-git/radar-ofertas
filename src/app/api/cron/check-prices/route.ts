import { NextResponse } from "next/server";
import { getEnvConfig } from "@/lib/env";
import { getSession } from "@/lib/auth/session";
import { safeCompareSecret } from "@/lib/security/crypto";
import { runPriceCheckJob } from "@/lib/jobs/check-prices.service";
import { checkPricesRequestSchema } from "@/lib/validation/schemas";

function hasValidCronBearer(request: Request): boolean {
  const authHeader = request.headers.get("authorization") ?? "";
  const cronSecret = getEnvConfig().cronSecret;
  if (!cronSecret || !authHeader.startsWith("Bearer ")) return false;
  return safeCompareSecret(authHeader.slice("Bearer ".length), cronSecret);
}

export async function POST(request: Request) {
  const isBearerAuthorized = hasValidCronBearer(request);
  const session = isBearerAuthorized ? null : await getSession();

  if (!isBearerAuthorized && session?.role !== "ADMIN") {
    return NextResponse.json(
      {
        error:
          "Não autorizado. Envie Authorization: Bearer <CRON_SECRET> ou acesse como ADMIN.",
      },
      { status: 401 }
    );
  }

  try {
    let rawBody: unknown = {};
    try {
      rawBody = await request.json();
    } catch {
      rawBody = {};
    }

    const parsed = checkPricesRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Parâmetros inválidos." },
        { status: 400 }
      );
    }

    const summary = await runPriceCheckJob(parsed.data);
    return NextResponse.json({ summary });
  } catch (err) {
    console.error("Cron check-prices error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao executar verificação de preços.",
      },
      { status: 500 }
    );
  }
}

/**
 * GET aceita exclusivamente Bearer CRON_SECRET (nunca cookie de sessão) para prevenir CSRF em agendadores externos.
 */
export async function GET(request: Request) {
  if (!hasValidCronBearer(request)) {
    return NextResponse.json(
      { error: "GET exige header Authorization: Bearer <CRON_SECRET>." },
      { status: 401 }
    );
  }

  const summary = await runPriceCheckJob({
    triggerSource: "CRON",
    simulationMode: "REALISTIC_JITTER",
  });

  return NextResponse.json({ summary });
}
