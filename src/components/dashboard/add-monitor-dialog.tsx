"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Link2, Sparkles, Loader2, CheckCircle2, Info } from "lucide-react";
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

  const [targetPrice, setTargetPrice] = useState("");
  const [overridePrice, setOverridePrice] = useState("");
  const [minDropPercent, setMinDropPercent] = useState("10");
  const [alertChannel, setAlertChannel] = useState("TELEGRAM");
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
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Novo monitoramento por link</DialogTitle>
          <DialogDescription>
            Cole a URL completa ou encurtada (<code className="font-mono">amzn.to</code>, <code className="font-mono">br.shp.ee</code>, <code className="font-mono">meli.la</code>) do Mercado Livre, Amazon Brasil ou Shopee. Trackings antigos são limpos automaticamente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 mt-2">
          <div className="space-y-2">
            <Label htmlFor="product-url">URL do produto</Label>
            <div className="flex gap-2">
              <Input
                id="product-url"
                type="url"
                placeholder="https://www.amazon.com.br/dp/..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
              <Button
                type="button"
                variant="accent"
                onClick={() => handlePreview()}
                disabled={previewLoading}
              >
                {previewLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Analisar link
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-medium text-[#57534E]">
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
                  className="text-[11px] font-medium text-[#0B5550] hover:bg-[#0F766E]/15 bg-[#E6F4F1] px-2.5 py-0.5 rounded-full transition-colors duration-state"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {preview && (
            <div className="rounded-lg border border-[#E2DFD5] bg-[#EFECE4]/70 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <ProductThumbnail
                  imageUrl={preview.metadata.imageUrl}
                  alt={preview.metadata.title}
                  size="sm"
                  className="bg-white"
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
                  <p className="text-sm font-semibold text-[#111827] line-clamp-2">
                    {preview.metadata.title}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-bold text-[#111827] font-price">
                      {formatBRL(preview.metadata.priceCents)}
                    </span>
                    {preview.metadata.originalPriceCents && (
                      <span className="text-xs line-through text-[#78716C] font-price">
                        {formatBRL(preview.metadata.originalPriceCents)}
                      </span>
                    )}
                    {preview.metadata.sellerName && (
                      <span className="text-xs text-[#57534E]">
                        • {preview.metadata.sellerName}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-[#0B5550] bg-white rounded-md border border-[#E2DFD5] px-2.5 py-2 flex items-center gap-1.5 overflow-hidden">
                <Link2 className="h-3.5 w-3.5 text-[#0F766E] shrink-0" />
                <span className="font-semibold shrink-0">Link afiliado:</span>
                <span className="truncate font-mono text-[#141413]">
                  {preview.affiliate.affiliateUrl}
                </span>
              </div>
              {preview.isMockAdapter && (
                <div className="rounded-md border border-[#92400E]/25 bg-[#FEF3C7] p-3 space-y-2 text-xs text-[#92400E]">
                  <p className="font-semibold">
                    Preço acima é simulado (Modo Mock ativo: USE_MOCK_SCRAPERS=true)
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    Para buscar preços reais automaticamente, configure OAuth2 da API oficial do marketplace no <code>.env</code> e defina <code>USE_MOCK_SCRAPERS=false</code>. Enquanto testa no MVP, você pode informar abaixo o preço real que vê na loja:
                  </p>
                  <div className="max-w-xs">
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="Preço atual real na loja (opcional, ex: 89.90)"
                      value={overridePrice}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOverridePrice(val);
                        const num = Number.parseFloat(val.replace(",", "."));
                        if (Number.isFinite(num) && num > 0) {
                          setTargetPrice((num * 0.9).toFixed(2));
                        }
                      }}
                      className="font-price bg-white text-[#141413]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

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
              <Label htmlFor="alert-channel">Canal de alerta instantâneo</Label>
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

          <label className="flex items-center gap-2 text-xs text-[#111318] cursor-pointer rounded-md border border-[#E2DFD5] bg-[#FAF9F5] px-3 py-2.5">
            <input
              type="checkbox"
              checked={notifyOnRestock}
              onChange={(e) => setNotifyOnRestock(e.target.checked)}
              className="accent-[#D9381E]"
            />
            Avisar imediatamente se o produto esgotar e voltar ao estoque (Restock Alert)
          </label>

          <div className="rounded-lg border border-[#E2DFD5] p-3.5 space-y-3 bg-[#FAF9F5]">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#111827]">
              <Info className="h-3.5 w-3.5 text-[#0F766E]" />
              Resumo periódico opcional (restrito a E-mail ou Telegram para controle de custos)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="digest-freq" className="text-xs text-[#57534E]">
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
                <Label htmlFor="digest-channel" className="text-xs text-[#57534E]">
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

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2DFD5]">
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
