import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import { getRateLimitBackendStatus } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Healthcheck operacional para Kubernetes / Docker / Vercel / Uptime Monitors.
 * Verifica conectividade real com o banco sem expor credenciais, URLs internas ou PII.
 */
export async function GET() {
  const startedAt = Date.now();
  const env = getEnvConfig();
  const dbEngine = env.databaseUrl.startsWith("postgresql")
    ? "postgresql"
    : "sqlite";

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        dbEngine,
        rateLimiter: getRateLimitBackendStatus(),
        scraperMode: env.useMockScrapers ? "mock" : "live",
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        database: "disconnected",
        dbEngine,
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  }
}
