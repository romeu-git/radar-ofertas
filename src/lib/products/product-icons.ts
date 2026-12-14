export interface ProductIconOption {
  id: string;
  label: string;
  category: string;
  bgHex: string;
  fgHex: string;
}

/**
 * Galeria curada de ícones de produto usada quando o anúncio não fornece miniatura
 * reconhecida ou quando o cliente opta por personalizar o ícone do card.
 */
export const PRODUCT_ICON_OPTIONS: ProductIconOption[] = [
  { id: "laptop", label: "Notebook / PC", category: "Tech", bgHex: "#EFF6FF", fgHex: "#1D4ED8" },
  { id: "smartphone", label: "Celular", category: "Tech", bgHex: "#F5F3FF", fgHex: "#6D28D9" },
  { id: "headphones", label: "Fone / Áudio", category: "Áudio", bgHex: "#FFF1EE", fgHex: "#D9381E" },
  { id: "monitor", label: "Monitor / Tela", category: "Periféricos", bgHex: "#ECFEFF", fgHex: "#0E7490" },
  { id: "gamepad", label: "Games", category: "Games", bgHex: "#FDF2F8", fgHex: "#BE185D" },
  { id: "tv", label: "Smart TV", category: "Eletrônicos", bgHex: "#F1F5F9", fgHex: "#0F172A" },
  { id: "watch", label: "Smartwatch", category: "Wearables", bgHex: "#ECFDF5", fgHex: "#047857" },
  { id: "camera", label: "Câmera", category: "Foto", bgHex: "#FEF3C7", fgHex: "#92400E" },
  { id: "cpu", label: "Hardware", category: "PC", bgHex: "#EEF2FF", fgHex: "#3730A3" },
  { id: "keyboard", label: "Periféricos", category: "Setup", bgHex: "#F3F4F6", fgHex: "#111318" },
  { id: "speaker", label: "Caixa de Som", category: "Áudio", bgHex: "#FFF7ED", fgHex: "#C2410C" },
  { id: "home", label: "Casa & Cozinha", category: "Casa", bgHex: "#ECFDF5", fgHex: "#065F46" },
  { id: "coffee", label: "Eletroportáteis", category: "Casa", bgHex: "#FEF3C7", fgHex: "#78350F" },
  { id: "dumbbell", label: "Esporte & Fitness", category: "Fitness", bgHex: "#FEF2F2", fgHex: "#B91C1C" },
  { id: "book", label: "Livros & Kindle", category: "Leitura", bgHex: "#EFF6FF", fgHex: "#1E40AF" },
  { id: "shopping-bag", label: "Moda & Geral", category: "Geral", bgHex: "#FDF4FF", fgHex: "#86198F" },
];

const VALID_ICON_IDS = new Set(PRODUCT_ICON_OPTIONS.map((i) => i.id));

export function isValidProductIconId(
  iconId: string | null | undefined
): boolean {
  if (!iconId) return false;
  return VALID_ICON_IDS.has(iconId);
}

export function getProductIconMeta(
  iconId: string | null | undefined
): ProductIconOption | null {
  if (!iconId) return null;
  return PRODUCT_ICON_OPTIONS.find((item) => item.id === iconId) ?? null;
}

/**
 * Indica se a imagem cadastrada é uma foto real/reconhecida do anúncio
 * (ou se é ausente / placeholder genérico `/products/default.svg`).
 */
export function hasRecognizedListingImage(
  imageUrl: string | null | undefined
): boolean {
  if (!imageUrl) return false;
  const trimmed = imageUrl.trim();
  if (!trimmed) return false;
  if (trimmed === "/products/default.svg") return false;
  return true;
}
