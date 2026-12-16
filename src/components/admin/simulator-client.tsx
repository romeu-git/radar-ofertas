"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play,
  TrendingDown,
  AlertTriangle,
  Loader2,
  Clock,
  CheckCircle2,
  Megaphone,
  Bell,
  Mail,
  PackageCheck,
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
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import {
  formatBRL,
  formatDateTimeBR,
  formatPercent,
  getMarketplaceMeta,
} from "@/lib/utils";
import type { CheckPricesRunSummary } from "@/lib/jobs/check-prices.service";
import type { SendDigestsSummary } from "@/lib/jobs/send-digests.service";

interface AdminSimulatorProps {
  products: Array<{
    id: string;
    title: string;
    marketplace: string;
    currentPriceCents: number;
  }>;
  recentRuns: Array<{
    id: string;
    triggerSource: string;
    simulationMode: string | null;
    productsChecked: number;
    snapshotsCreated: number;
    alertsTriggered: number;
    alertsSkipped: number;
    broadcastsQueued: number;
    durationMs: number;
    createdAt: string;
  }>;
}

export function AdminSimulatorClient({
  products,
  recentRuns,
}: AdminSimulatorProps) {
  const router = useRouter();
  const [selectedProductId, setSelectedProductId] = useState("ALL");
  const [simulationMode, setSimulationMode] = useState("FORCE_DROP");
  const [bypassCooldown, setBypassCooldown] = useState(false);
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState<CheckPricesRunSummary | null>(null);
  const [digestFreq, setDigestFreq] = useState("ALL");
  const [forceDigest, setForceDigest] = useState(false);
  const [runningDigests, setRunningDigests] = useState(false);
  const [digestResult, setDigestResult] = useState<SendDigestsSummary | null>(null);

  async function executeDigests() {
    setRunningDigests(true);
    try {
      const res = await fetch("/api/cron/send-digests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(digestFreq !== "ALL" ? { frequency: digestFreq } : {}),
          force: forceDigest,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao executar resumos periódicos.");
        return;
      }
      setDigestResult(data.summary);
      toast.success(
        `Resumos processados: ${data.summary.digestsSent} enviado(s) em ${data.summary.durationMs}ms!`
      );
      router.refresh();
    } catch {
      toast.error("Falha de rede ao disparar resumos periódicos.");
    } finally {
      setRunningDigests(false);
    }
  }

  async function executeCheck(overrideMode?: string) {
    setRunning(true);
    try {
      const mode = overrideMode ?? simulationMode;
      const res = await fetch("/api/cron/check-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(selectedProductId !== "ALL" ? { productId: selectedProductId } : {}),
          simulationMode: mode,
          triggerSource:
            mode === "REALISTIC_JITTER" ? "MANUAL_ADMIN" : "SIMULATION",
          bypassCooldown,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao rodar verificação.");
        return;
      }
      setLastResult(data.summary);
      toast.success(
        `Verificação concluída: ${data.summary.snapshotsCreated} snapshot(s), ${data.summary.alertsTriggered} alerta(s), ${data.summary.broadcastsQueued} oferta(s) p/ grupos!`
      );
      router.refresh();
    } catch {
      toast.error("Falha de rede ao executar verificação.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div className="space-y-1">
          <p className="label-caps text-[#047857]">Automação &amp; Testes</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Worker de Verificação &amp; Simulador
          </h1>
          <p className="text-sm text-[#57534E]">
            Acione <code className="text-xs font-mono bg-[#EEF2F7] border border-[#E2E8F0] px-1.5 py-0.5 rounded">POST /api/cron/check-prices</code> e simule quedas de preço ou falsas promoções em tempo real.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/alerts">
              <Bell className="h-4 w-4" />
              Logs de alertas
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/groups">
              <Megaphone className="h-4 w-4" />
              Central de Grupos
            </Link>
          </Button>
        </div>
      </div>

      {/* Painel de Controle */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Executar verificação manual / Simular variação de preço
          </CardTitle>
          <CardDescription>
            Cada execução grava snapshots imutáveis, avalia gatilhos, aplica cooldown anti-spam e envia quedas reais para a fila da Central de Grupos.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="sim-product">Escopo da verificação</Label>
              <NativeSelect
                id="sim-product"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
              >
                <option value="ALL">Todos os produtos ({products.length})</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{getMarketplaceMeta(p.marketplace).shortLabel}]{" "}
                    {p.title.slice(0, 48)} ({formatBRL(p.currentPriceCents)})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sim-mode">Cenário de simulação (Mock Adapter)</Label>
              <NativeSelect
                id="sim-mode"
                value={simulationMode}
                onChange={(e) => setSimulationMode(e.target.value)}
              >
                <option value="FORCE_DROP">Forçar queda real (-16% a -26%)</option>
                <option value="REALISTIC_JITTER">
                  Variação realista de mercado (-6% a +4%)
                </option>
                <option value="FAKE_PROMO">
                  Simular Falsa Promoção (&ldquo;metade do dobro&rdquo;)
                </option>
                <option value="SIMULATE_OUT_OF_STOCK">
                  Simular produto esgotado (sem estoque)
                </option>
                <option value="SIMULATE_RESTOCK">
                  Simular volta ao estoque (dispara alerta RESTOCK)
                </option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5 flex flex-col justify-end">
              <label className="flex items-center gap-2 text-xs text-[#111827] dark:text-[#F8FAFC] cursor-pointer h-9 px-3 rounded-md border border-[#E2E8F0] dark:border-white/15 bg-[#F6F8FC] dark:bg-white/5">
                <input
                  type="checkbox"
                  checked={bypassCooldown}
                  onChange={(e) => setBypassCooldown(e.target.checked)}
                  className="accent-[#047857]"
                />
                Ignorar trava anti-spam (cooldown) neste teste
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button onClick={() => executeCheck()} disabled={running}>
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {running
                ? "Verificando preços..."
                : "Rodar verificação agora / Simular variação"}
            </Button>

            <Button
              variant="success"
              onClick={() => executeCheck("FORCE_DROP")}
              disabled={running}
            >
              <TrendingDown className="h-4 w-4" />
              Simular Queda Real Agora
            </Button>

            <Button
              variant="outline"
              onClick={() => executeCheck("FAKE_PROMO")}
              disabled={running}
            >
              <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
              Simular Falsa Promoção
            </Button>

            <Button
              variant="outline"
              onClick={() => executeCheck("SIMULATE_RESTOCK")}
              disabled={running}
            >
              <PackageCheck className="h-4 w-4 text-[#047857]" />
              Simular Volta ao Estoque
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Resultado da última execução */}
      {lastResult && (
        <Card className="border-[#047857]/35 bg-[#ECFDF5]/35">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#065F46]" />
              Resultado da Execução ({lastResult.durationMs}ms)
            </CardTitle>
            <CardDescription>
              {lastResult.productsChecked} produtos verificados •{" "}
              {lastResult.snapshotsCreated} snapshots gravados •{" "}
              {lastResult.alertsTriggered} alertas disparados •{" "}
              {lastResult.alertsSkipped} bloqueados por cooldown •{" "}
              {lastResult.restocksDetected ?? 0} volta(s) ao estoque •{" "}
              {lastResult.broadcastsQueued} oferta(s) na fila de grupos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto bg-white rounded-md border border-[#E2E8F0] p-3">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-left">
                    <th className="pb-2 label-caps text-[#57534E]">Produto</th>
                    <th className="pb-2 label-caps text-[#57534E]">Anterior</th>
                    <th className="pb-2 label-caps text-[#57534E]">Novo Preço</th>
                    <th className="pb-2 label-caps text-[#57534E]">Delta</th>
                    <th className="pb-2 label-caps text-[#57534E]">Sinais</th>
                    <th className="pb-2 label-caps text-[#57534E]">Alertas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {lastResult.details.map((d) => (
                    <tr key={d.productId}>
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/products/${d.productId}`}
                          className="font-medium text-[#111827] dark:text-[#F8FAFC] hover:text-[#D63010] dark:hover:text-[#FF4D2D] line-clamp-1"
                        >
                          {d.title}
                        </Link>
                      </td>
                      <td className="py-2.5 text-[#57534E] font-price">
                        {formatBRL(d.previousPriceCents)}
                      </td>
                      <td className="py-2.5 font-semibold text-[#111827] dark:text-[#F8FAFC] font-price">
                        {formatBRL(d.newPriceCents)}
                      </td>
                      <td
                        className={`py-2.5 font-semibold font-price ${
                          d.deltaPercent < 0
                            ? "text-[#065F46]"
                            : d.deltaPercent > 0
                              ? "text-[#B91C1C]"
                              : "text-[#57534E]"
                        }`}
                      >
                        {formatPercent(d.deltaPercent, true)}
                      </td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {d.isHistoricalLow && (
                            <Badge variant="success">Mínima</Badge>
                          )}
                          {d.isFakePromo && (
                            <Badge variant="destructive">Falsa Promo</Badge>
                          )}
                          {d.restocked && (
                            <Badge variant="success">Voltou ao estoque</Badge>
                          )}
                          {d.broadcastQueued && (
                            <Badge variant="accent">Fila Grupos</Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 text-xs">
                        {d.alertsSent > 0 && (
                          <span className="text-[#065F46] font-semibold mr-2">
                            {d.alertsSent} enviado(s)
                          </span>
                        )}
                        {d.alertsSkipped > 0 && (
                          <span className="text-[#92400E] font-semibold">
                            {d.alertsSkipped} cooldown
                          </span>
                        )}
                        {d.alertsSent === 0 && d.alertsSkipped === 0 && (
                          <span className="text-[#78716C]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Worker de Resumos Periódicos (Melhoria Alta Prioridade #1) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#047857]" />
            Worker de Resumos Periódicos (E-mail &amp; Telegram)
          </CardTitle>
          <CardDescription>
            Dispara <code className="text-xs font-mono bg-[#EEF2F7] border border-[#E2E8F0] px-1.5 py-0.5 rounded">POST /api/cron/send-digests</code> consolidando monitoramentos Diários, Semanais e Mensais com link de afiliado (WhatsApp bloqueado por controle de custos).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="space-y-1.5 w-full sm:w-52">
              <Label htmlFor="digest-freq-admin">Frequência</Label>
              <NativeSelect
                id="digest-freq-admin"
                value={digestFreq}
                onChange={(e) => setDigestFreq(e.target.value)}
              >
                <option value="ALL">Todas (Diário/Semanal/Mensal)</option>
                <option value="DAILY">Somente Diário</option>
                <option value="WEEKLY">Somente Semanal</option>
                <option value="MONTHLY">Somente Mensal</option>
              </NativeSelect>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#141413] cursor-pointer h-9 px-3 rounded-md border border-[#E2E8F0] bg-[#F6F8FC]">
              <input
                type="checkbox"
                checked={forceDigest}
                onChange={(e) => setForceDigest(e.target.checked)}
                className="accent-[#047857]"
              />
              Forçar reenvio (ignorar janela lastDigestSentAt)
            </label>

            <Button
              variant="accent"
              onClick={executeDigests}
              disabled={runningDigests}
            >
              {runningDigests ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              {runningDigests ? "Enviando resumos..." : "Executar resumos agora"}
            </Button>
          </div>

          {digestResult && (
            <div className="rounded-md border border-[#047857]/25 bg-[#ECFDF5]/40 p-3.5 text-xs space-y-2">
              <p className="font-semibold text-[#111827] dark:text-[#F8FAFC]">
                {digestResult.digestsSent} resumo(s) enviado(s) •{" "}
                {digestResult.dueMonitors} monitoramento(s) elegível(is) de{" "}
                {digestResult.evaluatedMonitors} configurado(s) ({digestResult.durationMs}ms)
              </p>
              {digestResult.details.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {digestResult.details.map((d, idx) => (
                    <Badge key={idx} variant="outline" className="bg-white">
                      {d.channel} ({d.frequency}) → {d.recipient} ({d.monitorsIncluded} prod.) [{d.status}]
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Histórico de Execuções */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#57534E]" />
            Histórico de execuções do worker
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentRuns.length === 0 ? (
            <p className="text-sm text-[#57534E]">
              Nenhuma execução registrada ainda. Clique em &ldquo;Rodar verificação agora&rdquo; acima.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-left">
                    <th className="pb-2.5 label-caps text-[#57534E]">Data</th>
                    <th className="pb-2.5 label-caps text-[#57534E]">Origem</th>
                    <th className="pb-2.5 label-caps text-[#57534E]">Modo</th>
                    <th className="pb-2.5 label-caps text-[#57534E]">Produtos</th>
                    <th className="pb-2.5 label-caps text-[#57534E]">Alertas</th>
                    <th className="pb-2.5 label-caps text-[#57534E]">Cooldown</th>
                    <th className="pb-2.5 label-caps text-[#57534E]">Fila Grupos</th>
                    <th className="pb-2.5 label-caps text-[#57534E]">Duração</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {recentRuns.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 text-[#57534E] font-price">
                        {formatDateTimeBR(r.createdAt)}
                      </td>
                      <td className="py-2.5">
                        <Badge variant="outline">{r.triggerSource}</Badge>
                      </td>
                      <td className="py-2.5 text-[#57534E] font-mono text-xs">
                        {r.simulationMode ?? "—"}
                      </td>
                      <td className="py-2.5 font-semibold font-price">
                        {r.productsChecked}
                      </td>
                      <td className="py-2.5 text-[#065F46] font-semibold font-price">
                        {r.alertsTriggered}
                      </td>
                      <td className="py-2.5 text-[#92400E] font-semibold font-price">
                        {r.alertsSkipped}
                      </td>
                      <td className="py-2.5 text-[#047857] font-semibold font-price">
                        {r.broadcastsQueued}
                      </td>
                      <td className="py-2.5 text-[#57534E] font-price">
                        {r.durationMs}ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
