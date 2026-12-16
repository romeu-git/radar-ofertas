interface BucketEntry {
  timestamps: number[];
  lastSeenMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend: "memory" | "redis";
}

const MAX_MEMORY_BUCKETS = 10_000;
const REDIS_TIMEOUT_MS = 2500;

const globalRateStore = globalThis as unknown as {
  __radarRateBuckets?: Map<string, BucketEntry>;
};

const buckets =
  globalRateStore.__radarRateBuckets ?? new Map<string, BucketEntry>();
globalRateStore.__radarRateBuckets = buckets;

function pruneMemoryBucketsIfNeeded(nowMs: number, windowMs: number) {
  if (buckets.size <= MAX_MEMORY_BUCKETS) return;
  const cutoff = nowMs - Math.max(windowMs, 15 * 60 * 1000);
  for (const [k, entry] of buckets.entries()) {
    if (entry.lastSeenMs < cutoff) {
      buckets.delete(k);
    }
    if (buckets.size <= MAX_MEMORY_BUCKETS * 0.8) break;
  }
  // Eviction FIFO caso continue acima do teto (proteção contra memory exhaustion sob ataque de IPs aleatórios)
  while (buckets.size > MAX_MEMORY_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

export function getRateLimitBackendStatus(): "redis" | "memory" {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return redisUrl && redisToken ? "redis" : "memory";
}

/**
 * Rate limiter de janela deslizante em memória com teto limitado (máx. 10k chaves).
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  pruneMemoryBucketsIfNeeded(nowMs, windowMs);

  const cutoff = nowMs - windowMs;
  const entry = buckets.get(key) ?? { timestamps: [], lastSeenMs: nowMs };
  const valid = entry.timestamps.filter((ts) => ts > cutoff);

  if (valid.length >= maxRequests) {
    const oldest = valid[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    buckets.set(key, { timestamps: valid, lastSeenMs: nowMs });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      backend: "memory",
    };
  }

  valid.push(nowMs);
  buckets.set(key, { timestamps: valid, lastSeenMs: nowMs });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - valid.length),
    retryAfterSeconds: 0,
    backend: "memory",
  };
}

/**
 * Rate limiter distribuído pronto para produção multi-instância:
 * Usa Upstash Redis REST (com timeout de 2.5s) quando UPSTASH_REDIS_REST_URL + TOKEN
 * estiverem configurados; caso contrário, opera com fallback automático em memória.
 */
export async function checkRateLimitDistributed(
  key: string,
  maxRequests: number,
  windowMs: number,
  fetchImpl: typeof fetch = fetch
): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!redisUrl || !redisToken) {
    return checkRateLimit(key, maxRequests, windowMs);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REDIS_TIMEOUT_MS);

  try {
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
    const redisKey = `rl:${key}`;

    const pipelineRes = await fetchImpl(
      `${redisUrl.replace(/\/$/, "")}/pipeline`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", redisKey],
          ["EXPIRE", redisKey, windowSeconds, "NX"],
          ["TTL", redisKey],
        ]),
        cache: "no-store",
        signal: controller.signal,
      }
    );

    if (!pipelineRes.ok) {
      return checkRateLimit(key, maxRequests, windowMs);
    }

    const data = (await pipelineRes.json()) as Array<{ result?: number }>;
    const count = Number(data[0]?.result ?? 1);
    const ttl = Math.max(1, Number(data[2]?.result ?? windowSeconds));

    if (count > maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: ttl,
        backend: "redis",
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - count),
      retryAfterSeconds: 0,
      backend: "redis",
    };
  } catch {
    return checkRateLimit(key, maxRequests, windowMs);
  } finally {
    clearTimeout(timer);
  }
}

export function clearRateLimitKey(key: string): void {
  buckets.delete(key);
}

function extractFirstIp(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const first = headerValue.split(",")[0]?.trim();
  return first && first.length > 0 ? first : null;
}

/**
 * Extrai o IP real do cliente priorizando headers confiáveis de borda
 * (Vercel / Cloudflare / proxy reverso) antes de `x-forwarded-for`.
 */
export function getClientIp(request: Request): string {
  const headerPriority = [
    "x-vercel-forwarded-for",
    "cf-connecting-ip",
    "x-real-ip",
    "x-forwarded-for",
  ];

  for (const headerName of headerPriority) {
    const ip = extractFirstIp(request.headers.get(headerName));
    if (ip) return ip;
  }

  return "127.0.0.1";
}
