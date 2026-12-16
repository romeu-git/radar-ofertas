"use client";

import { useEffect, useState } from "react";
import { Save, Send, Mail, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SettingsPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          setName(data.user.name ?? "");
          setEmail(data.user.email ?? "");
          setTelegramChatId(data.user.telegramChatId ?? "");
          setWhatsappPhone(data.user.whatsappPhone ?? "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, telegramChatId, whatsappPhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao salvar configurações.");
        return;
      }
      toast.success("Canais de notificação atualizados!");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1 pb-5 border-b border-[#E2E8F0] dark:border-white/10">
        <p className="label-caps text-[#D63010] dark:text-[#FF4D2D]">Preferências de Conta</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
          Canais de Notificação &amp; Perfil
        </h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          Configure seus destinos para alertas instantâneos de queda de preço e resumos periódicos.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Seus destinos</CardTitle>
          <CardDescription>
            Resumos diários, semanais e mensais utilizam exclusivamente E-mail ou Telegram para otimizar custos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">Carregando...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="settings-name">Nome</Label>
                <Input
                  id="settings-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="settings-email"
                  className="flex items-center gap-1.5"
                >
                  <Mail className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8]" />
                  E-mail (alertas e resumos)
                </Label>
                <Input id="settings-email" value={email} disabled />
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="settings-tg"
                  className="flex items-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  Telegram Chat ID ou @usuario
                </Label>
                <Input
                  id="settings-tg"
                  placeholder="Ex: 558291044 ou -1001928374655"
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="settings-wa"
                  className="flex items-center gap-1.5"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#047857] dark:text-[#22C55E]" />
                  WhatsApp (somente alertas instantâneos)
                </Label>
                <Input
                  id="settings-wa"
                  placeholder="Ex: +5511999990001"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  className="font-mono"
                />
              </div>
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Salvando..." : "Salvar preferências"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
