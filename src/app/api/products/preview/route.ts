import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import { resolveAdapterForUrl } from "@/lib/marketplaces/registry";
import { resolveShortMarketplaceUrl } from "@/lib/marketplaces/short-link-resolver";
import { UnsupportedMarketplaceUrlError } from "@/lib/marketplaces/url-parser";
import { previewUrlSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { error } = await requireApiUser();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = previewUrlSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "URL inválida." },
        { status: 400 }
      );
    }

    const shortResolution = await resolveShortMarketplaceUrl(parsed.data.url);
    const { normalized, adapter } = resolveAdapterForUrl(
      shortResolution.resolvedUrl
    );
    const metadata = await adapter.fetchProduct(normalized);
    const affiliate = rewriteToAffiliateUrl(normalized.canonicalUrl);

    return NextResponse.json({
      normalized,
      metadata,
      affiliate,
      expandedFromShortUrl: shortResolution.expanded,
      isMockAdapter: adapter.isMock,
    });
  } catch (err) {
    if (err instanceof UnsupportedMarketplaceUrlError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível analisar a URL informada.",
      },
      { status: 400 }
    );
  }
}
