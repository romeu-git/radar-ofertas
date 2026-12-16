"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Radar, ArrowRight } from "lucide-react";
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

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao criar conta.");
        return;
      }
      toast.success("Conta criada com sucesso!");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Falha de conexão ao criar conta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-canvas min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="h-11 w-11 rounded-xl bg-[#EA3815] text-white flex items-center justify-center shadow-md">
            <Radar className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Criar conta no Radar de Ofertas
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
            Configure alertas de preço, cupons e links de afiliado em segundos.
          </p>
        </div>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-lg">Seus dados</CardTitle>
            <CardDescription>
              Telegram, E-mail e WhatsApp podem ser ajustados a qualquer momento no perfil.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Nome</Label>
                <Input
                  id="name"
                  placeholder="Seu nome"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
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
                <Label htmlFor="password">Senha forte (mínimo 8 caracteres, letra e número)</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Ex: Radar2026"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Criando conta..." : "Criar conta"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <p className="text-center text-xs text-[#475569] dark:text-[#94A3B8]">
              Já possui conta?{" "}
              <Link
                href="/login"
                className="font-semibold text-[#D63010] dark:text-[#FF4D2D] hover:underline"
              >
                Fazer login
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
