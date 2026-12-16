"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Send,
  Plus,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Trash2,
  Webhook,
  Loader2,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatBRL, formatDateTimeBR, getMarketplaceMeta } from "@/lib/utils";

export interface BroadcastOfferDTO {
  id: string;
  source: string;
  marketplace: string;
  title: string;
  imageUrl: string | null;
  originalPriceCents: number;
  promoPriceCents: number;
  discountPercent: number;
  couponCode: string | null;
  affiliateUrl: string;
  isHistoricalLow: boolean;
  isFakePromoFlagged: boolean;
  formattedMessage: string;
  status: string;
  sentAt: string | null;
  createdAt: string;
  dispatches: Array<{
    id: string;
    provider: string;
    status: string;
    dispatchedAt: string;
    channelName: string;
  }>;
}

export interface BroadcastChannelDTO {
  id: string;
  name: string;
  provider: string;
  webhookUrl: string;
  targetId: string;
  isActive: boolean;
}

interface GroupsClientProps {
  offers: BroadcastOfferDTO[];
  channels: BroadcastChannelDTO[];
}

type StatusTab = "ALL" | "PENDING" | "SENT" | "DISCARDED";

export function GroupsClient({ offers, channels }: GroupsClientProps) {
  const router = useRouter();
  const [statusTab, setStatusTab] = useState<StatusTab>("ALL");
  const [selectedChannels, setSelectedChannels] = useState<string[]>(
    channels.filter((c) => c.isActive).map((c) => c.id)
  );
  const [draftMessages, setDraftMessages] = useState<Record<string, string>>({});
  const [draftCoupons, setDraftCoupons] = useState<Record<string, string>>({});
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  // Modal Oferta Manual
  const [manualOpen, setManualOpen] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualOriginal, setManualOriginal] = useState("");
  const [manualPromo, setManualPromo] = useState("");
  const [manualCoupon, setManualCoupon] = useState("");
  const [creatingManual, setCreatingManual] = useState(false);

  // Modal Novo Webhook
  const [webhookOpen, setWebhookOpen] = useState(false);
  const [whName, setWhName] = useState("");
  const [whProvider, setWhProvider] = useState("TELEGRAM_BOT");
  const [whUrl, setWhUrl] = useState("");
  const [whTargetId, setWhTargetId] = useState("");
  const [whToken, setWhToken] = useState("");
  const [creatingWh, setCreatingWh] = useState(false);

  const counts = {
    ALL: offers.length,
    PENDING: offers.filter((o) => o.status === "PENDING").length,
    SENT: offers.filter((o) => o.status === "SENT").length,
    DISCARDED: offers.filter((o) => o.status === "DISCARDED").length,
  };

  const visibleOffers = offers.filter((o) =>
    statusTab === "ALL" ? true : o.status === statusTab
  );

  function toggleChannel(id: string) {
    setSelectedChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  }

  async function handleUpdateCoupon(offer: BroadcastOfferDTO) {
    const couponCode = draftCoupons[offer.id] ?? offer.couponCode ?? "";
    const res = await fetch(`/api/admin/broadcasts/${offer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ couponCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Erro ao aplicar cupom.");
      return;
    }
    setDraftMessages((prev) => ({
      ...prev,
      [offer.id]: data.offer.formattedMessage,
    }));
    toast.success("Cupom aplicado e preview atualizado!");
    router.refresh();
  }

  async function handleDispatch(offer: BroadcastOfferDTO) {
    if (selectedChannels.length === 0) {
      toast.error(
        "Selecione pelo menos um canal de destino (Telegram ou WhatsApp)."
      );
      return;
    }
    setDispatchingId(offer.id);
    try {
      const res = await fetch(`/api/admin/broadcasts/${offer.id}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelIds: selectedChannels,
          formattedMessage: draftMessages[offer.id] ?? offer.formattedMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao disparar oferta.");
        return;
      }
      toast.success(
        `Oferta aprovada e disparada para ${selectedChannels.length} grupo(s)!`
      );
      router.refresh();
    } finally {
      setDispatchingId(null);
    }
  }

  async function handleDiscard(offerId: string) {
    const res = await fetch(`/api/admin/broadcasts/${offerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "DISCARDED" }),
    });
    if (res.ok) {
      toast.success("Oferta descartada.");
      router.refresh();
    }
  }

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    const orig = Number.parseFloat(manualOriginal.replace(",", "."));
    const promo = Number.parseFloat(manualPromo.replace(",", "."));
    if (promo >= orig) {
      toast.error("O preço promocional ('Por') deve ser menor que o preço 'De'.");
      return;
    }

    setCreatingManual(true);
    try {
      const res = await fetch("/api/admin/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: manualUrl.trim(),
          title: manualTitle.trim() || undefined,
          originalPriceReais: orig,
          promoPriceReais: promo,
          couponCode: manualCoupon.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao cadastrar oferta manual.");
        return;
      }
      toast.success("Oferta manual criada com link de afiliado!");
      setManualOpen(false);
      setManualUrl("");
      setManualTitle("");
      setManualOriginal("");
      setManualPromo("");
      setManualCoupon("");
      router.refresh();
    } finally {
      setCreatingManual(false);
    }
  }

  async function handleCreateWebhook(e: React.FormEvent) {
    e.preventDefault();
    setCreatingWh(true);
    try {
      const res = await fetch("/api/admin/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: whName,
          provider: whProvider,
          webhookUrl: whUrl,
          targetId: whTargetId,
          authToken: whToken,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao adicionar canal.");
        return;
      }
      toast.success("Canal/webhook cadastrado com segurança HTTPS!");
      setWebhookOpen(false);
      setWhName("");
      setWhUrl("");
      setWhTargetId("");
      setWhToken("");
      router.refresh();
    } finally {
      setCreatingWh(false);
    }
  }

  function copyMessage(text: string) {
    navigator.clipboard.writeText(text);
    toast.success("Copy copiada para a área de transferência!");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div className="space-y-1">
          <p className="label-caps text-[#047857]">Broadcast &amp; Curadoria</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Central de Grupos (WhatsApp &amp; Telegram)
          </h1>
          <p className="text-sm text-[#57534E]">
            Aprove quedas reais detectadas automaticamente ou crie posts manuais com cupom e link de afiliado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={webhookOpen} onOpenChange={setWebhookOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Webhook className="h-4 w-4" />
                Novo webhook
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Configurar destino de broadcast</DialogTitle>
                <DialogDescription>
                  Compatível com Telegram Bot API, Evolution API (WhatsApp) e WhatsApp Cloud API. Apenas endpoints HTTPS públicos são permitidos.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateWebhook} className="space-y-3 mt-2">
                <div className="space-y-1">
                  <Label>Nome do grupo / canal</Label>
                  <Input
                    placeholder="Ex: Grupo VIP Ofertas WhatsApp"
                    value={whName}
                    onChange={(e) => setWhName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Provedor</Label>
                  <NativeSelect
                    value={whProvider}
                    onChange={(e) => setWhProvider(e.target.value)}
                  >
                    <option value="TELEGRAM_BOT">Telegram Bot API</option>
                    <option value="EVOLUTION_API">Evolution API (WhatsApp)</option>
                    <option value="WHATSAPP_CLOUD">WhatsApp Cloud API</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Webhook URL (HTTPS)</Label>
                  <Input
                    type="url"
                    placeholder="https://api.telegram.org/bot.../sendMessage"
                    value={whUrl}
                    onChange={(e) => setWhUrl(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Chat ID / Group JID</Label>
                  <Input
                    placeholder="-1001928374655 ou 120363...@g.us"
                    value={whTargetId}
                    onChange={(e) => setWhTargetId(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Token / API Key (vazio = modo simulado seguro)</Label>
                  <Input
                    type="password"
                    value={whToken}
                    onChange={(e) => setWhToken(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setWebhookOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={creatingWh}>
                    {creatingWh ? "Salvando..." : "Salvar destino"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={manualOpen} onOpenChange={setManualOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Nova oferta com cupom
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Inserir oferta manual com cupom</DialogTitle>
                <DialogDescription>
                  O link será normalizado e reescrito automaticamente com sua tag de afiliado.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateManual} className="space-y-3 mt-2">
                <div className="space-y-1">
                  <Label>URL do produto (ML, Amazon BR ou Shopee)</Label>
                  <Input
                    type="url"
                    placeholder="https://www.amazon.com.br/dp/B0CFPWLGF2"
                    value={manualUrl}
                    onChange={(e) => setManualUrl(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Título (opcional — preenchido via adapter se vazio)</Label>
                  <Input
                    placeholder="Ex: Kindle Paperwhite 16GB com Cupom Relâmpago"
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Preço &ldquo;De&rdquo; (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="849.00"
                      value={manualOriginal}
                      onChange={(e) => setManualOriginal(e.target.value)}
                      className="font-price"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Preço &ldquo;Por&rdquo; (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="649.00"
                      value={manualPromo}
                      onChange={(e) => setManualPromo(e.target.value)}
                      className="font-price"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Cupom (opcional)</Label>
                  <Input
                    placeholder="Ex: RELAMPAGO50"
                    value={manualCoupon}
                    onChange={(e) => setManualCoupon(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setManualOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={creatingManual}>
                    {creatingManual ? "Gerando preview..." : "Adicionar à fila"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Destinos configurados */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">
            Destinos ativos para disparo (webhooks)
          </CardTitle>
          <CardDescription>
            Marque os grupos que receberão a oferta ao clicar em &ldquo;Aprovar e disparar&rdquo;.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5">
          {channels.map((ch) => {
            const checked = selectedChannels.includes(ch.id);
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => toggleChannel(ch.id)}
                className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors duration-state ${
                  checked
                    ? "border-[#047857] dark:border-[#22C55E] bg-[#ECFDF5]/70 dark:bg-[#22C55E]/15 text-[#111827] dark:text-[#F8FAFC]"
                    : "border-[#E2E8F0] bg-white text-[#57534E] hover:border-[#CBC6B8]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  readOnly
                  className="pointer-events-none accent-[#047857]"
                />
                <div>
                  <p className="font-semibold text-[#111827] dark:text-[#F8FAFC]">{ch.name}</p>
                  <p className="text-[11px] font-mono text-[#57534E]">
                    {ch.provider} • {ch.targetId}
                  </p>
                </div>
              </button>
            );
          })}
        </CardContent>
      </Card>

      {/* Abas de filtro por status (Melhoria D10) */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#EEF2F7] border border-[#E2E8F0] w-fit">
        {(
          [
            { id: "ALL", label: "Todas" },
            { id: "PENDING", label: "Aguardando aprovação" },
            { id: "SENT", label: "Disparadas" },
            { id: "DISCARDED", label: "Descartadas" },
          ] as const
        ).map((tab) => {
          const active = statusTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-state ${
                active
                  ? "bg-[#111827] text-[#F6F8FC]"
                  : "text-[#475569] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-price text-[11px] ${
                  active ? "text-[#F6F8FC]/80" : "text-[#78716C]"
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Fila de Ofertas */}
      {visibleOffers.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
              Nenhuma oferta nesta aba.
            </p>
            <p className="text-xs text-[#57534E]">
              Simule uma queda real no Worker ou clique em &ldquo;Nova oferta com cupom&rdquo;.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleOffers.map((offer) => {
            const mkt = getMarketplaceMeta(offer.marketplace);
            const currentMessage =
              draftMessages[offer.id] ?? offer.formattedMessage;
            const currentCoupon = draftCoupons[offer.id] ?? offer.couponCode ?? "";

            return (
              <Card key={offer.id}>
                <CardContent className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Metadados e Edição */}
                  <div className="lg:col-span-7 space-y-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${mkt.badgeClass}`}
                      >
                        {mkt.label}
                      </span>
                      <Badge
                        variant={
                          offer.status === "SENT"
                            ? "success"
                            : offer.status === "DISCARDED"
                              ? "secondary"
                              : "warning"
                        }
                      >
                        {offer.status === "SENT"
                          ? "Disparado"
                          : offer.status === "DISCARDED"
                            ? "Descartado"
                            : "Aguardando Aprovação"}
                      </Badge>
                      <Badge variant="outline">
                        {offer.source === "AUTO_DROP" ? "Detectado Auto" : "Manual"}
                      </Badge>
                      {offer.isHistoricalLow && (
                        <Badge variant="success">
                          <Sparkles className="h-3 w-3" />
                          Menor histórico
                        </Badge>
                      )}
                      {offer.isFakePromoFlagged && (
                        <Badge variant="destructive">
                          <AlertTriangle className="h-3 w-3" />
                          Sinal de Falsa Promo
                        </Badge>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-[#111827] dark:text-[#F8FAFC]">
                      {offer.title}
                    </h3>

                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="text-sm line-through text-[#78716C] font-price">
                        De {formatBRL(offer.originalPriceCents)}
                      </span>
                      <span className="text-xl font-bold text-[#065F46] font-price">
                        Por {formatBRL(offer.promoPriceCents)}
                      </span>
                      <Badge variant="success" className="font-price">
                        -{Math.round(offer.discountPercent)}% OFF
                      </Badge>
                    </div>

                    <div className="flex items-end gap-2 max-w-sm">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs text-[#57534E] flex items-center gap-1">
                          <Tag className="h-3 w-3 text-[#047857]" />
                          Cupom opcional
                        </Label>
                        <Input
                          placeholder="Ex: CUPOM15"
                          value={currentCoupon}
                          onChange={(e) =>
                            setDraftCoupons((prev) => ({
                              ...prev,
                              [offer.id]: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleUpdateCoupon(offer)}
                      >
                        Aplicar
                      </Button>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-[#57534E]">
                        Copy da mensagem (editável)
                      </Label>
                      <Textarea
                        rows={6}
                        value={currentMessage}
                        onChange={(e) =>
                          setDraftMessages((prev) => ({
                            ...prev,
                            [offer.id]: e.target.value,
                          }))
                        }
                        className="font-mono text-xs bg-[#F6F8FC]"
                      />
                    </div>

                    {offer.dispatches.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <p className="label-caps text-[#57534E]">
                          Últimos disparos
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {offer.dispatches.map((d) => (
                            <Badge
                              key={d.id}
                              variant="outline"
                              className="text-[11px] font-normal"
                            >
                              <CheckCircle2 className="h-3 w-3 text-[#065F46]" />
                              {d.channelName} ({d.status}) •{" "}
                              {formatDateTimeBR(d.dispatchedAt)}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Preview Estilo Grupo + Botões */}
                  <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#EEF2F7] p-4 space-y-2.5">
                      <p className="label-caps text-[#047857]">
                        Preview do Post no Grupo
                      </p>
                      <div className="rounded-md bg-white dark:bg-[#0B0F19]/80 p-4 text-xs text-[#111827] dark:text-[#F8FAFC] whitespace-pre-wrap leading-relaxed border border-[#E2E8F0] dark:border-white/10 break-words shadow-xs">
                        {currentMessage}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => copyMessage(currentMessage)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </Button>
                      {offer.status !== "DISCARDED" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDiscard(offer.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Descartar
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="success"
                        size="sm"
                        disabled={dispatchingId === offer.id}
                        onClick={() => handleDispatch(offer)}
                      >
                        {dispatchingId === offer.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Aprovar e Disparar
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
