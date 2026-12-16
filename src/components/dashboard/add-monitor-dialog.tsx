"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Link2,
  Sparkles,
  Loader2,
  CheckCircle2,
  Info,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { MarketplaceTag } from "@/components/ui/marketplace-tag";
import { formatBRL, getMarketplaceMeta } from "@/lib/utils";

interface PreviewData {
  normalized: {
    marketplace: string;
    externalId: string;
    canonicalUrl: string;
    strippedParams: string[];
  };
  metadata: {
    title: string;
    imageUrl: string | null;
    priceCents: number;
    originalPriceCents: number | null;
    inStock: boolean;
    sellerName: string | null;
  };
  affiliate: {
    affiliateUrl: string;
    appliedTag: string | null;
  };
  expandedFromShortUrl?: boolean;
  isMockAdapter?: boolean;
}

const SAMPLE_URLS = [
  {
    label: "Exemplo Mercado Livre",
    url: "https://produto.mercadolivre.com.br/MLB-5283910444-monitor-gamer-lg-ultragear-27-144hz?matt_tool=11111&utm_source=old_tracker",
  },
  {
    label: "Exemplo Amazon BR",
    url: "https://www.amazon.com.br/Logitech-MX-Master-3S/dp/B09HM94VDS/ref=sr_1_1?tag=concorrente-20&utm_medium=cpc",
  },
  {
    label: "Exemplo Shopee",
    url: "https://shopee.com.br/Carregador-Baseus-GaN-65W-Turbo-i.738291044.22839401928?sp_atk=abc123&af_siteid=999",
  },
];

export function AddMonitorDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<PreviewData | null>(null);

  // Campos essenciais (visíveis por padrão)
  const [targetPrice, setTargetPrice] = useState("");
  const [alertChannel, setAlertChannel] = useState("TELEGRAM");

  // Opções avançadas (recolhidas por padrão)
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [overridePrice, setOverridePrice] = useState("");
  const [minDropPercent, setMinDropPercent] = useState("10");
  const [digestFrequency, setDigestFrequency] = useState("NONE");
  const [digestChannel, setDigestChannel] = useState("EMAIL");
  const [cooldownHours, setCooldownHours] = useState("24");
  const [notifyOnRestock, setNotifyOnRestock] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function handlePreview(targetUrl?: string) {
    const candidate = (targetUrl ?? url).trim();
    if (!candidate) {
      toast.error("Cole uma URL de produto primeiro.");
      return;
    }
    setPreviewLoading(true);
    setPreview(null);
    try {
      const res = await fetch("/api/products/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: candidate }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível analisar esta URL.");
        return;
      }
      setPreview(data);
      const suggestedTarget = ((data.metadata.priceCents * 0.9) / 100).toFixed(2);
      setTargetPrice(suggestedTarget);
      toast.success(
        `${getMarketplaceMeta(data.normalized.marketplace).label} identificado!`
      );
    } catch {
      toast.error("Erro de rede ao analisar URL.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const targetNum = targetPrice
        ? Number.parseFloat(targetPrice.replace(",", "."))
        : null;
      const overrideNum = overridePrice
        ? Number.parseFloat(overridePrice.replace(",", "."))
        : null;
      const dropNum = minDropPercent
        ? Number.parseFloat(minDropPercent.replace(",", "."))
        : null;

      const res = await fetch("/api/monitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          ...(overrideNum && Number.isFinite(overrideNum)
            ? { overridePriceReais: overrideNum }
            : {}),
          targetPriceReais:
            targetNum && Number.isFinite(targetNum) ? targetNum : null,
          minDropPercent: dropNum && Number.isFinite(dropNum) ? dropNum : null,
          alertChannel,
          digestFrequency,
          digestChannel: digestFrequency === "NONE" ? null : digestChannel,
          cooldownHours: Number.parseInt(cooldownHours, 10) || 24,
          notifyOnRestock,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao salvar monitoramento.");
        return;
      }
      toast.success("Monitoramento cadastrado com sucesso!");
      setOpen(false);
      setUrl("");
      setOverridePrice("");
      setPreview(null);
      setShowAdvanced(false);
      router.refresh();
    } catch {
      toast.error("Erro de rede ao salvar monitoramento.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" />
          Monitorar produto
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl w-[calc(100vw-2rem)]">
        <DialogHeader className="min-w-0">
          <DialogTitle>Novo monitoramento por link</DialogTitle>
          <DialogDescription className="break-words">
            Cole o link do produto (incluindo links curtos como{" "}
            <code className="font-mono text-xs">meli.la</code> ou{" "}
            <code className="font-mono text-xs">mercadolivre.com/sec</code>) e defina seu preço-alvo.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-1 min-w-0 w-full">
          {/* 1. URL do produto */}
          <div className="space-y-2 min-w-0">
            <Label htmlFor="product-url">URL do produto</Label>
            <div className="flex gap-2 min-w-0">
              <Input
                id="product-url"
                type="url"
                placeholder="https://produto.mercadolivre.com.br/MLB-..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="min-w-0 flex-1"
                required
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => handlePreview()}
                disabled={previewLoading}
                className="shrink-0"
              >
                {previewLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-[#EA3815]" />
                )}
                Analisar
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8]">
                Testar rápido:
              </span>
              {SAMPLE_URLS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setUrl(sample.url);
                    handlePreview(sample.url);
                  }}
                  className="text-[11px] font-medium text-[#111827] bg-[#EEF2F7] hover:bg-[#E2E8F0] dark:bg-white/10 dark:text-[#F8FAFC] dark:hover:bg-white/15 px-2.5 py-0.5 rounded-full transition-colors duration-state"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {preview && (
            <div className="min-w-0 w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] dark:border-white/10 dark:bg-[#0B0F19]/70 p-4 space-y-3">
              <div className="flex items-start gap-3 min-w-0">
                <ProductThumbnail
                  imageUrl={preview.metadata.imageUrl}
                  alt={preview.metadata.title}
                  size="sm"
                  className="bg-white dark:bg-[#161C2C]"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <MarketplaceTag marketplace={preview.normalized.marketplace} />
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      {preview.metadata.inStock ? "Em estoque" : "Indisponível"}
                    </Badge>
                    {preview.expandedFromShortUrl && (
                      <Badge variant="accent">Link curto expandido</Badge>
                    )}
                    {preview.normalized.strippedParams.length > 0 && (
                      <Badge variant="outline">
                        {preview.normalized.strippedParams.length} tracking(s) limpo(s)
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] line-clamp-2">
                    {preview.metadata.title}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold text-[#111827] dark:text-[#F8FAFC] font-price">
                      {formatBRL(preview.metadata.priceCents)}
                    </span>
                    {preview.metadata.originalPriceCents && (
                      <span className="text-xs line-through text-[#475569] dark:text-[#94A3B8] font-price">
                        {formatBRL(preview.metadata.originalPriceCents)}
                      </span>
                    )}
                    {preview.metadata.sellerName && (
                      <span className="text-xs text-[#475569] dark:text-[#94A3B8]">
                        • {preview.metadata.sellerName}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="w-full min-w-0 text-[11px] text-[#475569] dark:text-[#94A3B8] bg-white dark:bg-[#161C2C] rounded-lg border border-[#E2E8F0] dark:border-white/10 px-2.5 py-2 flex items-center gap-1.5 overflow-hidden">
                <Link2 className="h-3.5 w-3.5 text-[#047857] dark:text-[#22C55E] shrink-0" />
                <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] shrink-0">
                  Link afiliado:
                </span>
                <span className="min-w-0 flex-1 truncate font-mono">
                  {preview.affiliate.affiliateUrl}
                </span>
              </div>
              {preview.isMockAdapter && (
                <div className="rounded-lg border border-[#92400E]/25 bg-[#FEF3C7] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/15 p-3 space-y-2 text-xs text-[#92400E] dark:text-[#FDE68A]">
                  <p className="font-semibold">
                    Preço simulado (Modo Mock ativo: USE_MOCK_SCRAPERS=true)
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    Enquanto testa em ambiente local, você pode informar o preço atual real visto na loja:
                  </p>
                  <div className="max-w-xs">
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="Preço atual real (opcional, ex: 89.90)"
                      value={overridePrice}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOverridePrice(val);
                        const num = Number.parseFloat(val.replace(",", "."));
                        if (Number.isFinite(num) && num > 0) {
                          setTargetPrice((num * 0.9).toFixed(2));
                        }
                      }}
                      className="font-price"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. Preço-alvo + 3. Canal de alerta (padrão limpo) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="target-price">Preço-alvo (avisar se &lt;= R$)</Label>
              <Input
                id="target-price"
                type="number"
                step="0.01"
                min="1"
                placeholder="Ex: 1499.00"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                className="font-price"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="alert-channel">Canal de alerta</Label>
              <NativeSelect
                id="alert-channel"
                value={alertChannel}
                onChange={(e) => setAlertChannel(e.target.value)}
              >
                <option value="TELEGRAM">Telegram</option>
                <option value="EMAIL">E-mail</option>
                <option value="WHATSAPP">WhatsApp</option>
              </NativeSelect>
            </div>
          </div>

          {/* Opções avançadas recolhidas por padrão */}
          <div className="rounded-xl border border-[#E2E8F0] dark:border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F8FAFC] bg-[#F6F8FC] dark:bg-white/5 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Opções avançadas (queda %, cooldown, restock e resumo)
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-state ${
                  showAdvanced ? "rotate-180" : ""
                }`}
              />
            </button>

            {showAdvanced && (
              <div className="p-4 space-y-4 border-t border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#161C2C] view-motion-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="min-drop">Queda percentual mínima (%)</Label>
                    <Input
                      id="min-drop"
                      type="number"
                      step="1"
                      min="1"
                      max="95"
                      placeholder="Ex: 10"
                      value={minDropPercent}
                      onChange={(e) => setMinDropPercent(e.target.value)}
                      className="font-price"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cooldown">Cooldown anti-spam (horas)</Label>
                    <Input
                      id="cooldown"
                      type="number"
                      min="1"
                      max="168"
                      value={cooldownHours}
                      onChange={(e) => setCooldownHours(e.target.value)}
                      className="font-price"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-[#111827] dark:text-[#F8FAFC] cursor-pointer rounded-lg border border-[#E2E8F0] dark:border-white/10 bg-[#F6F8FC] dark:bg-white/5 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={notifyOnRestock}
                    onChange={(e) => setNotifyOnRestock(e.target.checked)}
                    className="accent-[#EA3815]"
                  />
                  Avisar imediatamente se o produto esgotar e voltar ao estoque (Restock Alert)
                </label>

                <div className="rounded-lg border border-[#E2E8F0] dark:border-white/10 p-3.5 space-y-3 bg-[#F6F8FC] dark:bg-white/5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#111827] dark:text-[#F8FAFC]">
                    <Info className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                    Resumo periódico opcional (E-mail ou Telegram)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label
                        htmlFor="digest-freq"
                        className="text-xs text-[#475569] dark:text-[#94A3B8]"
                      >
                        Frequência do resumo
                      </Label>
                      <NativeSelect
                        id="digest-freq"
                        value={digestFrequency}
                        onChange={(e) => setDigestFrequency(e.target.value)}
                      >
                        <option value="NONE">Desativado</option>
                        <option value="DAILY">Diário</option>
                        <option value="WEEKLY">Semanal</option>
                        <option value="MONTHLY">Mensal</option>
                      </NativeSelect>
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor="digest-channel"
                        className="text-xs text-[#475569] dark:text-[#94A3B8]"
                      >
                        Canal do resumo
                      </Label>
                      <NativeSelect
                        id="digest-channel"
                        value={digestChannel}
                        onChange={(e) => setDigestChannel(e.target.value)}
                        disabled={digestFrequency === "NONE"}
                      >
                        <option value="EMAIL">E-mail</option>
                        <option value="TELEGRAM">Telegram</option>
                      </NativeSelect>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Salvando..." : "Salvar monitoramento"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
