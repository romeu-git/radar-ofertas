import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import {
  readMaterializedIntelligence,
  recomputeProductIntelligence,
} from "@/lib/intelligence/materialize";
import { isValidProductIconId } from "@/lib/products/product-icons";
import { recordAuditLog } from "@/lib/security/audit";
import { getClientIp } from "@/lib/security/rate-limit";

const patchProductSchema = z.object({
  currentPriceReais: z
    .number()
    .positive("Informe um preço maior que zero")
    .optional(),
  originalPriceReais: z.number().positive().nullable().optional(),
  title: z.string().trim().min(3).max(180).optional(),
  customIcon: z.string().trim().max(40).nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const windowStart = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      snapshots: {
        where: { checkedAt: { gte: windowStart } },
        orderBy: { checkedAt: "asc" },
        take: 365,
      },
      monitors: {
        where: { userId: user.userId },
      },
    },
  });

  if (!product) {
    return NextResponse.json(
      { error: "Produto não encontrado." },
      { status: 404 }
    );
  }

  const intelligence = readMaterializedIntelligence(product);
  const affiliate = rewriteToAffiliateUrl(product.canonicalUrl);

  return NextResponse.json({
    product,
    monitor: product.monitors[0] ?? null,
    intelligence,
    affiliate,
  });
}

/**
 * Atualização de produto com controle estrito de autorização (OWASP API5:2023):
 * - Alterar preço global ou título do catálogo compartilhado exige role ADMIN.
 * - Escolher ícone personalizado (`customIcon`) exige ser ADMIN ou monitorar ativamente o produto.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) {
    return NextResponse.json(
      { error: "Produto não encontrado." },
      { status: 404 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = patchProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const { currentPriceReais, originalPriceReais, title, customIcon } =
    parsed.data;

  const isGlobalCatalogMutation =
    currentPriceReais !== undefined ||
    originalPriceReais !== undefined ||
    title !== undefined;

  if (isGlobalCatalogMutation && user.role !== "ADMIN") {
    await recordAuditLog({
      userId: user.userId,
      action: "PRODUCT_TAMPER_BLOCKED",
      resource: `product:${id}`,
      ipAddress: getClientIp(request),
      metadata: { attemptedFields: Object.keys(parsed.data) },
    });
    return NextResponse.json(
      {
        error:
          "Apenas administradores podem calibrar o preço ou alterar o título de produtos no catálogo compartilhado.",
      },
      { status: 403 }
    );
  }

  if (customIcon !== undefined) {
    if (customIcon !== null && !isValidProductIconId(customIcon)) {
      return NextResponse.json(
        { error: "Ícone selecionado não é permitido." },
        { status: 400 }
      );
    }

    if (user.role !== "ADMIN") {
      const ownsMonitor = await prisma.priceMonitor.findUnique({
        where: {
          userId_productId: {
            userId: user.userId,
            productId: id,
          },
        },
        select: { id: true },
      });
      if (!ownsMonitor) {
        return NextResponse.json(
          {
            error:
              "Você só pode personalizar ícones de produtos que você monitora.",
          },
          { status: 403 }
        );
      }
    }
  }

  if (
    currentPriceReais === undefined &&
    title === undefined &&
    customIcon === undefined
  ) {
    return NextResponse.json(
      { error: "Informe ao menos um campo para atualizar." },
      { status: 400 }
    );
  }

  const isPriceUpdate = currentPriceReais !== undefined;
  const priceCents = isPriceUpdate ? Math.round(currentPriceReais * 100) : null;
  const originalPriceCents =
    originalPriceReais !== undefined
      ? originalPriceReais === null
        ? null
        : Math.round(originalPriceReais * 100)
      : undefined;

  const updated = await prisma.product.update({
    where: { id },
    data: {
      ...(title ? { title } : {}),
      ...(customIcon !== undefined ? { customIcon } : {}),
      ...(isPriceUpdate && priceCents !== null
        ? {
            currentPriceCents: priceCents,
            ...(originalPriceCents !== undefined ? { originalPriceCents } : {}),
            priceSource: "MANUAL",
            lastCheckedAt: new Date(),
          }
        : {}),
    },
  });

  let intelligence = readMaterializedIntelligence(updated);

  if (isPriceUpdate && priceCents !== null) {
    await prisma.priceSnapshot.create({
      data: {
        productId: id,
        priceCents,
        originalPriceCents: originalPriceCents ?? null,
        inStock: updated.inStock,
        sellerName: updated.sellerName,
        checkedAt: new Date(),
      },
    });
    intelligence = await recomputeProductIntelligence(id);
    await recordAuditLog({
      userId: user.userId,
      action: "PRODUCT_PRICE_CALIBRATED",
      resource: `product:${id}`,
      ipAddress: getClientIp(request),
      metadata: { priceCents },
    });
  }

  return NextResponse.json({ product: updated, intelligence });
}
