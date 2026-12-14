import { NextResponse, type NextRequest } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MAX_API_PAYLOAD_BYTES = 131_072; // 128 KB — mitiga DoS de parsing/memória (ex.: GHSA-mrhx-c7xc-m3w5)

const PUBLIC_CACHEABLE_PREFIXES = [
  "/login",
  "/register",
  "/forgot-password",
  "/u/",
  "/api/out/",
  "/api/health",
];

function isPublicRoute(pathname: string, method: string): boolean {
  if (pathname === "/api/coupons" && method === "GET") return true;
  return PUBLIC_CACHEABLE_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
}

function buildDynamicCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV !== "production";
  const scriptSrc = isDev
    ? `'self' 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`;

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

/**
 * Middleware de segurança de borda:
 * 1. Limite de tamanho de payload (128 KB -> HTTP 413) em mutações /api/*.
 * 2. Proteção CSRF explícita (Origin/Host) em mutações /api/* autenticadas por cookie.
 * 3. Geração de Nonce criptográfico por requisição para CSP estrita sem unsafe-inline/unsafe-eval em produção.
 * 4. Isolamento de cache (Cache-Control: private, no-store + Vary: Cookie) em rotas autenticadas (OWASP ASVS V8.2.1).
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Limite de payload + CSRF em mutações /api/*
  if (pathname.startsWith("/api/") && MUTATING_METHODS.has(request.method)) {
    const contentLength = Number.parseInt(
      request.headers.get("content-length") ?? "0",
      10
    );
    if (Number.isFinite(contentLength) && contentLength > MAX_API_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Payload excede o limite máximo permitido pela API (128 KB)." },
        { status: 413 }
      );
    }

    if (!pathname.startsWith("/api/webhooks/")) {
      const authHeader = request.headers.get("authorization") ?? "";
      const isCronBearer =
        pathname.startsWith("/api/cron/") && authHeader.startsWith("Bearer ");

      if (!isCronBearer) {
        const origin = request.headers.get("origin");
        const host = request.headers.get("host");

        if (origin && host) {
          try {
            const originHost = new URL(origin).host;
            if (originHost !== host) {
              return NextResponse.json(
                {
                  error:
                    "Requisição bloqueada pela proteção CSRF (Origin inválido).",
                },
                { status: 403 }
              );
            }
          } catch {
            return NextResponse.json(
              { error: "Header Origin malformado." },
              { status: 403 }
            );
          }
        }
      }
    }
  }

  // 2. Nonce dinâmico para CSP + Correlation ID
  const requestId = crypto.randomUUID();
  const nonce = btoa(requestId);
  const csp = buildDynamicCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("x-nonce", nonce);
  response.headers.set("x-request-id", requestId);
  response.headers.set("X-DNS-Prefetch-Control", "off");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");

  // 3. Bloqueio de cache compartilhado em páginas e APIs autenticadas
  if (!isPublicRoute(pathname, request.method)) {
    response.headers.set(
      "Cache-Control",
      "private, no-store, no-cache, must-revalidate, max-age=0"
    );
    response.headers.set("Pragma", "no-cache");
    response.headers.set("Vary", "Cookie");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|products/).*)",
  ],
};
