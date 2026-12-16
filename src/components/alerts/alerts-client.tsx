"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, ShieldAlert, CheckCircle2, XCircle, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/select";
import { formatBRL, formatDateTimeBR } from "@/lib/utils";

export interface AlertLogItem {
  id: string;
  channel: string;
  eventType: string;
  triggerReason: string | null;
  status: string;
  recipient: string;
  subject: string | null;
  message: string;
  affiliateUrl: string | null;
  priceCents: number | null;
  errorMessage: string | null;
  createdAt: string;
  productId: string | null;
  productTitle: string | null;
}

export function AlertsClient({ logs }: { logs: AlertLogItem[] }) {
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = logs.filter((l) => {
    const matchChannel = channelFilter === "ALL" || l.channel === channelFilter;
    const matchStatus = statusFilter === "ALL" || l.status === statusFilter;
    return matchChannel && matchStatus;
  });

  function renderStatusBadge(status: string) {
    switch (status) {
      case "SENT":
        return (
          <Badge variant="success">
            <CheckCircle2 className="h-3 w-3" />
            Enviado
          </Badge>
        );
      case "MOCK_SENT":
        return (
          <Badge variant="success">
            <CheckCircle2 className="h-3 w-3" />
            Simulado (OK)
          </Badge>
        );
      case "SKIPPED_COOLDOWN":
        return (
          <Badge variant="warning">
            <ShieldAlert className="h-3 w-3" />
            Bloqueado (Cooldown)
          </Badge>
        );
      default:
        return (
          <Badge variant="destructive">
            <XCircle className="h-3 w-3" />
            Falha
          </Badge>
        );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-white/10">
        <div className="space-y-1">
          <p className="label-caps text-[#D63010] dark:text-[#FF4D2D]">Auditoria de Mensageria</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Histórico de Alertas &amp; Cooldown
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
            Registro de notificações disparadas por Telegram, E-mail e WhatsApp, incluindo bloqueios anti-spam.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <NativeSelect
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="w-36"
          >
            <option value="ALL">Todos canais</option>
            <option value="TELEGRAM">Telegram</option>
            <option value="EMAIL">E-mail</option>
            <option value="WHATSAPP">WhatsApp</option>
          </NativeSelect>
          <NativeSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
          >
            <option value="ALL">Todos status</option>
            <option value="SENT">Enviado</option>
            <option value="MOCK_SENT">Simulado (OK)</option>
            <option value="SKIPPED_COOLDOWN">Bloqueado Cooldown</option>
            <option value="FAILED">Falha</option>
          </NativeSelect>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <Bell className="h-8 w-8 mx-auto text-[#94A3B8] dark:text-[#64748B]" />
            <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
              Nenhum log encontrado para este filtro.
            </p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              Use o painel Worker &amp; Simulador para testar uma queda de preço e ver os alertas aparecerem aqui.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((log) => (
            <Card key={log.id}>
              <CardContent className="p-4 sm:p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {renderStatusBadge(log.status)}
                    <Badge variant="outline">{log.channel}</Badge>
                    {log.triggerReason && (
                      <Badge variant="secondary">{log.triggerReason}</Badge>
                    )}
                    {log.priceCents !== null && (
                      <span className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC] font-price">
                        {formatBRL(log.priceCents)}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[#475569] dark:text-[#94A3B8] font-price">
                    {formatDateTimeBR(log.createdAt)}
                  </span>
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                    {log.subject ?? "Notificação de monitoramento"}
                  </p>
                  <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-relaxed">
                    {log.message}
                  </p>
                  {log.errorMessage && (
                    <p className="text-xs text-[#DC2626] dark:text-[#FCA5A5] mt-1 font-medium">
                      Erro: {log.errorMessage}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E2E8F0] dark:border-white/10 text-xs text-[#475569] dark:text-[#94A3B8]">
                  <span>
                    Destinatário:{" "}
                    <strong className="text-[#111827] dark:text-[#F8FAFC] font-mono">
                      {log.recipient}
                    </strong>
                  </span>
                  <div className="flex items-center gap-3">
                    {log.productId && (
                      <Link
                        href={`/products/${log.productId}`}
                        className="text-[#D63010] dark:text-[#FF4D2D] hover:underline font-semibold"
                      >
                        Ver produto
                      </Link>
                    )}
                    {log.affiliateUrl && (
                      <a
                        href={log.affiliateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#047857] dark:text-[#22C55E] hover:underline font-semibold"
                      >
                        Link afiliado
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
