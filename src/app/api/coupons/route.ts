import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth/guards";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import { computeCouponSuccessRate } from "@/lib/intelligence/best-deal";
import { getEnvConfig } from "@/lib/env";
import { resolveAllowedCouponCorsOrigin } from "@/lib/security/cors";
import { validateMarketplaceAffiliateUrl } from "@/lib/security/url-safety";

const createCouponSchema = z.object({
  marketplace: z.enum(["MERCADO_LIVRE", "AMAZON", "SHOPEE"]),
  code: z
    .string()
    .trim()
    .min(3, "Código deve ter ao menos 3 caracteres")
    .max(40),
  title: z.string().trim().min(3, "Informe um título para o cupom").max(140),
  description: z.string().trim().max(300).optional(),
  category: z.string().trim().default("GERAL"),
  discountType: z.enum(["PERCENT", "FIXED"]).default("PERCENT"),
  discountValue: z.number().int().positive("Valor do desconto deve ser positivo"),
  minOrderReais: z.number().min(0).default(0),
  maxDiscountReais: z.number().positive().nullable().optional(),
  affiliateLandingUrl: z.string().trim().url().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  isVerified: z.boolean().default(true),
});

function buildDefaultMarketplaceAffiliateUrl(marketplace: string): string {
  const aff = getEnvConfig().affiliates;
  if (marketplace === "AMAZON") {
    return `https://www.amazon.com.br/gp/goldbox?tag=${encodeURIComponent(aff.amazonTag)}`;
  }
  if (marketplace === "MERCADO_LIVRE") {
    return `https://www.mercadolivre.com.br/cupons?matt_tool=${encodeURIComponent(aff.mercadoLivreMattTool)}&matt_word=${encodeURIComponent(aff.mercadoLivreMattWord)}`;
  }
  return `https://shopee.com.br/m/cupom-de-desconto?af_siteid=0&pid=affiliates&c=${encodeURIComponent(aff.shopeeAffiliateId)}&sub_id=${encodeURIComponent(aff.shopeeSubId)}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const marketplace = searchParams.get("marketplace");
  const category = searchParams.get("category");
  const query = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const includeInactive = searchParams.get("all") === "true";

  const coupons = await prisma.coupon.findMany({
    where: {
      ...(includeInactive ? {} : { isActive: true }),
      ...(marketplace && marketplace !== "ALL" ? { marketplace } : {}),
      ...(category && category !== "ALL" ? { category } : {}),
    },
    orderBy: [{ isVerified: "desc" }, { workedCount: "desc" }, { createdAt: "desc" }],
    take: 100,
  });

  const filtered = coupons
    .filter((c) => {
      if (!query) return true;
      return (
        c.code.toLowerCase().includes(query) ||
        c.title.toLowerCase().includes(query) ||
        (c.description?.toLowerCase().includes(query) ?? false)
      );
    })
    .map((c) => ({
      ...c,
      successRatePercent: computeCouponSuccessRate(c.workedCount, c.failedCount),
      resolvedAffiliateUrl:
        c.affiliateLandingUrl || buildDefaultMarketplaceAffiliateUrl(c.marketplace),
    }));

  const allowedOrigin = resolveAllowedCouponCorsOrigin(
    request.headers.get("origin")
  );

  return NextResponse.json(
    { coupons: filtered },
    {
      headers: allowedOrigin
        ? {
            "Access-Control-Allow-Origin": allowedOrigin,
            Vary: "Origin",
          }
        : { Vary: "Origin" },
    }
  );
}

export async function OPTIONS(request: Request) {
  const allowedOrigin = resolveAllowedCouponCorsOrigin(
    request.headers.get("origin")
  );
  if (!allowedOrigin) {
    return new NextResponse(null, { status: 403 });
  }
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    },
  });
}

export async function POST(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = createCouponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados do cupom inválidos." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const normalizedCode = data.code.toUpperCase().replace(/\s+/g, "");

  let affiliateLandingUrl: string | null = data.affiliateLandingUrl ?? null;
  if (affiliateLandingUrl) {
    const safeCheck = validateMarketplaceAffiliateUrl(affiliateLandingUrl);
    if (!safeCheck.valid) {
      return NextResponse.json({ error: safeCheck.reason }, { status: 400 });
    }
    try {
      affiliateLandingUrl = rewriteToAffiliateUrl(affiliateLandingUrl).affiliateUrl;
    } catch {
      // Links de página de campanha/cupons podem não ter /dp/ ou /MLB- — mantém URL validada
    }
  }

  const coupon = await prisma.coupon.upsert({
    where: {
      marketplace_code: {
        marketplace: data.marketplace,
        code: normalizedCode,
      },
    },
    update: {
      title: data.title,
      description: data.description ?? null,
      category: data.category.toUpperCase(),
      discountType: data.discountType,
      discountValue:
        data.discountType === "FIXED"
          ? data.discountValue * 100
          : Math.min(90, data.discountValue),
      minOrderCents: Math.round(data.minOrderReais * 100),
      maxDiscountCents: data.maxDiscountReais
        ? Math.round(data.maxDiscountReais * 100)
        : null,
      affiliateLandingUrl,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      isVerified: data.isVerified,
      isActive: true,
    },
    create: {
      marketplace: data.marketplace,
      code: normalizedCode,
      title: data.title,
      description: data.description ?? null,
      category: data.category.toUpperCase(),
      discountType: data.discountType,
      discountValue:
        data.discountType === "FIXED"
          ? data.discountValue * 100
          : Math.min(90, data.discountValue),
      minOrderCents: Math.round(data.minOrderReais * 100),
      maxDiscountCents: data.maxDiscountReais
        ? Math.round(data.maxDiscountReais * 100)
        : null,
      affiliateLandingUrl,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      isVerified: data.isVerified,
      isActive: true,
    },
  });

  return NextResponse.json({ coupon }, { status: 201 });
}
