import type { CSSProperties } from "react";
import { cn, getMarketplaceMeta } from "@/lib/utils";

/**
 * Retorna estilos inline com as cores hex oficiais documentadas de cada marketplace,
 * imune a purge do Tailwind JIT (corrige definitivamente a tag da Shopee/Amazon).
 */
export function getMarketplaceTagStyle(marketplace: string): CSSProperties {
  switch (marketplace) {
    case "MERCADO_LIVRE":
      return {
        backgroundColor: "#FFE600",
        color: "#2D3277",
        borderColor: "#E6CF00",
      };
    case "AMAZON":
      return {
        backgroundColor: "#146EB4",
        color: "#FFFFFF",
        borderColor: "#0F5A96",
      };
    case "SHOPEE":
      return {
        backgroundColor: "#EE4D2D",
        color: "#FFFFFF",
        borderColor: "#D0011B",
      };
    default:
      return {
        backgroundColor: "#F1F3F9",
        color: "#111318",
        borderColor: "#D1D5DB",
      };
  }
}

export function MarketplaceTag({
  marketplace,
  short = false,
  compact = false,
  className,
}: {
  marketplace: string;
  short?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const meta = getMarketplaceMeta(marketplace);
  const useShort = short || compact;
  return (
    <span
      style={getMarketplaceTagStyle(marketplace)}
      className={cn(
        "inline-flex items-center rounded-full border font-bold leading-tight whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.08)]",
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]",
        className
      )}
    >
      {useShort ? meta.shortLabel : meta.label}
    </span>
  );
}
