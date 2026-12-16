import type { Metadata } from "next";
import { headers } from "next/headers";
import { Rubik, Roboto_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

export const dynamic = "force-dynamic";

const rubik = Rubik({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-rubik",
  display: "swap",
});

const robotoMono = Roboto_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-roboto-mono",
  display: "swap",
});

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("radar-theme");if(t==="dark"){document.documentElement.classList.add("dark");}else{document.documentElement.classList.remove("dark");}}catch(e){}})();`;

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
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${rubik.variable} ${robotoMono.variable}`}
      data-csp-nonce-active={nonce ? "true" : "false"}
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body className="font-sans">
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
