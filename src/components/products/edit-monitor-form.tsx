"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";

interface EditMonitorFormProps {
  monitor: {
    id: string;
    targetPriceCents: number | null;
    minDropPercent: number | null;
    alertChannel: string;
    digestFrequency: string;
    digestChannel: string | null;
    cooldownHours: number;
    notifyOnRestock?: boolean;
    isActive: boolean;
  };
  onSaved?: () => void;
}

export function EditMonitorForm({ monitor, onSaved }: EditMonitorFormProps) {
  const router = useRouter();
  const [targetPrice, setTargetPrice] = useState(
    monitor.targetPriceCents ? (monitor.targetPriceCents / 100).toFixed(2) : ""
  );
  const [minDropPercent, setMinDropPercent] = useState(
    monitor.minDropPercent ? String(monitor.minDropPercent) : ""
  );
  const [alertChannel, setAlertChannel] = useState(monitor.alertChannel);
  const [digestFrequency, setDigestFrequency] = useState(monitor.digestFrequency);
  const [digestChannel, setDigestChannel] = useState(
    monitor.digestChannel ?? "EMAIL"
  );
  const [cooldownHours, setCooldownHours] = useState(String(monitor.cooldownHours));
  const [notifyOnRestock, setNotifyOnRestock] = useState(
    monitor.notifyOnRestock ?? true
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/monitors/${monitor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetPriceReais: targetPrice
            ? Number.parseFloat(targetPrice.replace(",", "."))
            : null,
          minDropPercent: minDropPercent
            ? Number.parseFloat(minDropPercent.replace(",", "."))
            : null,
          alertChannel,
          digestFrequency,
          digestChannel: digestFrequency === "NONE" ? null : digestChannel,
          cooldownHours: Number.parseInt(cooldownHours, 10) || 24,
          notifyOnRestock,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao atualizar regras.");
        return;
      }
      toast.success("Regras de monitoramento atualizadas!");
      onSaved?.();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="edit-target">Preço-alvo (R$)</Label>
          <Input
            id="edit-target"
            type="number"
            step="0.01"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-drop">Queda mínima (%)</Label>
          <Input
            id="edit-drop"
            type="number"
            step="1"
            min="1"
            max="95"
            value={minDropPercent}
            onChange={(e) => setMinDropPercent(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-channel">Canal Instantâneo</Label>
          <NativeSelect
            id="edit-channel"
            value={alertChannel}
            onChange={(e) => setAlertChannel(e.target.value)}
          >
            <option value="TELEGRAM">Telegram</option>
            <option value="EMAIL">E-mail</option>
            <option value="WHATSAPP">WhatsApp</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-cooldown">Cooldown anti-spam (h)</Label>
          <Input
            id="edit-cooldown"
            type="number"
            min="1"
            max="168"
            value={cooldownHours}
            onChange={(e) => setCooldownHours(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-digest-freq">Resumo Periódico</Label>
          <NativeSelect
            id="edit-digest-freq"
            value={digestFrequency}
            onChange={(e) => setDigestFrequency(e.target.value)}
          >
            <option value="NONE">Desativado</option>
            <option value="DAILY">Diário</option>
            <option value="WEEKLY">Semanal</option>
            <option value="MONTHLY">Mensal</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-digest-channel">Canal do Resumo (sem WhatsApp)</Label>
          <NativeSelect
            id="edit-digest-channel"
            value={digestChannel}
            onChange={(e) => setDigestChannel(e.target.value)}
            disabled={digestFrequency === "NONE"}
          >
            <option value="EMAIL">E-mail</option>
            <option value="TELEGRAM">Telegram</option>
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
        Avisar quando o produto voltar ao estoque (Restock Alert)
      </label>

      <Button type="submit" size="sm" disabled={saving}>
        <Save className="h-4 w-4" />
        {saving ? "Salvando..." : "Salvar Regras"}
      </Button>
    </form>
  );
}
