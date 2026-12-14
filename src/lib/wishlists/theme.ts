import { z } from "zod";

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Cor deve estar no formato hexadecimal (#RRGGBB).");

/**
 * Validação anti-XSS / anti-CSS-injection para URL de imagem de fundo da vitrine:
 * aceita apenas assets internos `/backgrounds/...` ou URLs `https://` sem aspas/parênteses/espaços de controle.
 */
export function isSafeWishlistBackgroundUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/[\s"'()\\<>]/.test(trimmed)) return false;

  if (trimmed.startsWith("/backgrounds/")) {
    return /^\/backgrounds\/[a-z0-9-]+\.(svg|png|jpg|jpeg|webp)$/i.test(trimmed);
  }

  if (trimmed.startsWith("/api/uploads/wishlists/")) {
    return /^\/api\/uploads\/wishlists\/[a-f0-9-]{36}\.(png|jpg|webp)$/.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const backgroundImageUrlSchema = z
  .string()
  .trim()
  .max(500, "URL da imagem muito longa.")
  .refine(isSafeWishlistBackgroundUrl, {
    message:
      "Use uma imagem HTTPS válida (sem espaços ou caracteres especiais) ou um fundo pronto.",
  })
  .optional()
  .nullable();

export const BANNER_STYLE_PRESETS = [
  { id: "gradient", label: "Degradê", description: "Transição suave em dois tons" },
  { id: "solid", label: "Sólido", description: "Bloco limpo de cor única" },
  { id: "glass", label: "Vidro Fosco", description: "Efeito translúcido Atmospheric Glass" },
  { id: "bordered", label: "Editorial", description: "Fundo leve com borda marcante" },
  { id: "minimal", label: "Minimalista", description: "Faixa sutil com acento lateral" },
] as const;

export type BannerStylePreset = (typeof BANNER_STYLE_PRESETS)[number]["id"];

export const CARD_RADIUS_PRESETS = [
  { id: "none", label: "Reto", px: "0px", radiusClass: "rounded-none" },
  { id: "sm", label: "Sutil", px: "8px", radiusClass: "rounded-lg" },
  { id: "md", label: "Suave", px: "14px", radiusClass: "rounded-xl" },
  { id: "xl", label: "Arredondado", px: "20px", radiusClass: "rounded-2xl" },
  { id: "2xl", label: "Cápsula", px: "28px", radiusClass: "rounded-[28px]" },
] as const;

export type CardRadiusPreset = (typeof CARD_RADIUS_PRESETS)[number]["id"];

export const BACKGROUND_IMAGE_PRESETS = [
  { id: "none", label: "Sem imagem", url: "" },
  { id: "pastel-aurora", label: "Aurora Pastel", url: "/backgrounds/pastel-aurora.svg" },
  { id: "warm-silk", label: "Seda Neutra", url: "/backgrounds/warm-silk.svg" },
  { id: "midnight-mesh", label: "Noite Estelar", url: "/backgrounds/midnight-mesh.svg" },
] as const;

export const wishlistThemeSchema = z.object({
  presetId: z.string().max(40).optional(),
  pageBg: hexColorSchema,
  bannerBg: hexColorSchema,
  bannerBgSecondary: hexColorSchema.optional(),
  bannerStyle: z
    .enum(["solid", "gradient", "glass", "bordered", "minimal"])
    .default("gradient"),
  cardBg: hexColorSchema,
  cardBorder: hexColorSchema,
  accentColor: hexColorSchema,
  layout: z.enum(["grid", "compact", "list"]).default("grid"),
  cardRadius: z.enum(["none", "sm", "md", "xl", "2xl"]).default("xl"),
  backgroundImageUrl: backgroundImageUrlSchema,
});

export type WishlistTheme = z.infer<typeof wishlistThemeSchema>;

export interface WishlistThemePreset {
  id: string;
  name: string;
  tagline: string;
  theme: WishlistTheme;
}

export const DEFAULT_WISHLIST_THEME: WishlistTheme = {
  presetId: "pastel-glass",
  pageBg: "#F6F4F0",
  bannerBg: "#2B3040",
  bannerBgSecondary: "#5B5FC7",
  bannerStyle: "glass",
  cardBg: "#FFFFFF",
  cardBorder: "#E5E2DC",
  accentColor: "#5B5FC7",
  layout: "grid",
  cardRadius: "xl",
  backgroundImageUrl: "/backgrounds/pastel-aurora.svg",
};

export const WISHLIST_THEME_PRESETS: WishlistThemePreset[] = [
  {
    id: "pastel-glass",
    name: "Atmospheric Glass Pastel",
    tagline: "Vidro fosco suave com gradiente pastel e neutros quentes",
    theme: DEFAULT_WISHLIST_THEME,
  },
  {
    id: "lavender-rose",
    name: "Lavanda & Rosé",
    tagline: "Elegante e delicado para beleza, casa e lifestyle",
    theme: {
      presetId: "lavender-rose",
      pageBg: "#FBF7FA",
      bannerBg: "#6D4C7D",
      bannerBgSecondary: "#C08497",
      bannerStyle: "gradient",
      cardBg: "#FFFFFF",
      cardBorder: "#EEDCE8",
      accentColor: "#9D5C8C",
      layout: "grid",
      cardRadius: "2xl",
      backgroundImageUrl: "/backgrounds/warm-silk.svg",
    },
  },
  {
    id: "sage-minimal",
    name: "Menta & Sálvia Minimal",
    tagline: "Calmo, orgânico e direto para ofertas do dia a dia",
    theme: {
      presetId: "sage-minimal",
      pageBg: "#F3F6F3",
      bannerBg: "#2E473B",
      bannerBgSecondary: "#4F7765",
      bannerStyle: "minimal",
      cardBg: "#FFFFFF",
      cardBorder: "#DCE6DE",
      accentColor: "#3D6B55",
      layout: "grid",
      cardRadius: "md",
      backgroundImageUrl: null,
    },
  },
  {
    id: "peach-cream",
    name: "Pêssego & Creme",
    tagline: "Acolhedor com destaque editorial para recomendações pessoais",
    theme: {
      presetId: "peach-cream",
      pageBg: "#FCF6F0",
      bannerBg: "#B85C38",
      bannerBgSecondary: "#E09F7D",
      bannerStyle: "bordered",
      cardBg: "#FFFFFF",
      cardBorder: "#F0DFD0",
      accentColor: "#C86442",
      layout: "grid",
      cardRadius: "xl",
      backgroundImageUrl: "/backgrounds/warm-silk.svg",
    },
  },
  {
    id: "graphite-coral",
    name: "Graphite & Solar Coral",
    tagline: "Editorial de alto contraste e conversão",
    theme: {
      presetId: "graphite-coral",
      pageBg: "#F8F9FC",
      bannerBg: "#111318",
      bannerBgSecondary: "#272C38",
      bannerStyle: "gradient",
      cardBg: "#FFFFFF",
      cardBorder: "#E2E6EE",
      accentColor: "#D9381E",
      layout: "grid",
      cardRadius: "xl",
      backgroundImageUrl: null,
    },
  },
  {
    id: "midnight-cobalt",
    name: "Noite Tech & Azul",
    tagline: "Fundo escuro para público gamer, hardware e periféricos",
    theme: {
      presetId: "midnight-cobalt",
      pageBg: "#0F172A",
      bannerBg: "#1E293B",
      bannerBgSecondary: "#146EB4",
      bannerStyle: "glass",
      cardBg: "#1E293B",
      cardBorder: "#334155",
      accentColor: "#38BDF8",
      layout: "grid",
      cardRadius: "2xl",
      backgroundImageUrl: "/backgrounds/midnight-mesh.svg",
    },
  },
  {
    id: "emerald-fintech",
    name: "Esmeralda Economia",
    tagline: "Destaque de economia real e confiança",
    theme: {
      presetId: "emerald-fintech",
      pageBg: "#F3FAF7",
      bannerBg: "#064E3B",
      bannerBgSecondary: "#047857",
      bannerStyle: "gradient",
      cardBg: "#FFFFFF",
      cardBorder: "#D1FAE5",
      accentColor: "#047857",
      layout: "grid",
      cardRadius: "xl",
      backgroundImageUrl: null,
    },
  },
  {
    id: "warm-editorial",
    name: "Areia Editorial",
    tagline: "Limpo e sofisticado para casa, livros e lifestyle",
    theme: {
      presetId: "warm-editorial",
      pageBg: "#FAF8F5",
      bannerBg: "#292524",
      bannerBgSecondary: "#44403C",
      bannerStyle: "solid",
      cardBg: "#FFFFFF",
      cardBorder: "#E7E5E4",
      accentColor: "#B45309",
      layout: "grid",
      cardRadius: "sm",
      backgroundImageUrl: null,
    },
  },
  {
    id: "ml-energy",
    name: "Energia Ofertas",
    tagline: "Contraste alto inspirado em vitrines promocionais",
    theme: {
      presetId: "ml-energy",
      pageBg: "#FFFDF2",
      bannerBg: "#2D3277",
      bannerBgSecondary: "#3483FA",
      bannerStyle: "gradient",
      cardBg: "#FFFFFF",
      cardBorder: "#E5E7EB",
      accentColor: "#2D3277",
      layout: "compact",
      cardRadius: "xl",
      backgroundImageUrl: null,
    },
  },
  {
    id: "minimal-list",
    name: "Lista Rápida Mobile",
    tagline: "Cards horizontais otimizados para links de bio e WhatsApp",
    theme: {
      presetId: "minimal-list",
      pageBg: "#F8FAFC",
      bannerBg: "#111827",
      bannerBgSecondary: "#374151",
      bannerStyle: "solid",
      cardBg: "#FFFFFF",
      cardBorder: "#E2E8F0",
      accentColor: "#EE4D2D",
      layout: "list",
      cardRadius: "xl",
      backgroundImageUrl: null,
    },
  },
];

export function parseWishlistTheme(rawJson: string | null | undefined): WishlistTheme {
  if (!rawJson) return DEFAULT_WISHLIST_THEME;
  try {
    const parsed = wishlistThemeSchema.safeParse(JSON.parse(rawJson));
    if (parsed.success) return parsed.data;
  } catch {
    // fallback seguro
  }
  return DEFAULT_WISHLIST_THEME;
}

export function getCardRadiusClass(cardRadius: WishlistTheme["cardRadius"]): string {
  const match = CARD_RADIUS_PRESETS.find((r) => r.id === cardRadius);
  return match?.radiusClass ?? "rounded-2xl";
}

export function getBannerInlineStyle(theme: WishlistTheme): {
  background: string;
  color: string;
  borderColor: string;
  borderLeftWidth?: string;
  borderLeftColor?: string;
  backdropFilter?: string;
} {
  const bannerIsDark = isDarkHexColor(theme.bannerBg);
  const pageIsDark = isDarkHexColor(theme.pageBg);

  switch (theme.bannerStyle) {
    case "solid":
      return {
        background: theme.bannerBg,
        color: bannerIsDark ? "#FFFFFF" : "#111318",
        borderColor: bannerIsDark
          ? "rgba(255,255,255,0.14)"
          : "rgba(17,19,24,0.12)",
      };
    case "glass":
      return {
        background: `linear-gradient(135deg, ${theme.bannerBg}D9 0%, ${(theme.bannerBgSecondary ?? theme.accentColor)}B8 140%)`,
        color: bannerIsDark ? "#FFFFFF" : "#111318",
        borderColor: "rgba(255,255,255,0.34)",
        backdropFilter: "blur(18px) saturate(140%)",
      };
    case "bordered":
      return {
        background: theme.cardBg,
        color: isDarkHexColor(theme.cardBg) ? "#F3F4F6" : "#111318",
        borderColor: theme.bannerBg,
      };
    case "minimal":
      return {
        background: pageIsDark
          ? "rgba(255,255,255,0.06)"
          : "rgba(255,255,255,0.78)",
        color: pageIsDark ? "#F3F4F6" : "#111318",
        borderColor: theme.cardBorder,
        borderLeftWidth: "6px",
        borderLeftColor: theme.bannerBg,
        backdropFilter: "blur(12px)",
      };
    case "gradient":
    default:
      return {
        background: `linear-gradient(135deg, ${theme.bannerBg} 0%, ${theme.bannerBgSecondary ?? theme.accentColor} 150%)`,
        color: bannerIsDark ? "#FFFFFF" : "#111318",
        borderColor: bannerIsDark
          ? "rgba(255,255,255,0.14)"
          : "rgba(17,19,24,0.12)",
      };
  }
}

/**
 * Calcula luminância relativa (WCAG 2.1) para decidir automaticamente se o texto sobre
 * uma cor escolhida pelo usuário deve ser claro (#FFFFFF) ou escuro (#111318).
 */
export function isDarkHexColor(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.46;
}

/**
 * Monta link direto para compartilhamento de vitrine no WhatsApp (wa.me).
 */
export function buildWishlistWhatsAppUrl(params: {
  title: string;
  description?: string | null;
  url: string;
  itemCount: number;
}): string {
  const lines = [
    `*${params.title}*`,
    params.description?.trim() ? params.description.trim() : null,
    `Confira ${params.itemCount} ${params.itemCount === 1 ? "oferta monitorada" : "ofertas monitoradas"} com melhor cupom automático:`,
    params.url,
  ].filter(Boolean);
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n\n"))}`;
}
