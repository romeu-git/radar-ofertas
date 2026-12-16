"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ticket,
  Copy,
  Plus,
  Search,
  CheckCircle2,
  ExternalLink,
  Trash2,
  SlidersHorizontal,
  ChevronDown,
  Clock,
  Check,
  X,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatBRL, formatDateTimeBR } from "@/lib/utils";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";
import { calculateCouponDiscount } from "@/lib/intelligence/best-deal";

export interface CouponHubItem {
  id: string;
  marketplace: string;
  code: string;
  title: string;
  description: string | null;
  category: string;
  discountType: string;
  discountValue: number;
  minOrderCents: number;
  maxDiscountCents: number | null;
  resolvedAffiliateUrl: string;
  expiresAt: string | null;
  isVerified: boolean;
  matchingProducts: Array<{
    id: string;
    title: string;
    discountCents: number;
  }>;
}

type IntentFilter =
  | "FRETE_APP"
  | "PRIMEIRA_COMPRA"
  | "ACIMA_200"
  | "EXPIRA_24H";

const INTENT_OPTIONS: Array<{ id: IntentFilter; label: string }> = [
  { id: "FRETE_APP", label: "Frete / App" },
  { id: "PRIMEIRA_COMPRA", label: "Primeira compra" },
  { id: "ACIMA_200", label: "Pedidos acima de R$ 200" },
  { id: "EXPIRA_24H", label: "Expira em até 24h" },
];

const MARKETPLACE_OPTIONS = [
  { id: "ALL", label: "Todas as lojas" },
  { id: "MERCADO_LIVRE", label: "Mercado Livre" },
  { id: "AMAZON", label: "Amazon Brasil" },
  { id: "SHOPEE", label: "Shopee" },
];

function parseSmartCartQuery(raw: string): {
  cartCents: number | null;
  textQuery: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { cartCents: null, textQuery: "" };

  // Detecta se o usuário digitou um valor (ex: "350", "R$ 350", "499,90")
  const numericOnly = trimmed.replace(/^r\$\s*/i, "").trim();
  if (/^\d+([.,]\d{1,2})?$/.test(numericOnly)) {
    const val = Number.parseFloat(numericOnly.replace(",", "."));
    if (Number.isFinite(val) && val > 0) {
      return { cartCents: Math.round(val * 100), textQuery: "" };
    }
  }

  // Detecta valor misturado com busca (ex: "amazon 300" ou "fone 250")
  const moneyMatch = trimmed.match(/(?:r\$\s*)?(\d{2,6}(?:[.,]\d{1,2})?)/i);
  if (moneyMatch) {
    const val = Number.parseFloat(moneyMatch[1].replace(",", "."));
    const rest = trimmed.replace(moneyMatch[0], "").trim();
    if (Number.isFinite(val) && val >= 20) {
      return { cartCents: Math.round(val * 100), textQuery: rest };
    }
  }

  return { cartCents: null, textQuery: trimmed };
}

export function CouponsClient({
  initialCoupons,
  isAdmin,
}: {
  initialCoupons: CouponHubItem[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [coupons, setCoupons] = useState<CouponHubItem[]>(initialCoupons);

  // Barra de busca inteligente ("Qual cupom funciona no meu carrinho?")
  const [smartQuery, setSmartQuery] = useState("");

  // Dropdowns abaixo da busca
  const [marketplaceFilter, setMarketplaceFilter] = useState("ALL");
  const [storeDropdownOpen, setStoreDropdownOpen] = useState(false);
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [selectedIntents, setSelectedIntents] = useState<IntentFilter[]>([]);
  const [onlyMyProducts, setOnlyMyProducts] = useState(false);
  const [manualCartReais, setManualCartReais] = useState("");

  const storeDropdownRef = useRef<HTMLDivElement | null>(null);
  const filterDropdownRef = useRef<HTMLDivElement | null>(null);

  // Modal Admin novo cupom
  const [open, setOpen] = useState(false);
  const [marketplace, setMarketplace] = useState("MERCADO_LIVRE");
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("GERAL");
  const [discountType, setDiscountType] = useState("PERCENT");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderReais, setMinOrderReais] = useState("100");
  const [maxDiscountReais, setMaxDiscountReais] = useState("150");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        storeDropdownRef.current &&
        !storeDropdownRef.current.contains(e.target as Node)
      ) {
        setStoreDropdownOpen(false);
      }
      if (
        filterDropdownRef.current &&
        !filterDropdownRef.current.contains(e.target as Node)
      ) {
        setFilterDropdownOpen(false);
      }
    }
    if (storeDropdownOpen || filterDropdownOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [storeDropdownOpen, filterDropdownOpen]);

  const parsedSmart = useMemo(() => parseSmartCartQuery(smartQuery), [smartQuery]);
  const parsedManualCart = Number.parseFloat(manualCartReais.replace(",", "."));
  const effectiveCartCents =
    parsedSmart.cartCents ??
    (Number.isFinite(parsedManualCart) && parsedManualCart > 0
      ? Math.round(parsedManualCart * 100)
      : null);

  function toggleIntent(intent: IntentFilter) {
    setSelectedIntents((prev) =>
      prev.includes(intent) ? prev.filter((i) => i !== intent) : [...prev, intent]
    );
  }

  const activeFiltersCount =
    selectedIntents.length + (onlyMyProducts ? 1 : 0) + (manualCartReais.trim() ? 1 : 0);

  const evaluatedFiltered = useMemo(() => {
    const nowMs = Date.now();
    const q = parsedSmart.textQuery.toLowerCase();

    return coupons
      .filter((c) => {
        if (marketplaceFilter !== "ALL" && c.marketplace !== marketplaceFilter) {
          return false;
        }
        if (onlyMyProducts && c.matchingProducts.length === 0) {
          return false;
        }
        if (q) {
          const hay = `${c.code} ${c.title} ${c.description ?? ""} ${c.category} ${c.marketplace}`.toLowerCase();
          const matchedProduct = c.matchingProducts.some((p) =>
            p.title.toLowerCase().includes(q)
          );
          if (!hay.includes(q) && !matchedProduct) return false;
        }
        for (const intent of selectedIntents) {
          const text = `${c.code} ${c.title} ${c.description ?? ""}`.toLowerCase();
          if (intent === "FRETE_APP" && !/(frete|app|mobile|envio)/i.test(text)) {
            return false;
          }
          if (
            intent === "PRIMEIRA_COMPRA" &&
            !/(primeira|boas|novo|welcome|1ª)/i.test(text)
          ) {
            return false;
          }
          if (intent === "ACIMA_200" && c.minOrderCents < 20000) {
            return false;
          }
          if (intent === "EXPIRA_24H") {
            if (!c.expiresAt) return false;
            const diff = new Date(c.expiresAt).getTime() - nowMs;
            if (diff <= 0 || diff > 24 * 60 * 60 * 1000) return false;
          }
        }
        return true;
      })
      .map((c) => {
        if (effectiveCartCents === null) {
          return { coupon: c, sim: null };
        }
        const sim = calculateCouponDiscount(
          effectiveCartCents,
          {
            id: c.id,
            marketplace: c.marketplace,
            code: c.code,
            title: c.title,
            category: c.category,
            discountType: c.discountType,
            discountValue: c.discountValue,
            minOrderCents: c.minOrderCents,
            maxDiscountCents: c.maxDiscountCents,
            affiliateLandingUrl: c.resolvedAffiliateUrl,
            expiresAt: c.expiresAt,
            isVerified: c.isVerified,
            isActive: true,
            workedCount: 0,
            failedCount: 0,
          },
          "GERAL"
        );
        return { coupon: c, sim };
      })
      .sort((a, b) => {
        if (effectiveCartCents !== null) {
          const aEl = a.sim?.eligible ? 1 : 0;
          const bEl = b.sim?.eligible ? 1 : 0;
          if (aEl !== bEl) return bEl - aEl;
          return (b.sim?.discountCents ?? 0) - (a.sim?.discountCents ?? 0);
        }
        return b.coupon.matchingProducts.length - a.coupon.matchingProducts.length;
      });
  }, [
    coupons,
    marketplaceFilter,
    onlyMyProducts,
    parsedSmart.textQuery,
    selectedIntents,
    effectiveCartCents,
  ]);

  async function handleCopyOnly(couponCode: string) {
    try {
      await navigator.clipboard.writeText(couponCode);
      toast.success(`Cupom ${couponCode} copiado!`);
    } catch {
      toast.info(`Código: ${couponCode}`);
    }
  }

  async function handleCopyAndOpen(coupon: CouponHubItem) {
    try {
      await navigator.clipboard.writeText(coupon.code);
      toast.success(`Cupom ${coupon.code} copiado! Abrindo loja...`);
    } catch {
      toast.info(`Use o código ${coupon.code} na loja.`);
    }
    window.open(coupon.resolvedAffiliateUrl, "_blank", "noopener,noreferrer");
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/coupons/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Não foi possível remover o cupom.");
      return;
    }
    setCoupons((prev) => prev.filter((c) => c.id !== id));
    toast.success("Cupom removido.");
  }

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketplace,
          code: code.trim().toUpperCase(),
          title: title.trim(),
          description: description.trim() || null,
          category,
          discountType,
          discountValue: Number.parseInt(discountValue, 10) || 10,
          minOrderCents: Math.round(
            (Number.parseFloat(minOrderReais.replace(",", ".")) || 0) * 100
          ),
          maxDiscountCents: maxDiscountReais
            ? Math.round(
                Number.parseFloat(maxDiscountReais.replace(",", ".")) * 100
              )
            : null,
          isVerified: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao cadastrar cupom.");
        return;
      }
      toast.success(`Cupom ${data.coupon.code} adicionado!`);
      setOpen(false);
      setCode("");
      setTitle("");
      setDescription("");
      router.refresh();
      window.location.reload();
    } finally {
      setCreating(false);
    }
  }

  const currentStoreLabel =
    MARKETPLACE_OPTIONS.find((m) => m.id === marketplaceFilter)?.label ??
    "Todas as lojas";

  return (
    <div className="space-y-6">
      {/* Cabeçalho padronizado com o Dashboard */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Hub de Cupons
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
            Cupons verificados em marketplaces parceiros.
          </p>
        </div>

        {isAdmin && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="default" size="sm">
                <Plus className="h-4 w-4" />
                Cadastrar cupom
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Novo cupom no Hub</DialogTitle>
                <DialogDescription>
                  Cupons ativos entram automaticamente no motor de Melhor Preço Efetivo.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateCoupon} className="space-y-3 mt-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Marketplace</Label>
                    <NativeSelect
                      value={marketplace}
                      onChange={(e) => setMarketplace(e.target.value)}
                    >
                      <option value="MERCADO_LIVRE">Mercado Livre</option>
                      <option value="AMAZON">Amazon Brasil</option>
                      <option value="SHOPEE">Shopee</option>
                    </NativeSelect>
                  </div>
                  <div className="space-y-1">
                    <Label>Código</Label>
                    <Input
                      placeholder="Ex: RADAR15"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      className="font-mono uppercase"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Título / Regra</Label>
                  <Input
                    placeholder="Ex: 15% OFF em Eletrônicos"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label>Tipo</Label>
                    <NativeSelect
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                    >
                      <option value="PERCENT">% OFF</option>
                      <option value="FIXED">R$ Fixo</option>
                    </NativeSelect>
                  </div>
                  <div className="space-y-1">
                    <Label>
                      {discountType === "PERCENT" ? "Desconto (%)" : "Desconto (R$)"}
                    </Label>
                    <Input
                      type="number"
                      min="1"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="font-price"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Categoria</Label>
                    <NativeSelect
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="GERAL">Geral</option>
                      <option value="TECH">Tech</option>
                      <option value="AUDIO">Áudio</option>
                      <option value="CASA">Casa</option>
                      <option value="PERIFERICOS">Periféricos</option>
                      <option value="LEITURA">Leitura</option>
                    </NativeSelect>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Pedido mínimo (R$)</Label>
                    <Input
                      value={minOrderReais}
                      onChange={(e) => setMinOrderReais(e.target.value)}
                      className="font-price"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Teto desconto (R$)</Label>
                    <Input
                      value={maxDiscountReais}
                      onChange={(e) => setMaxDiscountReais(e.target.value)}
                      className="font-price"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={creating} variant="graphite">
                    {creating ? "Salvando..." : "Salvar"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* BARRA DE PESQUISA PRINCIPAL: "Qual cupom funciona no meu carrinho?" */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={smartQuery}
            onChange={(e) => setSmartQuery(e.target.value)}
            placeholder="Qual cupom funciona no meu carrinho? Digite o valor (ex: 350), código ou produto..."
            className="h-12 pl-11 pr-10 rounded-2xl bg-white/90 dark:bg-[#161C2C]/90 border-[#E2E8F0] dark:border-white/10 shadow-sm text-sm text-[#111827] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8]"
          />
          {smartQuery && (
            <button
              type="button"
              onClick={() => setSmartQuery("")}
              aria-label="Limpar busca"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* FILTROS ABAIXO DA BUSCA: Dropdown de lojas à esquerda + Ícone de filtro em dropdown à direita */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Dropdown de Marketplace */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative" ref={storeDropdownRef}>
              <button
                type="button"
                onClick={() => setStoreDropdownOpen((v) => !v)}
                aria-expanded={storeDropdownOpen}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white/90 hover:bg-white px-3.5 py-2 text-xs font-bold text-[#111827] shadow-xs transition-colors dark:border-white/15 dark:bg-white/5 dark:text-[#F8FAFC] dark:hover:bg-white/10"
              >
                <span>{currentStoreLabel}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8] transition-transform ${
                    storeDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {storeDropdownOpen && (
                <div className="absolute left-0 mt-2 w-52 rounded-2xl border border-[#E2E8F0] bg-white/95 dark:border-white/10 dark:bg-[#161C2C]/95 backdrop-blur-xl shadow-xl p-1.5 z-30 space-y-0.5 view-motion-in">
                  {MARKETPLACE_OPTIONS.map((opt) => {
                    const active = marketplaceFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setMarketplaceFilter(opt.id);
                          setStoreDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[#111827] text-white dark:bg-[#D63010]"
                            : "text-[#475569] hover:bg-[#EEF2F7] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-[#F8FAFC]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pílulas de filtros ativos (se houver) */}
            {effectiveCartCents !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] dark:bg-[#22C55E]/15 border border-[#059669]/25 dark:border-[#22C55E]/30 px-2.5 py-1 text-[11px] font-bold text-[#047857] dark:text-[#4ADE80]">
                Carrinho: {formatBRL(effectiveCartCents)}
              </span>
            )}
            {onlyMyProducts && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1EE] dark:bg-[#EA3815]/15 border border-[#EA3815]/30 px-2.5 py-1 text-[11px] font-bold text-[#D63010] dark:text-[#FF8A75]">
                <ShoppingBag className="h-3 w-3" />
                Válido nos seus produtos
                <button
                  type="button"
                  onClick={() => setOnlyMyProducts(false)}
                  className="ml-0.5 hover:opacity-75"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {selectedIntents.map((intentId) => {
              const label =
                INTENT_OPTIONS.find((i) => i.id === intentId)?.label ?? intentId;
              return (
                <span
                  key={intentId}
                  className="inline-flex items-center gap-1 rounded-full bg-white/90 dark:bg-white/10 border border-[#E2E8F0] dark:border-white/15 px-2.5 py-1 text-[11px] font-semibold text-[#111827] dark:text-[#F8FAFC]"
                >
                  {label}
                  <button
                    type="button"
                    onClick={() => toggleIntent(intentId)}
                    className="text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>

          {/* Botão Ícone de Filtro em Dropdown à direita */}
          <div className="relative" ref={filterDropdownRef}>
            <button
              type="button"
              onClick={() => setFilterDropdownOpen((v) => !v)}
              aria-expanded={filterDropdownOpen}
              aria-label="Filtros de cupons"
              title="Filtrar cupons"
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold shadow-xs transition-colors ${
                activeFiltersCount > 0 || filterDropdownOpen
                  ? "bg-[#111827] text-white border-[#111827] dark:bg-[#D63010] dark:border-[#D63010]"
                  : "bg-white/90 text-[#111827] border-[#E2E8F0] hover:bg-white dark:bg-white/5 dark:text-[#F8FAFC] dark:border-white/15 dark:hover:bg-white/10"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              {activeFiltersCount > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.2 text-[10px] font-mono">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {filterDropdownOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E2E8F0] bg-white/95 dark:border-white/10 dark:bg-[#161C2C]/95 backdrop-blur-xl shadow-xl p-3.5 z-30 space-y-3.5 view-motion-in">
                {/* Filtro: Válido nos seus produtos */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                    Seus monitoramentos
                  </p>
                  <button
                    type="button"
                    onClick={() => setOnlyMyProducts((v) => !v)}
                    className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      onlyMyProducts
                        ? "border-[#EA3815] bg-[#FFF1EE] text-[#111827] dark:bg-[#EA3815]/15 dark:text-[#F8FAFC]"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#EEF2F7] dark:border-white/10 dark:bg-white/5 dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-[#F8FAFC]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <ShoppingBag className="h-3.5 w-3.5 text-[#EA3815] dark:text-[#FF4D2D]" />
                      Válido nos seus produtos
                    </span>
                    <span
                      className={`h-4 w-4 rounded flex items-center justify-center border ${
                        onlyMyProducts
                          ? "bg-[#D63010] border-[#D63010] text-white"
                          : "border-[#CBD5E1] bg-white dark:border-white/20 dark:bg-transparent"
                      }`}
                    >
                      {onlyMyProducts && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                </div>

                {/* Filtros por intenção */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                    Intenção
                  </p>
                  <div className="space-y-1">
                    {INTENT_OPTIONS.map((opt) => {
                      const active = selectedIntents.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleIntent(opt.id)}
                          className={`w-full flex items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? "bg-[#EEF2F7] text-[#111827] font-semibold dark:bg-white/10 dark:text-[#F8FAFC]"
                              : "text-[#475569] hover:bg-[#EEF2F7] dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-[#F8FAFC]"
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span
                            className={`h-4 w-4 rounded flex items-center justify-center border ${
                              active
                                ? "bg-[#111827] border-[#111827] text-white dark:bg-[#D63010] dark:border-[#D63010]"
                                : "border-[#CBD5E1] bg-white dark:border-white/20 dark:bg-transparent"
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Valor da compra opcional */}
                <div className="space-y-1 pt-1 border-t border-[#E2E8F0] dark:border-white/10">
                  <Label className="text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                    Simular valor do carrinho (R$)
                  </Label>
                  <Input
                    value={manualCartReais}
                    onChange={(e) => setManualCartReais(e.target.value)}
                    placeholder="Ex: 350,00"
                    className="h-8 text-xs font-price"
                  />
                </div>

                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIntents([]);
                      setOnlyMyProducts(false);
                      setManualCartReais("");
                    }}
                    className="w-full text-center text-[11px] font-semibold text-[#DC2626] dark:text-[#FCA5A5] hover:underline pt-1"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* GRID DE TICKETS FÍSICOS COM PICOTES LATERAIS */}
      {evaluatedFiltered.length === 0 ? (
        <div className="glass-card border p-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
          Nenhum cupom encontrado com esses filtros.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {evaluatedFiltered.map(({ coupon, sim }) => {
            const discountHeadline =
              coupon.discountType === "PERCENT"
                ? `${coupon.discountValue}% OFF`
                : `${formatBRL(coupon.discountValue)} OFF`;

            const missingCents =
              effectiveCartCents !== null &&
              sim &&
              !sim.eligible &&
              coupon.minOrderCents > effectiveCartCents
                ? coupon.minOrderCents - effectiveCartCents
                : null;

            const expiresSoon =
              coupon.expiresAt !== null &&
              new Date(coupon.expiresAt).getTime() - Date.now() > 0 &&
              new Date(coupon.expiresAt).getTime() - Date.now() <=
                24 * 60 * 60 * 1000;

            return (
              <div
                key={coupon.id}
                className={`glass-card relative rounded-[20px] border overflow-hidden flex flex-col justify-between transition-transform hover:-translate-y-0.5 ${
                  missingCents !== null ? "opacity-70" : ""
                }`}
              >
                {/* Parte superior do ticket */}
                <div className="p-5 pb-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <MarketplaceTag marketplace={coupon.marketplace} />
                    <div className="flex items-center gap-1.5">
                      {expiresSoon && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] dark:bg-[#DC2626]/20 text-[#B91C1C] dark:text-[#FCA5A5] px-2 py-0.5 text-[10px] font-bold">
                          <Clock className="h-2.5 w-2.5" />
                          Expira hoje
                        </span>
                      )}
                      {coupon.isVerified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#047857] dark:text-[#22C55E]">
                          <CheckCircle2 className="h-3 w-3" />
                          Verificado
                        </span>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(coupon.id)}
                          title="Excluir cupom"
                          className="p-1 rounded-md text-[#64748B] hover:text-[#DC2626] dark:text-[#94A3B8] dark:hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-2xl font-extrabold font-price tracking-tight text-[#047857] dark:text-[#22C55E]">
                      {discountHeadline}
                    </p>
                    <h3 className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] mt-0.5 line-clamp-2">
                      {coupon.title}
                    </h3>
                  </div>

                  {/* Economia calculada no carrinho ou aviso de valor faltante */}
                  {sim && sim.eligible && (
                    <div className="rounded-xl bg-[#ECFDF5] dark:bg-[#22C55E]/15 border border-[#059669]/25 dark:border-[#22C55E]/30 px-3 py-2 text-xs font-bold text-[#047857] dark:text-[#4ADE80]">
                      Você economiza {formatBRL(sim.discountCents)} → paga{" "}
                      {formatBRL(sim.netPriceCents)}
                    </div>
                  )}
                  {missingCents !== null && (
                    <div className="rounded-xl bg-[#FEF3C7]/80 dark:bg-[#F59E0B]/15 border border-[#D97706]/25 dark:border-[#F59E0B]/30 px-3 py-2 text-xs font-semibold text-[#92400E] dark:text-[#FDE68A]">
                      Faltam {formatBRL(missingCents)} para ativar
                    </div>
                  )}

                  {/* Produtos do Dashboard elegíveis */}
                  {coupon.matchingProducts.length > 0 && (
                    <p className="text-[11px] font-semibold text-[#D63010] dark:text-[#FF8A75] flex items-center gap-1">
                      <ShoppingBag className="h-3 w-3 shrink-0" />
                      Válido em {coupon.matchingProducts.length}{" "}
                      {coupon.matchingProducts.length === 1
                        ? "produto seu"
                        : "produtos seus"}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    {coupon.minOrderCents > 0 && (
                      <span>Mín. {formatBRL(coupon.minOrderCents)}</span>
                    )}
                    {coupon.maxDiscountCents && (
                      <span>Teto {formatBRL(coupon.maxDiscountCents)}</span>
                    )}
                    {coupon.expiresAt && (
                      <span>Até {formatDateTimeBR(coupon.expiresAt).slice(0, 10)}</span>
                    )}
                  </div>
                </div>

                {/* Divisória picotada de ticket físico com recortes semicirculares reais */}
                <div className="relative flex items-center px-4">
                  <span
                    aria-hidden="true"
                    className="absolute -left-3 h-6 w-6 rounded-full bg-[#F6F8FC] dark:bg-[#0B0F19] border-r border-[#E2E8F0] dark:border-white/10"
                  />
                  <div className="w-full border-t-2 border-dashed border-[#E2E8F0] dark:border-white/15" />
                  <span
                    aria-hidden="true"
                    className="absolute -right-3 h-6 w-6 rounded-full bg-[#F6F8FC] dark:bg-[#0B0F19] border-l border-[#E2E8F0] dark:border-white/10"
                  />
                </div>

                {/* Canhoto inferior: código copiável + botão 1-clique "Copiar + Ir à loja" */}
                <div className="p-4 pt-4 space-y-2.5 bg-[#F6F8FC]/60 dark:bg-white/[0.02]">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#EA3815]/50 bg-white dark:bg-[#0B0F19]/80 px-3 py-2">
                    <span className="font-mono text-sm font-extrabold tracking-wider flex items-center gap-1.5 truncate text-[#111827] dark:text-[#F8FAFC]">
                      <Ticket className="h-3.5 w-3.5 shrink-0 text-[#EA3815] dark:text-[#FF4D2D]" />
                      {coupon.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyOnly(coupon.code)}
                      title="Copiar código"
                      aria-label={`Copiar código ${coupon.code}`}
                      className="p-1.5 rounded-lg text-[#475569] hover:text-[#111827] hover:bg-[#EEF2F7] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] dark:hover:bg-white/10 transition-colors shrink-0"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyAndOpen(coupon)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#D63010] hover:bg-[#C82D0E] text-white px-4 py-2.5 text-xs font-extrabold shadow-xs transition-colors"
                  >
                    <span>Copiar + Ir à loja</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
