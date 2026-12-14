"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Globe,
  Lock,
  Copy,
  ExternalLink,
  Trash2,
  Eye,
  Sparkles,
  Check,
  Palette,
  Save,
  LayoutGrid,
  List as ListIcon,
  Columns3,
  ChevronDown,
  ChevronUp,
  GripVertical,
  ArrowUp,
  ArrowDown,
  MessageCircle,
  Image as ImageIcon,
  Sliders,
  Wand2,
  Package,
  X,
  Upload,
  Monitor,
  Smartphone,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";
import { InlineColorWheel } from "@/components/lists/inline-color-wheel";
import { formatBRL } from "@/lib/utils";
import {
  BACKGROUND_IMAGE_PRESETS,
  BANNER_STYLE_PRESETS,
  CARD_RADIUS_PRESETS,
  DEFAULT_WISHLIST_THEME,
  WISHLIST_THEME_PRESETS,
  buildWishlistWhatsAppUrl,
  getBannerInlineStyle,
  getCardRadiusClass,
  isDarkHexColor,
  isSafeWishlistBackgroundUrl,
  parseWishlistTheme,
  type WishlistTheme,
} from "@/lib/wishlists/theme";

interface WishlistItemView {
  id: string;
  productId: string;
  position: number;
  note: string | null;
  product: {
    id: string;
    title: string;
    marketplace: string;
    currentPriceCents: number;
    originalPriceCents: number | null;
    inStock: boolean;
    imageUrl: string | null;
    customIcon: string | null;
    isAtAllTimeLow: boolean;
  };
}

interface WishlistView {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  displayAuthor: string | null;
  theme: WishlistTheme;
  isPublic: boolean;
  viewsCount: number;
  createdAt: string;
  items: WishlistItemView[];
}

interface AvailableProduct {
  id: string;
  title: string;
  marketplace: string;
  currentPriceCents: number;
}

interface ListsClientProps {
  initialLists: WishlistView[];
  availableProducts: AvailableProduct[];
  maxWishlists: number;
  planLabel: string;
}

type StudioGroupKey = "colors" | "background" | "banner" | "radius" | "layout";

export function ListsClient({
  initialLists,
  availableProducts,
  maxWishlists,
  planLabel,
}: ListsClientProps) {
  const router = useRouter();
  const [lists, setLists] = useState<WishlistView[]>(initialLists);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);

  // Vitrines começam minimizadas por padrão
  const [expandedListIds, setExpandedListIds] = useState<Record<string, boolean>>({});

  // Criação de nova vitrine
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [displayAuthor, setDisplayAuthor] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [createTheme, setCreateTheme] = useState<WishlistTheme>(DEFAULT_WISHLIST_THEME);
  const [selectedInitialIds, setSelectedInitialIds] = useState<string[]>([]);

  // Adição de produto em uma vitrine
  const [addingToListId, setAddingToListId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string>(
    availableProducts[0]?.id ?? ""
  );
  const [itemNote, setItemNote] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Estúdio de Personalização da Vitrine (dropdown)
  const [customizingListId, setCustomizingListId] = useState<string | null>(null);
  const [customizerSection, setCustomizerSection] = useState<"presets" | "manual">("presets");
  const [presetDropdownOpen, setPresetDropdownOpen] = useState(false);
  const [openStudioGroup, setOpenStudioGroup] = useState<StudioGroupKey | null>("colors");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftTheme, setDraftTheme] = useState<WishlistTheme>(DEFAULT_WISHLIST_THEME);
  const [draftAuthor, setDraftAuthor] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [savingTheme, setSavingTheme] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Drag-and-drop state
  const [dragState, setDragState] = useState<{
    listId: string;
    productId: string;
  } | null>(null);
  const [dragOverProductId, setDragOverProductId] = useState<string | null>(null);

  function toggleListExpand(listId: string) {
    setExpandedListIds((prev) => ({
      ...prev,
      [listId]: !prev[listId],
    }));
  }

  function toggleInitialProduct(id: string) {
    setSelectedInitialIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function openCustomizer(list: WishlistView) {
    if (customizingListId === list.id) {
      setCustomizingListId(null);
      return;
    }
    setCustomizingListId(list.id);
    setCustomizerSection("presets");
    setPresetDropdownOpen(false);
    setOpenStudioGroup("colors");
    setPreviewDevice("desktop");
    setDraftTitle(list.title);
    setDraftTheme(list.theme);
    setDraftAuthor(list.displayAuthor ?? "");
    setDraftDescription(list.description ?? "");
  }

  function getPublicUrl(slug: string) {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/u/${slug}`;
    }
    return `/u/${slug}`;
  }

  function handleOpenWhatsApp(list: WishlistView) {
    const url = buildWishlistWhatsAppUrl({
      title: list.title,
      description: list.description,
      url: getPublicUrl(list.slug),
      itemCount: list.items.length,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handleUploadBackground(
    listId: string,
    file: File | null | undefined
  ) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Escolha uma imagem de até 2 MB (PNG, JPG ou WEBP).");
      return;
    }

    setUploadingBg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/lists/${listId}/background`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao enviar imagem.");
        return;
      }
      setDraftTheme((t) => ({
        ...t,
        presetId: "custom",
        backgroundImageUrl: data.url,
      }));
      toast.success("Imagem de fundo aplicada na pré-visualização!");
    } catch {
      toast.error("Erro de rede ao enviar imagem.");
    } finally {
      setUploadingBg(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSaveTheme(listId: string) {
    const trimmedTitle = draftTitle.trim();
    if (trimmedTitle.length < 3) {
      toast.error("O nome da vitrine precisa ter ao menos 3 caracteres.");
      return;
    }

    setSavingTheme(true);
    try {
      const normalizedTheme: WishlistTheme = {
        ...draftTheme,
        backgroundImageUrl: draftTheme.backgroundImageUrl?.trim() || null,
      };
      const res = await fetch(`/api/lists/${listId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          displayAuthor: draftAuthor.trim() || null,
          description: draftDescription.trim() || null,
          theme: normalizedTheme,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao salvar personalização.");
        return;
      }
      setLists((prev) =>
        prev.map((l) =>
          l.id === listId
            ? {
                ...l,
                title: trimmedTitle,
                displayAuthor: draftAuthor.trim() || null,
                description: draftDescription.trim() || null,
                theme: normalizedTheme,
              }
            : l
        )
      );
      toast.success("Vitrine atualizada!");
      setCustomizingListId(null);
      router.refresh();
    } finally {
      setSavingTheme(false);
    }
  }

  async function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) {
      toast.error("Dê um título com pelo menos 3 caracteres.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          displayAuthor: displayAuthor.trim() || null,
          isPublic,
          theme: createTheme,
          productIds: selectedInitialIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao criar vitrine.");
        return;
      }

      const newList: WishlistView = {
        id: data.list.id,
        slug: data.list.slug,
        title: data.list.title,
        description: data.list.description,
        displayAuthor: data.list.displayAuthor ?? null,
        theme: parseWishlistTheme(data.list.themeJson),
        isPublic: data.list.isPublic,
        viewsCount: data.list.viewsCount ?? 0,
        createdAt: data.list.createdAt,
        items: (data.list.items ?? []).map(
          (item: WishlistItemView, idx: number) => ({
            ...item,
            position: item.position ?? idx,
          })
        ),
      };

      setLists((prev) => [newList, ...prev]);
      setTitle("");
      setDescription("");
      setDisplayAuthor("");
      setSelectedInitialIds([]);
      setCreateTheme(DEFAULT_WISHLIST_THEME);
      setShowCreate(false);
      toast.success("Vitrine criada!");
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleVisibility(list: WishlistView) {
    const res = await fetch(`/api/lists/${list.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublic: !list.isPublic }),
    });
    if (!res.ok) {
      toast.error("Erro ao alterar visibilidade.");
      return;
    }
    setLists((prev) =>
      prev.map((l) =>
        l.id === list.id ? { ...l, isPublic: !l.isPublic } : l
      )
    );
    toast.success(!list.isPublic ? "Vitrine pública." : "Vitrine privada.");
  }

  async function handleDeleteList(list: WishlistView) {
    if (!confirm(`Excluir a vitrine "${list.title}" permanentemente?`)) return;
    const res = await fetch(`/api/lists/${list.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Erro ao excluir vitrine.");
      return;
    }
    setLists((prev) => prev.filter((l) => l.id !== list.id));
    if (customizingListId === list.id) setCustomizingListId(null);
    toast.success("Vitrine excluída.");
  }

  async function handleAddItem(listId: string) {
    if (!selectedProductId) {
      toast.error("Selecione um produto.");
      return;
    }
    const res = await fetch(`/api/lists/${listId}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: selectedProductId,
        note: itemNote.trim() || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Erro ao adicionar produto.");
      return;
    }
    setLists((prev) =>
      prev.map((l) => {
        if (l.id !== listId) return l;
        const exists = l.items.some((i) => i.productId === data.item.productId);
        const updatedItems = exists
          ? l.items.map((i) =>
              i.productId === data.item.productId
                ? { ...i, note: data.item.note }
                : i
            )
          : [
              ...l.items,
              {
                id: data.item.id,
                productId: data.item.productId,
                position: data.item.position ?? l.items.length,
                note: data.item.note,
                product: {
                  ...data.item.product,
                  customIcon: data.item.product.customIcon ?? null,
                },
              },
            ];
        return { ...l, items: updatedItems };
      })
    );
    setExpandedListIds((prev) => ({ ...prev, [listId]: true }));
    setItemNote("");
    setAddingToListId(null);
    toast.success("Produto adicionado!");
  }

  async function handleRemoveItem(listId: string, productId: string) {
    const res = await fetch(
      `/api/lists/${listId}/items?productId=${encodeURIComponent(productId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      toast.error("Erro ao remover produto.");
      return;
    }
    setLists((prev) =>
      prev.map((l) =>
        l.id === listId
          ? { ...l, items: l.items.filter((i) => i.productId !== productId) }
          : l
      )
    );
    toast.success("Produto removido.");
  }

  async function commitReorder(listId: string, reorderedItems: WishlistItemView[]) {
    const withPos = reorderedItems.map((it, idx) => ({ ...it, position: idx }));
    setLists((prev) =>
      prev.map((l) => (l.id === listId ? { ...l, items: withPos } : l))
    );

    const res = await fetch(`/api/lists/${listId}/items`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderedProductIds: withPos.map((i) => i.productId),
      }),
    });
    if (!res.ok) {
      toast.error("Não foi possível salvar a nova ordem.");
      router.refresh();
      return;
    }
    toast.success("Ordem atualizada!");
  }

  function handleDropItem(list: WishlistView, targetProductId: string) {
    if (!dragState || dragState.listId !== list.id) return;
    const fromIndex = list.items.findIndex((i) => i.productId === dragState.productId);
    const toIndex = list.items.findIndex((i) => i.productId === targetProductId);
    setDragState(null);
    setDragOverProductId(null);

    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;
    const next = [...list.items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    void commitReorder(list.id, next);
  }

  function handleMoveItemByStep(list: WishlistView, index: number, delta: -1 | 1) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= list.items.length) return;
    const next = [...list.items];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    void commitReorder(list.id, next);
  }

  async function handleCopyShareLink(slug: string) {
    const url = getPublicUrl(slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      toast.success("Link copiado!");
      setTimeout(() => setCopiedSlug(null), 2200);
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }

  const limitReached = maxWishlists !== -1 && lists.length >= maxWishlists;
  const activePresetObj =
    WISHLIST_THEME_PRESETS.find((p) => p.id === draftTheme.presetId) ??
    WISHLIST_THEME_PRESETS[0];

  return (
    <div className="space-y-6">
      {/* Cabeçalho ultra-limpo: somente MINHAS VITRINES + limite do plano */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14171F]">
            MINHAS VITRINES
          </h1>
          <span className="rounded-full border border-black/10 bg-white/75 px-3 py-1 font-mono text-xs font-bold text-[#14171F]">
            {lists.length}/{maxWishlists === -1 ? "∞" : maxWishlists} • Plano {planLabel}
          </span>
        </div>

        <Button
          onClick={() => setShowCreate((v) => !v)}
          disabled={limitReached && !showCreate}
          variant="graphite"
          size="sm"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Fechar" : "Nova vitrine"}
        </Button>
      </div>

      {/* Formulário de Criação */}
      {showCreate && (
        <Card className="glass-panel border-[#5B5FC7]/30 view-motion-in">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-[#14171F]">
              Nova vitrine
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateList} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="wl-title">Nome da vitrine *</Label>
                  <Input
                    id="wl-title"
                    placeholder="Ex: Setup Home Office 2026"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wl-author">Sua assinatura (opcional)</Label>
                  <Input
                    id="wl-author"
                    placeholder="Ex: @rafatech"
                    value={displayAuthor}
                    onChange={(e) => setDisplayAuthor(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wl-visibility">Visibilidade</Label>
                  <NativeSelect
                    id="wl-visibility"
                    value={isPublic ? "public" : "private"}
                    onChange={(e) => setIsPublic(e.target.value === "public")}
                  >
                    <option value="public">Pública (/u/slug)</option>
                    <option value="private">Privada</option>
                  </NativeSelect>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wl-desc">Descrição da vitrine</Label>
                <textarea
                  id="wl-desc"
                  rows={2}
                  maxLength={240}
                  placeholder="Usada na página pública e no disparo no WhatsApp, Telegram e redes sociais"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-black/15 bg-white/80 px-3 py-2 text-sm text-[#14171F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#5B5FC7]/40 resize-none"
                />
              </div>

              {availableProducts.length > 0 && (
                <div className="space-y-1.5">
                  <Label>
                    Produtos iniciais ({selectedInitialIds.length})
                  </Label>
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-black/10 bg-white/70 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {availableProducts.map((p) => {
                      const checked = selectedInitialIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleInitialProduct(p.id)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                            checked
                              ? "border-[#5B5FC7] bg-[#EEF0FF]"
                              : "border-black/10 bg-white hover:bg-[#F6F4F0]"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <MarketplaceTag marketplace={p.marketplace} compact />
                            <span className="truncate font-medium text-[#14171F]">
                              {p.title}
                            </span>
                          </div>
                          <span className="font-price font-semibold shrink-0 text-[#14171F]">
                            {formatBRL(p.currentPriceCents)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreate(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={creating} variant="graphite">
                  {creating ? "Criando..." : "Criar vitrine"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Lista de Vitrines (Minimizadas por padrão -> abrem em Dropdown ao clicar) */}
      {lists.length === 0 ? (
        <Card className="glass-panel">
          <CardContent className="p-10 text-center space-y-2">
            <Sparkles className="h-8 w-8 text-[#5B5FC7] mx-auto" />
            <p className="text-sm font-semibold text-[#14171F]">
              Nenhuma vitrine criada ainda.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {lists.map((list) => {
            const isExpanded = Boolean(expandedListIds[list.id]);
            const isCustomizing = customizingListId === list.id;
            const previewTheme = isCustomizing ? draftTheme : list.theme;
            const previewTitle = isCustomizing ? draftTitle.trim() || list.title : list.title;
            const previewBannerStyle = getBannerInlineStyle(previewTheme);
            const previewRadiusClass = getCardRadiusClass(previewTheme.cardRadius);
            const previewCardIsDark = isDarkHexColor(previewTheme.cardBg);
            const previewAccentIsDark = isDarkHexColor(previewTheme.accentColor);
            const previewPageIsDark = isDarkHexColor(previewTheme.pageBg);

            return (
              <Card
                key={list.id}
                className="glass-panel overflow-hidden transition-all"
              >
                {/* ==================== BARRA MINIMIZADA ==================== */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleListExpand(list.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleListExpand(list.id);
                    }
                  }}
                  aria-expanded={isExpanded}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-white/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-8 w-2 rounded-full shrink-0 border border-black/10"
                      style={{
                        background: `linear-gradient(180deg, ${list.theme.bannerBg} 0%, ${list.theme.accentColor} 100%)`,
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm sm:text-base font-bold text-[#14171F] truncate">
                          {list.title}
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                            list.isPublic
                              ? "bg-[#ECFDF5] text-[#047857] border-[#047857]/20"
                              : "bg-black/5 text-[#5A6275] border-black/10"
                          }`}
                        >
                          {list.isPublic ? (
                            <Globe className="h-2.5 w-2.5" />
                          ) : (
                            <Lock className="h-2.5 w-2.5" />
                          )}
                          {list.isPublic ? "Pública" : "Privada"}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 mt-0.5 text-xs text-[#5A6275]">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Package className="h-3 w-3 text-[#5B5FC7]" />
                          {list.items.length}{" "}
                          {list.items.length === 1 ? "produto" : "produtos"}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                          <Eye className="h-3 w-3 text-[#5A6275]" />
                          {list.viewsCount}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Miniaturas de Ícones */}
                  <div
                    className="flex items-center gap-1.5 shrink-0 flex-wrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openCustomizer(list)}
                      title="Personalizar visual"
                      aria-label="Personalizar visual"
                      className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors ${
                        isCustomizing
                          ? "bg-[#14171F] text-white border-[#14171F]"
                          : "bg-white/80 text-[#14171F] border-black/10 hover:bg-white hover:border-[#5B5FC7]"
                      }`}
                    >
                      <Palette className="h-3.5 w-3.5" />
                    </button>

                    {list.isPublic && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenWhatsApp(list)}
                          title="Enviar no WhatsApp"
                          aria-label="Compartilhar no WhatsApp"
                          className="h-8 w-8 rounded-lg border border-[#25D366]/40 bg-[#25D366]/15 text-[#128C7E] hover:bg-[#25D366] hover:text-white flex items-center justify-center transition-colors"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyShareLink(list.slug)}
                          title="Copiar link"
                          aria-label="Copiar link"
                          className="h-8 w-8 rounded-lg border border-black/10 bg-white/80 text-[#14171F] hover:bg-white flex items-center justify-center transition-colors"
                        >
                          {copiedSlug === list.slug ? (
                            <Check className="h-3.5 w-3.5 text-[#047857]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <Link
                          href={`/u/${list.slug}`}
                          target="_blank"
                          title="Abrir vitrine"
                          aria-label="Abrir vitrine"
                          className="h-8 w-8 rounded-lg border border-black/10 bg-white/80 text-[#14171F] hover:bg-white flex items-center justify-center transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleVisibility(list)}
                      title={list.isPublic ? "Tornar privada" : "Tornar pública"}
                      aria-label="Alternar visibilidade"
                      className="h-8 w-8 rounded-lg border border-black/10 bg-white/80 text-[#5A6275] hover:text-[#14171F] hover:bg-white flex items-center justify-center transition-colors"
                    >
                      {list.isPublic ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Globe className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAddingToListId(
                          addingToListId === list.id ? null : list.id
                        );
                        setExpandedListIds((prev) => ({ ...prev, [list.id]: true }));
                      }}
                      title="Adicionar produto"
                      aria-label="Adicionar produto"
                      className="h-8 w-8 rounded-lg border border-black/10 bg-white/80 text-[#5B5FC7] hover:bg-[#EEF0FF] flex items-center justify-center transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteList(list)}
                      title="Excluir vitrine"
                      aria-label="Excluir vitrine"
                      className="h-8 w-8 rounded-lg border border-black/10 bg-white/80 text-[#5A6275] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleListExpand(list.id)}
                      title={isExpanded ? "Recolher" : "Expandir"}
                      aria-label={isExpanded ? "Recolher" : "Expandir"}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-[#5A6275] hover:text-[#14171F]"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* ==================== DROPDOWN DE PERSONALIZAÇÃO VISUAL ==================== */}
                {isCustomizing && (
                  <div className="border-t border-black/10 bg-white/65 backdrop-blur-md p-5 space-y-4 view-motion-in">
                    {/* Topo do editor: Switcher Presets/Estúdio com motion + botões X e Disquete ao lado */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Palette className="h-4 w-4 text-[#5B5FC7]" />
                        <span className="text-sm font-bold text-[#14171F]">
                          Personalizar visual
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Switcher deslizante Presets prontos ↔ Estúdio livre */}
                        <div className="relative inline-grid grid-cols-2 rounded-xl border border-black/10 bg-white/85 p-0.5 shadow-xs">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 rounded-lg bg-[#14171F] shadow-sm transition-transform duration-200 ease-out"
                            style={{
                              width: "calc((100% - 4px) / 2)",
                              transform: `translateX(${
                                customizerSection === "presets" ? "0%" : "100%"
                              })`,
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => setCustomizerSection("presets")}
                            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                              customizerSection === "presets"
                                ? "text-white"
                                : "text-[#5A6275] hover:text-[#14171F]"
                            }`}
                          >
                            <Wand2 className="h-3.5 w-3.5" />
                            Presets prontos
                          </button>
                          <button
                            type="button"
                            onClick={() => setCustomizerSection("manual")}
                            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                              customizerSection === "manual"
                                ? "text-white"
                                : "text-[#5A6275] hover:text-[#14171F]"
                            }`}
                          >
                            <Sliders className="h-3.5 w-3.5" />
                            Estúdio livre
                          </button>
                        </div>

                        {/* Botão Cancelar (X) e Salvar (Disquete) ao lado do switcher */}
                        <button
                          type="button"
                          onClick={() => setCustomizingListId(null)}
                          title="Cancelar alterações"
                          aria-label="Cancelar"
                          className="h-8 w-8 rounded-xl border border-black/10 bg-white text-[#5A6275] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center transition-colors"
                        >
                          <X className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={savingTheme}
                          onClick={() => handleSaveTheme(list.id)}
                          title="Salvar visual"
                          aria-label="Salvar visual"
                          className="h-8 w-8 rounded-xl bg-[#14171F] text-white hover:bg-[#2A2F3D] disabled:opacity-50 flex items-center justify-center shadow-xs transition-colors"
                        >
                          {savingTheme ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                      {/* Controles à esquerda */}
                      <div className="xl:col-span-6 space-y-3.5">
                        {/* Renomear + Descrição + Sua assinatura */}
                        <div className="rounded-xl border border-black/10 bg-white/80 p-3.5 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs font-bold text-[#14171F]">
                                Nome da vitrine
                              </Label>
                              <Input
                                value={draftTitle}
                                onChange={(e) => setDraftTitle(e.target.value)}
                                placeholder="Ex: Setup Home Office"
                                className="h-8 text-xs bg-white"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs font-bold text-[#14171F]">
                                Sua assinatura (opcional)
                              </Label>
                              <Input
                                value={draftAuthor}
                                onChange={(e) => setDraftAuthor(e.target.value)}
                                placeholder="Ex: @rafatech"
                                className="h-8 text-xs bg-white"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-xs font-bold text-[#14171F]">
                              Descrição da vitrine
                            </Label>
                            <textarea
                              rows={2}
                              maxLength={240}
                              value={draftDescription}
                              onChange={(e) => setDraftDescription(e.target.value)}
                              placeholder="Usada na página pública e no disparo no WhatsApp, Telegram e redes sociais"
                              className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-xs text-[#14171F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#5B5FC7]/40 resize-none"
                            />
                          </div>
                        </div>

                        {/* Conteúdo animado da aba selecionada */}
                        <div key={customizerSection} className="view-motion-in">
                          {customizerSection === "presets" ? (
                            /* -------- PRESETS PRONTOS EM DROPDOWN -------- */
                            <div className="rounded-xl border border-black/10 bg-white/80 p-3.5 space-y-2">
                              <Label className="text-xs font-bold text-[#14171F]">
                                Estilo pronto
                              </Label>
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={() => setPresetDropdownOpen((v) => !v)}
                                  aria-expanded={presetDropdownOpen}
                                  className="w-full flex items-center justify-between gap-3 rounded-xl border border-black/15 bg-white px-3 py-2.5 text-left text-xs font-bold text-[#14171F] hover:border-[#5B5FC7]"
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    <span className="flex items-center gap-1 shrink-0">
                                      <span
                                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                                        style={{ backgroundColor: draftTheme.pageBg }}
                                      />
                                      <span
                                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                                        style={{ backgroundColor: draftTheme.bannerBg }}
                                      />
                                      <span
                                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                                        style={{ backgroundColor: draftTheme.accentColor }}
                                      />
                                    </span>
                                    <span className="truncate">
                                      {draftTheme.presetId === "custom"
                                        ? "Personalizado"
                                        : activePresetObj.name}
                                    </span>
                                  </span>
                                  <ChevronDown
                                    className={`h-4 w-4 text-[#5A6275] transition-transform ${
                                      presetDropdownOpen ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>

                                {presetDropdownOpen && (
                                  <div className="mt-1.5 rounded-xl border border-black/10 bg-white shadow-lg p-1.5 max-h-60 overflow-y-auto space-y-1 view-motion-in">
                                    {WISHLIST_THEME_PRESETS.map((preset) => {
                                      const active = draftTheme.presetId === preset.id;
                                      return (
                                        <button
                                          key={preset.id}
                                          type="button"
                                          onClick={() => {
                                            setDraftTheme(preset.theme);
                                            setPresetDropdownOpen(false);
                                          }}
                                          className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                                            active
                                              ? "bg-[#EEF0FF] text-[#14171F]"
                                              : "hover:bg-[#F6F4F0] text-[#475569]"
                                          }`}
                                        >
                                          <div className="min-w-0">
                                            <p className="text-xs font-bold text-[#14171F] truncate">
                                              {preset.name}
                                            </p>
                                            <p className="text-[10px] text-[#5A6275] truncate">
                                              {preset.tagline}
                                            </p>
                                          </div>
                                          <div className="flex items-center gap-1 shrink-0">
                                            <span
                                              className="h-3 w-3 rounded-full border border-black/15"
                                              style={{ backgroundColor: preset.theme.pageBg }}
                                            />
                                            <span
                                              className="h-3 w-3 rounded-full border border-black/15"
                                              style={{ backgroundColor: preset.theme.bannerBg }}
                                            />
                                            <span
                                              className="h-3 w-3 rounded-full border border-black/15"
                                              style={{ backgroundColor: preset.theme.accentColor }}
                                            />
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            /* -------- ESTÚDIO LIVRE EM DROPDOWNS COMPACTOS -------- */
                            <div className="space-y-2">
                              {/* Dropdown 1: Cores (Roda de cores inline sem pop-ups) */}
                              <div className="rounded-xl border border-black/10 bg-white/80 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenStudioGroup((g) =>
                                      g === "colors" ? null : "colors"
                                    )
                                  }
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#14171F] hover:bg-white"
                                >
                                  <span className="flex items-center gap-2">
                                    <Palette className="h-3.5 w-3.5 text-[#5B5FC7]" />
                                    Cores (HEX + roda de cores)
                                  </span>
                                  <ChevronDown
                                    className={`h-4 w-4 text-[#5A6275] transition-transform ${
                                      openStudioGroup === "colors" ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                                {openStudioGroup === "colors" && (
                                  <div className="p-3 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-black/5 view-motion-in">
                                    <InlineColorWheel
                                      label="Fundo da página"
                                      value={draftTheme.pageBg}
                                      onChange={(hex) =>
                                        setDraftTheme((t) => ({
                                          ...t,
                                          presetId: "custom",
                                          pageBg: hex,
                                        }))
                                      }
                                    />
                                    <InlineColorWheel
                                      label="Cor do banner"
                                      value={draftTheme.bannerBg}
                                      onChange={(hex) =>
                                        setDraftTheme((t) => ({
                                          ...t,
                                          presetId: "custom",
                                          bannerBg: hex,
                                        }))
                                      }
                                    />
                                    <InlineColorWheel
                                      label="Fundo dos cards"
                                      value={draftTheme.cardBg}
                                      onChange={(hex) =>
                                        setDraftTheme((t) => ({
                                          ...t,
                                          presetId: "custom",
                                          cardBg: hex,
                                        }))
                                      }
                                    />
                                    <InlineColorWheel
                                      label="Borda dos cards"
                                      value={draftTheme.cardBorder}
                                      onChange={(hex) =>
                                        setDraftTheme((t) => ({
                                          ...t,
                                          presetId: "custom",
                                          cardBorder: hex,
                                        }))
                                      }
                                    />
                                    <InlineColorWheel
                                      label="Cor de destaque"
                                      value={draftTheme.accentColor}
                                      onChange={(hex) =>
                                        setDraftTheme((t) => ({
                                          ...t,
                                          presetId: "custom",
                                          accentColor: hex,
                                        }))
                                      }
                                    />
                                  </div>
                                )}
                              </div>

                              {/* Dropdown 2: Imagem de fundo (Presets + Upload do computador/Drive — SEM URL) */}
                              <div className="rounded-xl border border-black/10 bg-white/80 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenStudioGroup((g) =>
                                      g === "background" ? null : "background"
                                    )
                                  }
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#14171F] hover:bg-white"
                                >
                                  <span className="flex items-center gap-2">
                                    <ImageIcon className="h-3.5 w-3.5 text-[#5B5FC7]" />
                                    Imagem de fundo
                                  </span>
                                  <ChevronDown
                                    className={`h-4 w-4 text-[#5A6275] transition-transform ${
                                      openStudioGroup === "background" ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                                {openStudioGroup === "background" && (
                                  <div className="p-3 pt-2 space-y-2.5 border-t border-black/5 view-motion-in">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                      {BACKGROUND_IMAGE_PRESETS.map((bg) => {
                                        const active =
                                          (draftTheme.backgroundImageUrl ?? "") === bg.url;
                                        return (
                                          <button
                                            key={bg.id}
                                            type="button"
                                            onClick={() =>
                                              setDraftTheme((t) => ({
                                                ...t,
                                                presetId: "custom",
                                                backgroundImageUrl: bg.url || null,
                                              }))
                                            }
                                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold text-center transition-all ${
                                              active
                                                ? "border-[#5B5FC7] bg-[#EEF0FF] text-[#14171F]"
                                                : "border-black/10 bg-white text-[#5A6275] hover:border-black/25"
                                            }`}
                                          >
                                            {bg.label}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <input
                                      ref={fileInputRef}
                                      type="file"
                                      accept="image/png,image/jpeg,image/webp"
                                      className="hidden"
                                      onChange={(e) =>
                                        handleUploadBackground(
                                          list.id,
                                          e.target.files?.[0]
                                        )
                                      }
                                    />
                                    <button
                                      type="button"
                                      disabled={uploadingBg}
                                      onClick={() => fileInputRef.current?.click()}
                                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#5B5FC7]/50 bg-[#EEF0FF]/45 hover:bg-[#EEF0FF] px-3 py-2.5 text-xs font-bold text-[#14171F] transition-colors"
                                    >
                                      {uploadingBg ? (
                                        <Loader2 className="h-4 w-4 animate-spin text-[#5B5FC7]" />
                                      ) : (
                                        <Upload className="h-4 w-4 text-[#5B5FC7]" />
                                      )}
                                      {uploadingBg
                                        ? "Enviando imagem..."
                                        : "Enviar imagem do computador / Drive (PNG, JPG, WEBP)"}
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Dropdown 3: Estilo do banner (5 presets) */}
                              <div className="rounded-xl border border-black/10 bg-white/80 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenStudioGroup((g) =>
                                      g === "banner" ? null : "banner"
                                    )
                                  }
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#14171F] hover:bg-white"
                                >
                                  <span>Estilo do banner</span>
                                  <ChevronDown
                                    className={`h-4 w-4 text-[#5A6275] transition-transform ${
                                      openStudioGroup === "banner" ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                                {openStudioGroup === "banner" && (
                                  <div className="p-3 pt-2 grid grid-cols-2 sm:grid-cols-5 gap-1.5 border-t border-black/5 view-motion-in">
                                    {BANNER_STYLE_PRESETS.map((preset) => {
                                      const active = draftTheme.bannerStyle === preset.id;
                                      return (
                                        <button
                                          key={preset.id}
                                          type="button"
                                          onClick={() =>
                                            setDraftTheme((t) => ({
                                              ...t,
                                              presetId: "custom",
                                              bannerStyle: preset.id,
                                            }))
                                          }
                                          className={`rounded-lg border px-2 py-2 text-center text-[11px] font-semibold transition-all ${
                                            active
                                              ? "border-[#14171F] bg-[#14171F] text-white"
                                              : "border-black/10 bg-white text-[#5A6275] hover:text-[#14171F]"
                                          }`}
                                        >
                                          {preset.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              {/* Dropdown 4: Cantos dos cards (5 presets) */}
                              <div className="rounded-xl border border-black/10 bg-white/80 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenStudioGroup((g) =>
                                      g === "radius" ? null : "radius"
                                    )
                                  }
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#14171F] hover:bg-white"
                                >
                                  <span>Cantos dos cards</span>
                                  <ChevronDown
                                    className={`h-4 w-4 text-[#5A6275] transition-transform ${
                                      openStudioGroup === "radius" ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                                {openStudioGroup === "radius" && (
                                  <div className="p-3 pt-2 grid grid-cols-2 sm:grid-cols-5 gap-1.5 border-t border-black/5 view-motion-in">
                                    {CARD_RADIUS_PRESETS.map((preset) => {
                                      const active = draftTheme.cardRadius === preset.id;
                                      return (
                                        <button
                                          key={preset.id}
                                          type="button"
                                          onClick={() =>
                                            setDraftTheme((t) => ({
                                              ...t,
                                              presetId: "custom",
                                              cardRadius: preset.id,
                                            }))
                                          }
                                          className={`rounded-lg border px-2 py-1.5 text-center transition-all ${
                                            active
                                              ? "border-[#14171F] bg-[#14171F] text-white"
                                              : "border-black/10 bg-white text-[#5A6275] hover:text-[#14171F]"
                                          }`}
                                        >
                                          <span className="block text-[11px] font-semibold">
                                            {preset.label}
                                          </span>
                                          <span className="block text-[10px] opacity-70 font-mono">
                                            {preset.px}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              {/* Dropdown 5: Disposição dos produtos */}
                              <div className="rounded-xl border border-black/10 bg-white/80 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenStudioGroup((g) =>
                                      g === "layout" ? null : "layout"
                                    )
                                  }
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#14171F] hover:bg-white"
                                >
                                  <span>Disposição dos produtos</span>
                                  <ChevronDown
                                    className={`h-4 w-4 text-[#5A6275] transition-transform ${
                                      openStudioGroup === "layout" ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                                {openStudioGroup === "layout" && (
                                  <div className="p-3 pt-2 grid grid-cols-3 gap-1.5 border-t border-black/5 view-motion-in">
                                    {(
                                      [
                                        { id: "grid", label: "Grade 2 col", icon: LayoutGrid },
                                        { id: "compact", label: "Compacta 3 col", icon: Columns3 },
                                        { id: "list", label: "Lista", icon: ListIcon },
                                      ] as const
                                    ).map((opt) => {
                                      const Icon = opt.icon;
                                      const active = draftTheme.layout === opt.id;
                                      return (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          onClick={() =>
                                            setDraftTheme((t) => ({
                                              ...t,
                                              layout: opt.id,
                                            }))
                                          }
                                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold transition-all ${
                                            active
                                              ? "border-[#14171F] bg-[#14171F] text-white"
                                              : "border-black/10 bg-white text-[#5A6275] hover:text-[#14171F]"
                                          }`}
                                        >
                                          <Icon className="h-3.5 w-3.5" />
                                          {opt.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Pré-visualização AO VIVO (Desktop e Mobile, sem espaço em branco abaixo) */}
                      <div className="xl:col-span-6 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#14171F]">
                            Pré-visualização
                          </span>

                          <div className="inline-flex rounded-lg border border-black/10 bg-white p-0.5">
                            <button
                              type="button"
                              onClick={() => setPreviewDevice("desktop")}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                previewDevice === "desktop"
                                  ? "bg-[#14171F] text-white"
                                  : "text-[#5A6275] hover:text-[#14171F]"
                              }`}
                            >
                              <Monitor className="h-3 w-3" />
                              Desktop
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewDevice("mobile")}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                previewDevice === "mobile"
                                  ? "bg-[#14171F] text-white"
                                  : "text-[#5A6275] hover:text-[#14171F]"
                              }`}
                            >
                              <Smartphone className="h-3 w-3" />
                              Mobile
                            </button>
                          </div>
                        </div>

                        <div
                          className={`transition-all duration-200 overflow-hidden ${
                            previewDevice === "mobile"
                              ? "max-w-[295px] mx-auto rounded-[28px] border-[4px] border-[#14171F] shadow-xl p-3 space-y-2.5"
                              : "rounded-2xl border border-black/15 p-4 space-y-3 shadow-inner"
                          }`}
                          style={{
                            backgroundColor: previewTheme.pageBg,
                            color: previewPageIsDark ? "#F3F4F6" : "#111318",
                            ...(previewTheme.backgroundImageUrl?.trim() &&
                            isSafeWishlistBackgroundUrl(previewTheme.backgroundImageUrl)
                              ? {
                                  backgroundImage: `url("${previewTheme.backgroundImageUrl.trim()}")`,
                                  backgroundSize: "cover",
                                  backgroundPosition: "center",
                                }
                              : {}),
                          }}
                        >
                          {previewDevice === "mobile" && (
                            <div className="mx-auto h-1 w-14 rounded-full bg-black/25 mb-1" />
                          )}

                          {/* Preview Banner */}
                          <div
                            className={`${previewRadiusClass} p-3.5 border transition-all space-y-1.5`}
                            style={previewBannerStyle}
                          >
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                              style={{
                                backgroundColor: previewTheme.accentColor,
                                color: previewAccentIsDark ? "#FFFFFF" : "#111318",
                              }}
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              {draftAuthor.trim() || "Sua vitrine"}
                            </span>
                            <p className="text-sm font-extrabold leading-tight">
                              {previewTitle}
                            </p>
                            {draftDescription.trim() && (
                              <p className="text-[11px] opacity-85 line-clamp-2">
                                {draftDescription.trim()}
                              </p>
                            )}
                          </div>

                          {/* Preview Cards */}
                          <div
                            className={`grid gap-2 ${
                              previewDevice === "mobile" || previewTheme.layout === "list"
                                ? "grid-cols-1"
                                : "grid-cols-2"
                            }`}
                          >
                            {(list.items.length > 0
                              ? list.items.slice(0, 2)
                              : [
                                  {
                                    id: "demo-1",
                                    productId: "demo-1",
                                    position: 0,
                                    note: null,
                                    product: {
                                      id: "demo-1",
                                      title: "Produto em destaque #1",
                                      marketplace: "MERCADO_LIVRE",
                                      currentPriceCents: 24990,
                                      originalPriceCents: null,
                                      inStock: true,
                                      imageUrl: null,
                                      customIcon: null,
                                      isAtAllTimeLow: true,
                                    },
                                  },
                                  {
                                    id: "demo-2",
                                    productId: "demo-2",
                                    position: 1,
                                    note: null,
                                    product: {
                                      id: "demo-2",
                                      title: "Produto em destaque #2",
                                      marketplace: "AMAZON",
                                      currentPriceCents: 18990,
                                      originalPriceCents: null,
                                      inStock: true,
                                      imageUrl: null,
                                      customIcon: null,
                                      isAtAllTimeLow: false,
                                    },
                                  },
                                ]
                            ).map((sample) => (
                              <div
                                key={sample.id}
                                className={`${previewRadiusClass} border p-2.5 space-y-1.5 transition-all`}
                                style={{
                                  backgroundColor: previewTheme.cardBg,
                                  borderColor: previewTheme.cardBorder,
                                  color: previewCardIsDark ? "#F3F4F6" : "#111318",
                                }}
                              >
                                <MarketplaceTag
                                  marketplace={sample.product.marketplace}
                                  compact
                                />
                                <p className="text-[11px] font-bold line-clamp-1">
                                  {sample.product.title}
                                </p>
                                <div className="flex items-center justify-between gap-1 pt-0.5">
                                  <span className="font-price text-xs font-extrabold">
                                    {formatBRL(sample.product.currentPriceCents)}
                                  </span>
                                  <span
                                    className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                                    style={{
                                      backgroundColor: previewTheme.accentColor,
                                      color: previewAccentIsDark ? "#FFFFFF" : "#111318",
                                    }}
                                  >
                                    Oferta
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ==================== DROPDOWN DE PRODUTOS (COM DRAG-AND-DROP) ==================== */}
                {isExpanded && (
                  <div className="border-t border-black/10 bg-white/45 p-4 space-y-3 view-motion-in">
                    {list.description && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/70 border border-black/5 px-3 py-2 text-xs text-[#5A6275]">
                        <p className="flex-1">{list.description}</p>
                        {list.isPublic && (
                          <button
                            type="button"
                            onClick={() => handleOpenWhatsApp(list)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] text-[#052E16] px-2.5 py-1 text-[11px] font-bold hover:bg-[#20BD5A] transition-colors shrink-0"
                          >
                            <MessageCircle className="h-3 w-3" />
                            WhatsApp
                          </button>
                        )}
                      </div>
                    )}

                    {addingToListId === list.id && (
                      <div className="rounded-xl border border-black/10 bg-white/85 p-3 flex flex-col sm:flex-row gap-2">
                        <NativeSelect
                          value={selectedProductId}
                          onChange={(e) => setSelectedProductId(e.target.value)}
                          className="flex-1"
                        >
                          {availableProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title.slice(0, 62)} — {formatBRL(p.currentPriceCents)}
                            </option>
                          ))}
                        </NativeSelect>
                        <Input
                          placeholder="Nota opcional"
                          value={itemNote}
                          onChange={(e) => setItemNote(e.target.value)}
                          className="sm:w-52 bg-white"
                        />
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            variant="graphite"
                            onClick={() => handleAddItem(list.id)}
                          >
                            Incluir
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setAddingToListId(null)}
                          >
                            Fechar
                          </Button>
                        </div>
                      </div>
                    )}

                    {list.items.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-black/15 bg-white/50 p-6 text-center space-y-2">
                        <p className="text-xs text-[#5A6275]">
                          Nenhum produto nesta vitrine.
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAddingToListId(list.id)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Adicionar produto
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {list.items.map((item, idx) => {
                          const isDragging =
                            dragState?.listId === list.id &&
                            dragState.productId === item.productId;
                          const isDropTarget =
                            dragOverProductId === item.productId &&
                            dragState?.listId === list.id &&
                            dragState.productId !== item.productId;

                          return (
                            <div
                              key={item.id}
                              draggable
                              onDragStart={() =>
                                setDragState({
                                  listId: list.id,
                                  productId: item.productId,
                                })
                              }
                              onDragOver={(e) => {
                                e.preventDefault();
                                if (dragOverProductId !== item.productId) {
                                  setDragOverProductId(item.productId);
                                }
                              }}
                              onDragLeave={() => {
                                if (dragOverProductId === item.productId) {
                                  setDragOverProductId(null);
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                handleDropItem(list, item.productId);
                              }}
                              onDragEnd={() => {
                                setDragState(null);
                                setDragOverProductId(null);
                              }}
                              className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 bg-white/85 transition-all cursor-grab active:cursor-grabbing ${
                                isDragging
                                  ? "opacity-45 border-[#5B5FC7]"
                                  : isDropTarget
                                    ? "border-[#5B5FC7] ring-2 ring-[#5B5FC7]/30 bg-[#EEF0FF]/50"
                                    : "border-black/10 hover:border-black/20"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div
                                  className="text-[#9CA3AF] hover:text-[#14171F] shrink-0 flex items-center gap-1"
                                  title="Arraste para reordenar"
                                >
                                  <GripVertical className="h-4 w-4" />
                                  <span className="font-mono text-[10px] w-4 text-center text-[#5A6275]">
                                    {idx + 1}
                                  </span>
                                </div>

                                <ProductThumbnail
                                  imageUrl={item.product.imageUrl}
                                  customIcon={item.product.customIcon}
                                  alt={item.product.title}
                                  size="sm"
                                />

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <MarketplaceTag
                                      marketplace={item.product.marketplace}
                                      compact
                                    />
                                    <span className="font-price text-xs font-extrabold text-[#14171F]">
                                      {formatBRL(item.product.currentPriceCents)}
                                    </span>
                                  </div>
                                  <p className="text-xs font-semibold text-[#14171F] truncate mt-0.5">
                                    {item.product.title}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveItemByStep(list, idx, -1)}
                                  title="Mover para cima"
                                  aria-label="Mover para cima"
                                  className="h-7 w-7 rounded-md border border-black/10 bg-white flex items-center justify-center text-[#5A6275] hover:text-[#14171F] disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === list.items.length - 1}
                                  onClick={() => handleMoveItemByStep(list, idx, 1)}
                                  title="Mover para baixo"
                                  aria-label="Mover para baixo"
                                  className="h-7 w-7 rounded-md border border-black/10 bg-white flex items-center justify-center text-[#5A6275] hover:text-[#14171F] disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveItem(list.id, item.productId)
                                  }
                                  title="Remover"
                                  aria-label="Remover produto"
                                  className="h-7 w-7 rounded-md border border-black/10 bg-white flex items-center justify-center text-[#5A6275] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
