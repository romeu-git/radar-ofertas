import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { MarketplaceId } from "@/lib/marketplaces/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBRL(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || Number.isNaN(cents)) {
    return "—";
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function parseBRLToCents(
  value: string | number | null | undefined
): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return null;
    return Math.round(value * 100);
  }
  const cleaned = value
    .replace(/R\$/gi, "")
    .replace(/\s+/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}

export function formatPercent(
  value: number | null | undefined,
  showSign = false
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const sign = showSign && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1).replace(".", ",")}%`;
}

export function formatDateTimeBR(
  date: Date | string | null | undefined
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatShortDateBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  }).format(d);
}

/**
 * Formata data/hora relativa amigável em português brasileiro para `lastCheckedAt`.
 * Ex.: "agora mesmo", "há 8 min", "há 3 h", "há 2 dias".
 */
export function formatRelativeTimeBR(
  date: Date | string | null | undefined,
  nowMs: number = Date.now()
): string {
  if (!date) return "sem verificação";
  const d = typeof date === "string" ? new Date(date) : date;
  const diffMs = Math.max(0, nowMs - d.getTime());
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "agora mesmo";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "há 1 dia";
  if (diffDays < 30) return `há ${diffDays} dias`;
  return formatShortDateBR(d);
}

export interface MarketplaceBrandTheme {
  label: string;
  shortLabel: string;
  /** Hex primário oficial da marca */
  primaryHex: string;
  /** Hex secundário oficial (wordmark / contraste) */
  secondaryHex: string;
  /** Hex terciário / ação UI oficial */
  actionHex: string;
  /** Fundo suave derivado da documentação da marca */
  tintHex: string;
  /** Classe pronta para a tag do marketplace em todas as páginas */
  badgeClass: string;
  /** Cor usada em gráficos / pontos indicadores */
  accentColor: string;
}

/**
 * Paletas oficiais documentadas de cada marketplace:
 * - Mercado Livre: #FFE600 (Yellow), #2D3277 (Deep Navy), #3483FA (UI Blue)
 * - Amazon Brasil: #FF9900 (Amazon Orange), #232F3E (Squid Ink), #146EB4 (Prime Blue)
 * - Shopee: #EE4D2D (Shopee Orange), #D0011B (Shopee Mall Red), #FF7337 (Light Orange), #FFEBE6 (Blush Tint)
 */
export const MARKETPLACE_META: Record<MarketplaceId, MarketplaceBrandTheme> = {
  MERCADO_LIVRE: {
    label: "Mercado Livre",
    shortLabel: "ML",
    primaryHex: "#FFE600",
    secondaryHex: "#2D3277",
    actionHex: "#3483FA",
    tintHex: "#FFFBE0",
    badgeClass:
      "bg-[#FFE600] text-[#2D3277] border-[#E6CF00] font-bold shadow-[0_1px_1px_rgba(45,50,119,0.12)]",
    accentColor: "#2D3277",
  },
  AMAZON: {
    label: "Amazon Brasil",
    shortLabel: "Amazon",
    primaryHex: "#146EB4",
    secondaryHex: "#232F3E",
    actionHex: "#0F5A96",
    tintHex: "#EBF5FF",
    badgeClass:
      "bg-[#146EB4] text-white border-[#0F5A96] font-bold shadow-[0_1px_1px_rgba(20,110,180,0.2)]",
    accentColor: "#146EB4",
  },
  SHOPEE: {
    label: "Shopee",
    shortLabel: "Shopee",
    primaryHex: "#EE4D2D",
    secondaryHex: "#D0011B",
    actionHex: "#FF7337",
    tintHex: "#FFEBE6",
    badgeClass:
      "bg-[#EE4D2D] text-white border-[#D0011B] font-bold shadow-[0_1px_1px_rgba(238,77,45,0.2)]",
    accentColor: "#EE4D2D",
  },
};

export function getMarketplaceMeta(marketplace: string): MarketplaceBrandTheme {
  return (
    MARKETPLACE_META[marketplace as MarketplaceId] ?? {
      label: marketplace,
      shortLabel: marketplace,
      primaryHex: "#4B5563",
      secondaryHex: "#111318",
      actionHex: "#1D4ED8",
      tintHex: "#F1F3F9",
      badgeClass: "bg-[#F1F3F9] text-[#111318] border-[#D1D5DB] font-semibold",
      accentColor: "#4B5563",
    }
  );
}
