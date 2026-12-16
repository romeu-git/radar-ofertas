"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import type { BulkImportItemResult } from "@/app/api/monitors/bulk/route";

const SAMPLE_BULK = [
  "https://produto.mercadolivre.com.br/MLB-5283910444-monitor-gamer-lg-ultragear-27-144hz",
  "https://www.amazon.com.br/dp/B09HM94VDS?tag=old-20",
  "https://shopee.com.br/Carregador-Baseus-GaN-65W-i.738291044.22839401928",
].join("\n");

export function BulkImportDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [urlsText, setUrlsText] = useState("");
  const [minDropPercent, setMinDropPercent] = useState("10");
  const [alertChannel, setAlertChannel] = useState("TELEGRAM");
  const [notifyOnRestock, setNotifyOnRestock] = useState(true);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<BulkImportItemResult[] | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResults(null);
    try {
      const res = await fetch("/api/monitors/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          urlsText,
          minDropPercent: Number.parseFloat(minDropPercent) || 10,
          alertChannel,
          notifyOnRestock,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro na importação em massa.");
        return;
      }
      setResults(data.results);
      toast.success(
        `Importação concluída: ${data.createdCount} criado(s), ${data.existingCount} já monitorado(s), ${data.invalidCount} inválido(s).`
      );
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="h-4 w-4" />
          Importar em massa
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importação em Massa de Links (até 20 URLs)</DialogTitle>
          <DialogDescription>
            Cole uma URL por linha (ou separadas por vírgula / CSV) do Mercado Livre, Amazon Brasil ou Shopee. Cada link é normalizado, limpo de tracking e monitorado automaticamente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="bulk-urls">Lista de URLs</Label>
              <button
                type="button"
                onClick={() => setUrlsText(SAMPLE_BULK)}
                className="text-xs font-semibold text-[#D63010] dark:text-[#FF4D2D] hover:underline"
              >
                Preencher 3 exemplos
              </button>
            </div>
            <Textarea
              id="bulk-urls"
              rows={5}
              placeholder={"https://www.amazon.com.br/dp/...\nhttps://produto.mercadolivre.com.br/MLB-...\nhttps://shopee.com.br/..."}
              value={urlsText}
              onChange={(e) => setUrlsText(e.target.value)}
              className="font-mono text-xs"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="bulk-drop">Queda mínima padrão (%)</Label>
              <Input
                id="bulk-drop"
                type="number"
                min="1"
                max="95"
                value={minDropPercent}
                onChange={(e) => setMinDropPercent(e.target.value)}
                className="font-price"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bulk-channel">Canal de alerta</Label>
              <NativeSelect
                id="bulk-channel"
                value={alertChannel}
                onChange={(e) => setAlertChannel(e.target.value)}
              >
                <option value="TELEGRAM">Telegram</option>
                <option value="EMAIL">E-mail</option>
                <option value="WHATSAPP">WhatsApp</option>
              </NativeSelect>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#111827] dark:text-[#F8FAFC] cursor-pointer">
            <input
              type="checkbox"
              checked={notifyOnRestock}
              onChange={(e) => setNotifyOnRestock(e.target.checked)}
              className="accent-[#EA3815]"
            />
            Avisar também quando um item esgotado voltar ao estoque
          </label>

          {results && (
            <div className="rounded-lg border border-[#E2E8F0] dark:border-white/10 bg-[#F6F8FC] dark:bg-white/5 p-3 space-y-1.5 max-h-48 overflow-y-auto">
              {results.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[#E2E8F0] dark:border-white/10 last:border-b-0"
                >
                  <span className="truncate text-[#111827] dark:text-[#F8FAFC] font-medium">
                    {r.title ?? r.url}
                  </span>
                  <Badge
                    variant={
                      r.status === "CREATED"
                        ? "success"
                        : r.status === "EXISTING"
                          ? "secondary"
                          : "destructive"
                    }
                    className="shrink-0"
                  >
                    {r.status === "CREATED" ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        Criado
                      </>
                    ) : r.status === "EXISTING" ? (
                      "Já existe"
                    ) : (
                      <>
                        <AlertCircle className="h-3 w-3" />
                        {r.status === "LIMIT_REACHED" ? "Limite" : "Inválido"}
                      </>
                    )}
                  </Badge>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Fechar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {loading ? "Importando..." : "Importar links"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
