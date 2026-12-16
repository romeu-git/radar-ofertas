"use client";

import { useEffect, useState } from "react";
import {
  Puzzle,
  Download,
  CheckCircle2,
  X,
  Chrome,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ExtensionBanner({ enabled = false }: { enabled?: boolean }) {
  const [installedVersion, setInstalledVersion] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    // 1. Checagem síncrona via atributo DOM injetado pelo bridge.js da extensão
    const domAttr = document.documentElement.dataset.radarExtension;
    if (domAttr) {
      setInstalledVersion(domAttr);
      setChecked(true);
      return;
    }

    // 2. Handshake assíncrono via postMessage (cobre scripts carregados após hidratação)
    function handleMessage(event: MessageEvent) {
      if (event.source !== window) return;
      if (event.data?.type === "RADAR_EXTENSION_PRESENT") {
        setInstalledVersion(String(event.data.version ?? "0.1.0"));
      }
    }

    window.addEventListener("message", handleMessage);
    window.postMessage({ type: "RADAR_EXTENSION_PING" }, "*");

    const timer = window.setTimeout(() => {
      setChecked(true);
    }, 350);

    return () => {
      window.removeEventListener("message", handleMessage);
      window.clearTimeout(timer);
    };
  }, [enabled]);

  // Congelado na v1 por padrão (ver AGENTS.md / design-system.md)
  if (!enabled) {
    return null;
  }

  if (!checked && !installedVersion) {
    return null;
  }

  // Usuário JÁ possui a extensão instalada
  if (installedVersion) {
    return (
      <div className="rounded-xl border border-[#047857]/25 bg-[#ECFDF5] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#047857]">
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Extensão Radar de Ofertas v{installedVersion} detectada no navegador — cupons automáticos ativos no Mercado Livre, Amazon Brasil e Shopee.
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/80 border border-[#047857]/20 px-2.5 py-0.5 text-[11px] font-bold">
          <Sparkles className="h-3 w-3" />
          Ativa
        </span>
      </div>
    );
  }

  if (dismissed) {
    return null;
  }

  // Usuário AINDA NÃO possui a extensão — exibe banner de instalação
  return (
    <div className="rounded-xl border border-[#D9381E]/25 bg-gradient-to-r from-[#FFF1EE] via-white to-[#EFF6FF] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_2px_10px_rgba(217,56,30,0.06)]">
      <div className="flex items-start sm:items-center gap-3.5">
        <div className="h-11 w-11 rounded-xl bg-[#111318] text-white flex items-center justify-center shrink-0 shadow-sm">
          <Puzzle className="h-5 w-5 text-[#FF4D2D]" />
        </div>
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-[#111318]">
              Aplique o melhor cupom automaticamente no checkout
            </p>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#D9381E] text-white">
              Extensão não detectada
            </span>
          </div>
          <p className="text-xs text-[#4B5563]">
            Instale nossa extensão gratuita para Chrome e Edge: ela detecta o produto no Mercado Livre, Amazon Brasil e Shopee e aplica o cupom vencedor sem você digitar nada.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Dialog>
          <DialogTrigger asChild>
            <Button size="sm">
              <Download className="h-3.5 w-3.5" />
              Baixar extensão grátis
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Chrome className="h-5 w-5 text-[#D9381E]" />
                Instalar Extensão Radar de Ofertas (Chrome / Edge)
              </DialogTitle>
              <DialogDescription>
                Enquanto não publicamos na Chrome Web Store, você pode carregar a extensão oficial diretamente pelo modo desenvolvedor em menos de 30 segundos.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-sm text-[#111318] mt-2">
              <div className="rounded-lg bg-[#F8F9FC] border border-[#E5E7EB] p-3.5 space-y-2 text-xs">
                <p className="font-bold text-[#111318]">Passo a passo:</p>
                <ol className="list-decimal list-inside space-y-1.5 text-[#4B5563]">
                  <li>
                    Abra <code className="font-mono bg-white px-1.5 py-0.5 rounded border">chrome://extensions</code> (ou <code className="font-mono bg-white px-1.5 py-0.5 rounded border">edge://extensions</code>).
                  </li>
                  <li>
                    Ative o <strong>Modo do desenvolvedor</strong> no canto superior direito.
                  </li>
                  <li>
                    Clique em <strong>Carregar sem compactação</strong> e selecione a pasta:
                    <div className="mt-1 font-mono text-[11px] bg-[#111318] text-[#FF8A75] p-2 rounded break-all">
                      extensions/radar-ofertas-coupons
                    </div>
                  </li>
                  <li>
                    Recarregue esta página — este banner detectará automaticamente a extensão via handshake <code className="font-mono">data-radar-extension</code>!
                  </li>
                </ol>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1.5 rounded-md text-[#6B7280] hover:bg-white hover:text-[#111318] transition-colors"
          aria-label="Dispensar aviso da extensão"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
