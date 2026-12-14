"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Radar, KeyRound, ArrowLeft, CheckCircle2 } from "lucide-react";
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

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devTokenHint, setDevTokenHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao solicitar recuperação.");
        return;
      }
      toast.success(data.message);
      if (data.devResetToken) {
        setDevTokenHint(data.devResetToken);
        setToken(data.devResetToken);
      }
      setStep("reset");
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao redefinir senha.");
        return;
      }
      toast.success(data.message);
      router.push("/login");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FC] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="h-11 w-11 rounded-lg bg-[#111318] text-white flex items-center justify-center">
            <Radar className="h-5 w-5 text-[#FF4D2D]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111318]">
            Recuperação de senha
          </h1>
          <p className="text-sm text-[#4B5563]">
            Tokens SHA-256 de uso único (expiram em 15 min) com revogação automática de sessões.
          </p>
        </div>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#D9381E]" />
              {step === "request" ? "Solicitar token seguro" : "Definir nova senha"}
            </CardTitle>
            <CardDescription>
              {step === "request"
                ? "Informe o e-mail da sua conta para gerar um token de redefinição."
                : "Informe o token recebido e uma senha forte (mínimo 8 caracteres, letra e número)."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {step === "request" ? (
              <form onSubmit={handleRequest} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="forgot-email">E-mail cadastrado</Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    placeholder="voce@exemplo.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Gerando token..." : "Gerar token de recuperação"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                {devTokenHint && (
                  <div className="rounded-md border border-[#047857]/25 bg-[#ECFDF5] p-3 text-xs text-[#047857] space-y-1">
                    <p className="font-semibold flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Modo Dev/Mock: token preenchido automaticamente
                    </p>
                    <p className="font-mono break-all text-[11px]">
                      {devTokenHint}
                    </p>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="reset-token">Token de recuperação</Label>
                  <Input
                    id="reset-token"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    className="font-mono text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reset-pass">Nova senha forte</Label>
                  <Input
                    id="reset-pass"
                    type="password"
                    placeholder="Mínimo 8 caracteres (letras + números)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Redefinindo..." : "Redefinir senha e encerrar sessões"}
                </Button>
              </form>
            )}

            <div className="text-center pt-1">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#4B5563] hover:text-[#111318]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar ao login
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
