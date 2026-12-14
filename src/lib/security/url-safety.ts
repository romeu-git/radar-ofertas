const ALLOWED_MARKETPLACE_HOSTS = [
  "mercadolivre.com.br",
  "mercadolibre.com",
  "mercadolibre.com.br",
  "meli.la",
  "amazon.com.br",
  "amzn.to",
  "a.co",
  "shopee.com.br",
  "shope.ee",
  "br.shp.ee",
];

function hostMatchesDomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * Proteção anti-open-redirect: garante HTTPS e allowlist estrita dos marketplaces suportados
 * para URLs de destino em cupons e redirecionamentos de afiliado.
 */
export function validateMarketplaceAffiliateUrl(rawUrl: string): {
  valid: boolean;
  reason?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: "URL de destino do cupom inválida." };
  }

  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      reason: "A URL de destino do cupom deve usar protocolo HTTPS.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const isAllowed = ALLOWED_MARKETPLACE_HOSTS.some((domain) =>
    hostMatchesDomain(host, domain)
  );

  if (!isAllowed) {
    return {
      valid: false,
      reason:
        "Domínio não permitido (proteção anti-open-redirect). Use apenas URLs oficiais do Mercado Livre, Amazon Brasil ou Shopee.",
    };
  }

  return { valid: true };
}
