const SESSION_COOKIE_KEY = "radar_ofertas_session=";

export interface CsrfValidationResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Validação CSRF Edge-safe para requisições mutáveis em `/api/*`:
 * - Isenta `/api/webhooks/*` (autenticados por assinatura HMAC própria);
 * - Isenta `/api/cron/*` com header `Authorization: Bearer ...` sem cookie de sessão;
 * - Bloqueia qualquer `Sec-Fetch-Site` diferente de `same-origin` quando presente;
 * - Quando `Origin` está presente, exige correspondência exata com `Host`;
 * - Quando `Origin` está ausente, exige `Referer` do mesmo `Host` ou `Sec-Fetch-Site: same-origin`
 *   (bloqueando requisições mutáveis sem contexto confiável de origem).
 */
export function validateCsrfProtection(
  headers: Headers,
  pathname: string,
  fallbackHost?: string
): CsrfValidationResult {
  if (pathname.startsWith("/api/webhooks/")) {
    return { allowed: true };
  }

  const authHeader = headers.get("authorization") ?? "";
  const cookieHeader = headers.get("cookie") ?? "";
  const hasSessionCookie = cookieHeader.includes(SESSION_COOKIE_KEY);

  if (
    pathname.startsWith("/api/cron/") &&
    authHeader.startsWith("Bearer ") &&
    !hasSessionCookie
  ) {
    return { allowed: true };
  }

  const host = (headers.get("host") ?? fallbackHost ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase();

  const secFetchSite = headers.get("sec-fetch-site")?.trim().toLowerCase() ?? null;
  if (secFetchSite && secFetchSite !== "same-origin") {
    return {
      allowed: false,
      reason: "Requisição bloqueada pela proteção CSRF (Sec-Fetch-Site inválido).",
    };
  }

  const origin = headers.get("origin")?.trim() ?? null;
  if (origin !== null) {
    if (!host || origin.toLowerCase() === "null") {
      return {
        allowed: false,
        reason: "Requisição bloqueada pela proteção CSRF (Origin inválido).",
      };
    }

    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost !== host) {
        return {
          allowed: false,
          reason: "Requisição bloqueada pela proteção CSRF (Origin inválido).",
        };
      }
      return { allowed: true };
    } catch {
      return {
        allowed: false,
        reason: "Header Origin malformado.",
      };
    }
  }

  // Origin ausente: exigir Referer do mesmo Host ou Sec-Fetch-Site: same-origin
  const referer = headers.get("referer")?.trim() ?? null;
  if (referer !== null) {
    if (!host) {
      return {
        allowed: false,
        reason: "Requisição bloqueada pela proteção CSRF (Host ausente).",
      };
    }

    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (refererHost !== host) {
        return {
          allowed: false,
          reason: "Requisição bloqueada pela proteção CSRF (Referer inválido).",
        };
      }
      return { allowed: true };
    } catch {
      return {
        allowed: false,
        reason: "Header Referer malformado.",
      };
    }
  }

  if (secFetchSite === "same-origin") {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason:
      "Requisição bloqueada pela proteção CSRF (headers de origem ausentes).",
  };
}
