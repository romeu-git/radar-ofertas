export type PlanTier = "FREE" | "PRO" | "AGENCY";

export interface PlanEntitlements {
  tier: PlanTier;
  label: string;
  priceMonthlyBRL: number;
  maxMonitors: number;
  maxWishlists: number;
  allowWhatsAppAlerts: boolean;
  allowCrossMarketplaceComparator: boolean;
  allowGroupBroadcastHub: boolean;
  minCheckIntervalMinutes: number;
}

export const PLAN_CATALOG: Record<PlanTier, PlanEntitlements> = {
  FREE: {
    tier: "FREE",
    label: "Gratuito",
    priceMonthlyBRL: 0,
    maxMonitors: 5,
    maxWishlists: 2,
    allowWhatsAppAlerts: false,
    allowCrossMarketplaceComparator: true,
    allowGroupBroadcastHub: false,
    minCheckIntervalMinutes: 180,
  },
  PRO: {
    tier: "PRO",
    label: "Pro Caçador",
    priceMonthlyBRL: 29,
    maxMonitors: 50,
    maxWishlists: 20,
    allowWhatsAppAlerts: true,
    allowCrossMarketplaceComparator: true,
    allowGroupBroadcastHub: false,
    minCheckIntervalMinutes: 30,
  },
  AGENCY: {
    tier: "AGENCY",
    label: "Afiliado Pro / Grupos",
    priceMonthlyBRL: 97,
    maxMonitors: 500,
    maxWishlists: 100,
    allowWhatsAppAlerts: true,
    allowCrossMarketplaceComparator: true,
    allowGroupBroadcastHub: true,
    minCheckIntervalMinutes: 10,
  },
};

export function getPlanEntitlements(
  plan: string | null | undefined,
  role?: string | null
): PlanEntitlements {
  if (role === "ADMIN") {
    return PLAN_CATALOG.AGENCY;
  }
  if (plan === "PRO" || plan === "AGENCY") {
    return PLAN_CATALOG[plan];
  }
  return PLAN_CATALOG.FREE;
}
