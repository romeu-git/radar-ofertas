/**
 * Resolve CORS seguro para endpoints consumidos pela extensão Chrome/Edge (/api/coupons).
 * Em produção, aceita apenas a própria origem do app ou o CHROME_EXTENSION_ID oficial configurado.
 */
export function resolveAllowedCouponCorsOrigin(
  requestOrigin: string | null,
  options?: {
    appUrl?: string;
    chromeExtensionId?: string;
    nodeEnv?: string;
  }
): string | null {
  if (!requestOrigin) return null;

  const appUrl =
    options?.appUrl ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000";
  const extId = (
    options?.chromeExtensionId ??
    process.env.CHROME_EXTENSION_ID ??
    ""
  ).trim();
  const isProd = (options?.nodeEnv ?? process.env.NODE_ENV) === "production";

  const allowedExact = new Set<string>([
    appUrl.replace(/\/$/, ""),
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ]);

  if (extId) {
    allowedExact.add(`chrome-extension://${extId}`);
  }

  if (allowedExact.has(requestOrigin)) {
    return requestOrigin;
  }

  // Em desenvolvimento local sem ID publicado, permite extensões Chrome/Edge unpacked
  if (!isProd && !extId && requestOrigin.startsWith("chrome-extension://")) {
    return requestOrigin;
  }

  return null;
}
