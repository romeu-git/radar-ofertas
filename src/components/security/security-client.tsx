"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  LogOut,
  CheckCircle2,
  Lock,
  Crown,
  Activity,
  KeyRound,
  Download,
  Trash2,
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
import { formatDateTimeBR } from "@/lib/utils";
import { PLAN_CATALOG, type PlanTier } from "@/lib/billing/entitlements";

interface SecurityClientProps {
  currentPlan: PlanTier;
  isAdmin: boolean;
  currentSessionId: string;
  sessions: Array<{
    id: string;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: string;
    expiresAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    resource: string | null;
    ipAddress: string | null;
    createdAt: string;
  }>;
}

export function SecurityClient({
  currentPlan,
  isAdmin,
  currentSessionId,
  sessions,
  auditLogs,
}: SecurityClientProps) {
  const router = useRouter();
  const [revoking, setRevoking] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  async function handleRevokeSingle(sessionId: string) {
    setRevokingSessionId(sessionId);
    try {
      const res = await fetch(
        `/api/auth/sessions?sessionId=${encodeURIComponent(sessionId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        toast.error("Não foi possível revogar esta sessão.");
        return;
      }
      toast.success("Sessão encerrada com segurança.");
      router.refresh();
    } finally {
      setRevokingSessionId(null);
    }
  }

  async function handleRevokeAll() {
    setRevoking(true);
    try {
      const res = await fetch("/api/auth/sessions", { method: "DELETE" });
      if (!res.ok) {
        toast.error("Erro ao encerrar sessões.");
        return;
      }
      toast.success("Todas as sessões foram revogadas. Faça login novamente.");
      router.push("/login");
      router.refresh();
    } finally {
      setRevoking(false);
    }
  }

  const securityChecks = [
    "Sessões revogáveis (individual ou global) persistidas no banco + cookie HttpOnly",
    "Rate-limit contra brute-force, bloqueio após 5 falhas e higiene automática de tokens",
    "Criptografia AES-256-GCM em repouso para tokens de webhooks + guarda anti-SSRF",
    "Proteção CSRF (Origin/Host), Anti-Open-Redirect em cupons e Anti-Bot em /api/out",
    "CSP com nonce criptográfico dinâmico por requisição + Cache-Control: private, no-store",
    "Controle de acesso anti-IDOR (OWASP API5) + Exportação de dados LGPD (Art. 18)",
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="label-caps text-[#D63010] dark:text-[#FF4D2D]">Blindagem &amp; Monetização</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
          Segurança, Sessões &amp; Planos
        </h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          Controle suas sessões ativas, acompanhe a trilha de auditoria e veja os limites de entitlements prontos para Stripe / Mercado Pago.
        </p>
      </div>

      {/* Postura de Segurança */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#047857] dark:text-[#22C55E]" />
              Controles de Segurança Ativos na Plataforma
            </CardTitle>
            <CardDescription>
              Arquitetura preparada para autenticação com usuário/senha, proteção de dados (LGPD) e pagamentos.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild className="shrink-0">
            <a href="/api/auth/export-data" download>
              <Download className="h-3.5 w-3.5" />
              Exportar meus dados (LGPD)
            </a>
          </Button>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {securityChecks.map((item) => (
            <div
              key={item}
              className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-3 text-xs text-[#111827] dark:border-white/10 dark:bg-white/5 dark:text-[#F8FAFC]"
            >
              <CheckCircle2 className="h-4 w-4 text-[#047857] dark:text-[#22C55E] shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Planos & Entitlements (Monetização) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#EA3815] dark:text-[#FF4D2D]" />
            Planos &amp; Limites (Enforced no Servidor)
          </h2>
          <Badge variant="accent">
            Seu plano atual: {isAdmin ? "AGENCY (Admin)" : PLAN_CATALOG[currentPlan].label}
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(["FREE", "PRO", "AGENCY"] as PlanTier[]).map((tier) => {
            const p = PLAN_CATALOG[tier];
            const isCurrent = (isAdmin ? "AGENCY" : currentPlan) === tier;
            return (
              <Card
                key={tier}
                className={
                  isCurrent
                    ? "border-2 border-[#EA3815] shadow-md"
                    : "border-[#E2E8F0] dark:border-white/10"
                }
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#111827] dark:text-[#F8FAFC]">{p.label}</span>
                    {isCurrent && <Badge>Ativo</Badge>}
                  </div>
                  <p className="text-2xl font-extrabold font-price text-[#111827] dark:text-[#F8FAFC]">
                    {p.priceMonthlyBRL === 0
                      ? "R$ 0"
                      : `R$ ${p.priceMonthlyBRL}/mês`}
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                    <li>• Até <strong className="text-[#111827] dark:text-[#F8FAFC]">{p.maxMonitors}</strong> produtos monitorados</li>
                    <li>• Verificação a cada <strong className="text-[#111827] dark:text-[#F8FAFC]">{p.minCheckIntervalMinutes} min</strong></li>
                    <li>• Comparador Multi-Loja + Hub de Cupons</li>
                    <li>
                      • Alertas WhatsApp:{" "}
                      <strong className="text-[#111827] dark:text-[#F8FAFC]">{p.allowWhatsAppAlerts ? "Incluído" : "Apenas Pro+"}</strong>
                    </li>
                    <li>
                      • Central de Grupos Broadcast:{" "}
                      <strong className="text-[#111827] dark:text-[#F8FAFC]">{p.allowGroupBroadcastHub ? "Incluído" : "Apenas Agency"}</strong>
                    </li>
                  </ul>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] pt-2 border-t border-[#E2E8F0] dark:border-white/10">
                    Ativação via webhook assinado em{" "}
                    <code className="font-mono">/api/webhooks/payments</code> (Stripe / Mercado Pago).
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Sessões Ativas + Trilha de Auditoria */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#EA3815] dark:text-[#FF4D2D]" />
                Sessões Ativas ({sessions.length})
              </CardTitle>
              <CardDescription>
                Encerre todas as sessões imediatamente caso suspeite de acesso indevido.
              </CardDescription>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleRevokeAll}
              disabled={revoking}
            >
              <LogOut className="h-3.5 w-3.5" />
              {revoking ? "Revogando..." : "Encerrar todas"}
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="rounded-lg border border-[#E2E8F0] dark:border-white/10 p-3 text-xs space-y-1 bg-[#F6F8FC] dark:bg-white/5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#111827] dark:text-[#F8FAFC]">
                    IP: {s.ipAddress ?? "127.0.0.1"}
                  </span>
                  {s.id === currentSessionId ? (
                    <Badge variant="success">Sessão atual</Badge>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-[#DC2626] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15"
                      disabled={revokingSessionId === s.id}
                      onClick={() => handleRevokeSingle(s.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                      {revokingSessionId === s.id ? "..." : "Revogar"}
                    </Button>
                  )}
                </div>
                <p className="text-[#475569] dark:text-[#94A3B8] truncate">
                  {s.userAgent ?? "Navegador web"}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Criada em {formatDateTimeBR(s.createdAt)} • Expira em{" "}
                  {formatDateTimeBR(s.expiresAt)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
              Trilha de Auditoria (AuditLog)
            </CardTitle>
            <CardDescription>
              Últimos eventos críticos de autenticação, segurança e assinatura.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                Nenhum evento de auditoria registrado ainda.
              </p>
            ) : (
              auditLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 py-2 border-b border-[#E2E8F0] dark:border-white/10 last:border-b-0 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <KeyRound className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8] shrink-0" />
                    <span className="font-mono font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                      {log.action}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-price shrink-0">
                    {formatDateTimeBR(log.createdAt)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
