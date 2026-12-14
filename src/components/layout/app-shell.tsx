"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Radar,
  LayoutDashboard,
  Scale,
  Ticket,
  Bell,
  Settings,
  Megaphone,
  Sliders,
  ShieldCheck,
  LogOut,
  FlaskConical,
  Menu,
  X,
  Crown,
  Share2,
  BarChart3,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface AppShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    plan: string;
  };
  useMockScrapers: boolean;
  children: React.ReactNode;
}

interface NavGroup {
  title: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
    badge?: string;
  }>;
}

export function AppShell({ user, useMockScrapers, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navGroups: NavGroup[] = [
    {
      title: "Operação",
      items: [
        { href: "/", label: "Dashboard", icon: LayoutDashboard },
        { href: "/compare", label: "Comparador", icon: Scale },
        { href: "/coupons", label: "Hub de Cupons", icon: Ticket },
        { href: "/lists", label: "Vitrine", icon: Share2 },
        { href: "/alerts", label: "Alertas & Logs", icon: Bell },
      ],
    },
    ...(user.role === "ADMIN"
      ? [
          {
            title: "Administração",
            items: [
              { href: "/admin", label: "Worker & Simulador", icon: Sliders, adminOnly: true },
              { href: "/admin/groups", label: "Central de Grupos", icon: Megaphone, adminOnly: true },
              { href: "/admin/analytics", label: "Performance Afiliados", icon: BarChart3, adminOnly: true },
            ],
          },
        ]
      : []),
    {
      title: "Conta & Segurança",
      items: [
        { href: "/security", label: "Segurança & Planos", icon: ShieldCheck },
        { href: "/settings", label: "Canais & Perfil", icon: Settings },
      ],
    },
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Sessão encerrada com segurança.");
    router.push("/login");
    router.refresh();
  }

  function isRouteActive(href: string) {
    if (href === "/") {
      return pathname === "/" || pathname.startsWith("/products/");
    }
    return pathname === href;
  }

  const sidebarContent = (
    <div className="glass-sidebar flex flex-col h-full">
      {/* Brand Lockup */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 group"
        >
          <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-[#818CF8] via-[#A78BFA] to-[#F472B6] text-white flex items-center justify-center shadow-[0_4px_16px_rgba(167,139,250,0.35)]">
            <Radar className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-white">
              Radar de Ofertas
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8]">
              Deals &amp; Intelligence
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-white/10"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-5 space-y-6"
        aria-label="Navegação lateral"
      >
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1.5">
            <p className="px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isRouteActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "relative flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors duration-state",
                      active
                        ? "bg-white/14 text-white font-semibold"
                        : "text-[#CBD5E1] hover:bg-white/8 hover:text-white"
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-[#C7D2FE] to-[#FBCFE8]" />
                    )}
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-[#DDD6FE]" : "text-[#94A3B8]"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Status + User Footer */}
      <div className="p-3.5 border-t border-white/10 space-y-2.5 shrink-0">
        {useMockScrapers && (
          <div className="flex items-center gap-2 rounded-xl bg-white/6 border border-white/10 px-3 py-1.5 text-[11px] text-[#FDE68A]">
            <FlaskConical className="h-3.5 w-3.5 shrink-0" />
            <span>Modo Mock ativo (MVP)</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/6 border border-white/10 p-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#818CF8] to-[#EC4899] text-white flex items-center justify-center text-xs font-bold shrink-0">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-semibold text-white truncate">
                {user.name}
              </p>
              <p className="text-[10px] text-[#94A3B8] flex items-center gap-1 mt-0.5">
                <Crown className="h-3 w-3 text-[#FDE68A]" />
                {user.role === "ADMIN" ? "ADMIN • AGENCY" : `Plano ${user.plan}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Encerrar sessão"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-canvas min-h-screen flex text-[#1C202A]">
      {/* Fixed Left Sidebar (Desktop >= lg) */}
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1C202A]/55 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[264px] max-w-[82vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#1C202A]/90 backdrop-blur text-white border-b border-white/10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded-md text-[#F4F5F7] hover:bg-white/10"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="flex items-center gap-2 font-bold text-sm">
            <Radar className="h-4 w-4 text-[#DDD6FE]" />
            Radar de Ofertas
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-white"
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
