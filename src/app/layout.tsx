import type { Metadata } from "next";
import { headers } from "next/headers";
import { Toaster } from "sonner";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Radar de Ofertas — Monitoramento de Preços & Afiliados BR",
  description:
    "Monitore preços no Mercado Livre, Amazon Brasil e Shopee, compare o melhor preço efetivo com cupons e automatize links de afiliado.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Ler x-nonce em RootLayout força o Next.js 15 a injetar o nonce criptográfico da CSP nos scripts de hidratação
  const reqHeaders = await headers();
  const nonce = reqHeaders.get("x-nonce") ?? undefined;

  return (
    <html lang="pt-BR" data-csp-nonce-active={nonce ? "true" : "false"}>
      <body className="font-sans">
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
