"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Radar,
  ShieldCheck,
  User,
  ArrowRight,
  Scale,
  Ticket,
  Lock,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitCredentials(nextEmail: string, nextPassword: string) {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao entrar.");
        return;
      }
      toast.success(`Bem-vindo, ${data.user.name}!`);
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Falha de conexão ao autenticar.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitCredentials(email, password);
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8F9FC]">
      {/* Painel Esquerdo Dark Graphite + Solar Coral */}
      <div className="lg:col-span-6 hero-graphite text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#D9381E] text-white flex items-center justify-center shadow-[0_0_24px_rgba(217,56,30,0.45)]">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">Radar de Ofertas</p>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#9CA3AF]">
              Deals &amp; Affiliates Pro
            </p>
          </div>
        </div>

        <div className="space-y-6 my-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-medium text-[#FF8A75]">
            Mercado Livre • Amazon Brasil • Shopee
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Encontre o menor preço real, aplique o melhor cupom e monetize cada clique.
          </h1>
          <p className="text-sm sm:text-base text-[#D1D5DB] leading-relaxed max-w-lg">
            Compare ofertas entre marketplaces em tempo real, filtre falsas promoções e automatize disparos curados para WhatsApp e Telegram.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-lg bg-white/5 border border-white/10 p-3.5 space-y-1.5">
              <Scale className="h-4 w-4 text-[#FF4D2D]" />
              <p className="text-xs font-bold">Comparador Multi-Loja</p>
              <p className="text-[11px] text-[#9CA3AF]">
                Menor preço líquido após aplicar cupons elegíveis.
              </p>
            </div>
            <div className="rounded-lg bg-white/5 border border-white/10 p-3.5 space-y-1.5">
              <Ticket className="h-4 w-4 text-[#34D399]" />
              <p className="text-xs font-bold">Hub Central de Cupons</p>
              <p className="text-[11px] text-[#9CA3AF]">
                Auto-copy 1-clique + extensão Chrome/Edge Manifest V3.
              </p>
            </div>
            <div className="rounded-lg bg-white/5 border border-white/10 p-3.5 space-y-1.5">
              <Lock className="h-4 w-4 text-[#60A5FA]" />
              <p className="text-xs font-bold">Segurança SaaS</p>
              <p className="text-[11px] text-[#9CA3AF]">
                Sessões revogáveis, rate-limit, AES-256-GCM e webhooks HMAC.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#9CA3AF]">
          Protegido com headers CSP/HSTS, proteção CSRF e auditoria de sessões.
        </p>
      </div>

      {/* Painel Direito — Formulário */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <Card className="rounded-xl shadow-md">
            <CardHeader>
              <CardTitle className="text-xl">Entrar na plataforma</CardTitle>
              <CardDescription>
                Use suas credenciais ou acesse instantaneamente com um perfil MVP.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="voce@exemplo.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-[#D9381E] hover:underline"
                    >
                      Esqueci minha senha
                    </Link>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading ? "Entrando..." : "Acessar painel"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-[#E5E7EB]" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-2.5 label-caps text-[#4B5563]">
                    Acesso rápido MVP
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() =>
                    submitCredentials("admin@radarofertas.com.br", "admin123")
                  }
                  className="justify-start"
                >
                  <ShieldCheck className="h-4 w-4 text-[#D9381E]" />
                  Entrar como Admin
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() =>
                    submitCredentials("demo@radarofertas.com.br", "demo123")
                  }
                  className="justify-start"
                >
                  <User className="h-4 w-4 text-[#1D4ED8]" />
                  Entrar como Demo
                </Button>
              </div>

              <p className="text-center text-xs text-[#4B5563]">
                Ainda não tem conta?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-[#D9381E] hover:underline"
                >
                  Criar conta gratuita
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
