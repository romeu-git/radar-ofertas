import { UnsupportedMarketplaceUrlError } from "@/lib/marketplaces/url-parser";
import { validateMarketplaceAffiliateUrl } from "@/lib/security/url-safety";

const SHORTENER_HOSTS = new Set([
  "amzn.to",
  "a.co",
  "shope.ee",
  "br.shp.ee",
  "meli.la",
]);

const MAX_HOPS = 4;
const TIMEOUT_MS = 4000;

export function isShortMarketplaceUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === "https:" &&
      SHORTENER_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export interface ShortLinkResolutionResult {
  originalUrl: string;
  resolvedUrl: string;
  expanded: boolean;
  hops: number;
}

/**
 * Resolvedor seguro de links encurtados dos marketplaces (amzn.to, a.co, shope.ee, br.shp.ee, meli.la).
 * Blindagem anti-SSRF:
 * - Só dispara requisições para domínios na allowlist de encurtadores oficiais;
 * - Segue redirecionamentos manualmente (redirect: "manual", máx. 4 saltos);
 * - Valida CADA salto via validateMarketplaceAffiliateUrl (exige HTTPS + domínio oficial);
 * - Timeout estrito de 4s para não travar workers.
 */
export async function resolveShortMarketplaceUrl(
  rawUrl: string,
  fetchImpl: typeof fetch = fetch
): Promise<ShortLinkResolutionResult> {
  const trimmed = rawUrl.trim();
  if (!isShortMarketplaceUrl(trimmed)) {
    return {
      originalUrl: trimmed,
      resolvedUrl: trimmed,
      expanded: false,
      hops: 0,
    };
  }

  let currentUrl = trimmed;
  let hops = 0;

  for (let i = 0; i < MAX_HOPS; i++) {
    const safety = validateMarketplaceAffiliateUrl(currentUrl);
    if (!safety.valid) {
      throw new UnsupportedMarketplaceUrlError(
        "Redirecionamento bloqueado pela proteção anti-SSRF (destino fora dos marketplaces oficiais)."
      );
    }

    let response: Response;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        response = await fetchImpl(currentUrl, {
          method: "HEAD",
          redirect: "manual",
          signal: controller.signal,
          headers: {
            "User-Agent": "RadarDeOfertasLinkResolver/1.0",
          },
        });
        if (response.status === 405 || response.status === 403) {
          response = await fetchImpl(currentUrl, {
            method: "GET",
            redirect: "manual",
            signal: controller.signal,
            headers: {
              "User-Agent": "RadarDeOfertasLinkResolver/1.0",
            },
          });
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      throw new UnsupportedMarketplaceUrlError(
        "Não foi possível expandir o link encurtado automaticamente (sem rede ou timeout). Abra o link no navegador e cole a URL completa do produto."
      );
    }

    const location = response.headers.get("location");
    if (
      response.status >= 300 &&
      response.status < 400 &&
      location &&
      location.trim().length > 0
    ) {
      let nextUrl: string;
      try {
        nextUrl = new URL(location, currentUrl).toString();
      } catch {
        throw new UnsupportedMarketplaceUrlError(
          "Link encurtado retornou destino inválido."
        );
      }

      const nextSafety = validateMarketplaceAffiliateUrl(nextUrl);
      if (!nextSafety.valid) {
        throw new UnsupportedMarketplaceUrlError(
          "Link encurtado apontou para domínio não oficial (bloqueado por segurança)."
        );
      }

      currentUrl = nextUrl;
      hops += 1;

      // Se já saiu do domínio encurtador e chegou ao marketplace final, encerra
      if (!isShortMarketplaceUrl(currentUrl)) {
        break;
      }
    } else {
      break;
    }
  }

  return {
    originalUrl: trimmed,
    resolvedUrl: currentUrl,
    expanded: hops > 0 && currentUrl !== trimmed,
    hops,
  };
}
