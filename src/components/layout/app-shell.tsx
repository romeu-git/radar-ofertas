"use client";

import { useEffect, useState } from "react";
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
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/layout/theme-toggle";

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

const SIDEBAR_STORAGE_KEY = "radar-sidebar-collapsed";

export function AppShell({ user, useMockScrapers, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "1") {
        setCollapsed(true);
      }
    } catch {
      // storage indisponível
    }
  }, []);

  function toggleSidebarCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // storage indisponível
      }
      return next;
    });
  }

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

  function renderSidebar(isCompact: boolean) {
    return (
      <div className="glass-sidebar flex flex-col h-full">
        {/* Brand Lockup + Desktop Collapse Button */}
        <div
          className={cn(
            "h-16 flex items-center border-b border-[#E2E8F0] dark:border-white/10 shrink-0",
            isCompact ? "px-2 justify-center" : "px-4 justify-between gap-2"
          )}
        >
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            title="Radar de Ofertas"
            className="flex items-center gap-2.5 group min-w-0"
          >
            <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-[#EA3815] to-[#FF4D2D] text-white flex items-center justify-center shadow-[0_4px_14px_rgba(234,56,21,0.32)] shrink-0">
              <Radar className="h-5 w-5" />
            </div>
            {!isCompact && (
              <div className="leading-tight min-w-0">
                <span className="block text-sm font-bold tracking-tight text-[#111827] dark:text-[#F8FAFC] truncate">
                  Radar de Ofertas
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#475569] dark:text-[#94A3B8] truncate">
                  Ofertas Reais BR
                </span>
              </div>
            )}
          </Link>

          {/* Desktop collapse toggle (hidden on mobile drawer) */}
          {!isCompact && (
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475569] hover:text-[#111827] hover:bg-[#EEF2F7] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] dark:hover:bg-white/10 transition-colors shrink-0"
              aria-label="Recolher menu lateral"
              aria-expanded={!collapsed}
              title="Recolher menu lateral"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}

          {/* Mobile close button */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#475569] hover:text-[#111827] hover:bg-[#EEF2F7] dark:text-[#94A3B8] dark:hover:text-white dark:hover:bg-white/10"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Expand button when collapsed on desktop */}
        {isCompact && (
          <div className="hidden lg:flex justify-center pt-3">
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-white/80 text-[#475569] hover:text-[#111827] hover:bg-[#EEF2F7] dark:border-white/10 dark:bg-white/5 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] dark:hover:bg-white/10 transition-colors"
              aria-label="Expandir menu lateral"
              aria-expanded={!collapsed}
              title="Expandir menu lateral"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Groups */}
        <nav
          className={cn(
            "flex-1 overflow-y-auto py-4 space-y-5",
            isCompact ? "px-2" : "px-3"
          )}
          aria-label="Navegação lateral"
        >
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              {!isCompact ? (
                <p className="px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#475569] dark:text-[#94A3B8]">
                  {group.title}
                </p>
              ) : (
                <div className="mx-2 my-1 h-px bg-[#E2E8F0] dark:bg-white/10" />
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isRouteActive(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={isCompact ? item.label : undefined}
                      aria-label={isCompact ? item.label : undefined}
                      className={cn(
                        "relative flex items-center rounded-xl text-[13px] font-medium transition-colors duration-state",
                        isCompact
                          ? "justify-center h-10 w-10 mx-auto"
                          : "justify-between gap-2.5 px-3 py-2",
                        active
                          ? "bg-[#FFF1EE] text-[#C82D0E] font-semibold dark:bg-[#EA3815]/20 dark:text-[#FF785A]"
                          : "text-[#475569] hover:bg-[#EEF2F7] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-white/8 dark:hover:text-[#F8FAFC]"
                      )}
                    >
                      {active && !isCompact && (
                        <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#EA3815] dark:bg-[#FF4D2D]" />
                      )}
                      <span
                        className={cn(
                          "flex items-center min-w-0",
                          isCompact ? "justify-center" : "gap-2.5"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active
                              ? "text-[#EA3815] dark:text-[#FF4D2D]"
                              : "text-[#475569] dark:text-[#94A3B8]"
                          )}
                        />
                        {!isCompact && <span className="truncate">{item.label}</span>}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Theme Toggle + Status + User Footer */}
        <div
          className={cn(
            "border-t border-[#E2E8F0] dark:border-white/10 space-y-2.5 shrink-0",
            isCompact ? "p-2.5 flex flex-col items-center" : "p-3.5"
          )}
        >
          <ThemeToggle compact={isCompact} />

          {useMockScrapers && !isCompact && (
            <div className="flex items-center gap-2 rounded-xl bg-[#FEF3C7] border border-[#92400E]/20 dark:bg-[#F59E0B]/15 dark:border-[#F59E0B]/30 px-3 py-1.5 text-[11px] font-medium text-[#92400E] dark:text-[#FDE68A]">
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span>Modo Mock ativo</span>
            </div>
          )}

          {isCompact ? (
            <div className="flex flex-col items-center gap-2 pt-1">
              <div
                title={`${user.name} (${user.role === "ADMIN" ? "ADMIN" : `Plano ${user.plan}`})`}
                className="h-8 w-8 rounded-lg bg-[#111827] dark:bg-[#D63010] text-white flex items-center justify-center text-xs font-bold"
              >
                {user.name.slice(0, 1).toUpperCase()}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Encerrar sessão"
                aria-label="Encerrar sessão"
                className="h-8 w-8 rounded-lg text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:text-[#94A3B8] dark:hover:text-[#FCA5A5] dark:hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F8FC] border border-[#E2E8F0] dark:bg-white/5 dark:border-white/10 p-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-[#111827] dark:bg-[#D63010] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                    {user.name}
                  </p>
                  <p className="text-[10px] text-[#475569] dark:text-[#94A3B8] flex items-center gap-1 mt-0.5">
                    <Crown className="h-3 w-3 text-[#D97706] dark:text-[#FBBF24]" />
                    {user.role === "ADMIN" ? "ADMIN" : `Plano ${user.plan}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Encerrar sessão"
                aria-label="Encerrar sessão"
                className="p-1.5 rounded-lg text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:text-[#94A3B8] dark:hover:text-[#FCA5A5] dark:hover:bg-white/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app-canvas min-h-screen flex text-[#111827] dark:text-[#F8FAFC]">
      {/* Fixed Collapsible Left Sidebar (Desktop >= lg) */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ease-out motion-reduce:transition-none",
          collapsed ? "w-[76px]" : "w-[252px]"
        )}
      >
        {renderSidebar(collapsed)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0B0F19]/55 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[264px] max-w-[82vw] h-full shadow-2xl">
            {renderSidebar(false)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 glass-bar border-b flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded-lg text-[#111827] dark:text-[#F8FAFC] hover:bg-[#EEF2F7] dark:hover:bg-white/10"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-sm text-[#111827] dark:text-[#F8FAFC]"
          >
            <span className="h-7 w-7 rounded-lg bg-[#EA3815] text-white flex items-center justify-center">
              <Radar className="h-4 w-4" />
            </span>
            Radar de Ofertas
          </Link>
          <div className="flex items-center gap-1.5">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-[#475569] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-white"
              title="Sair"
              aria-label="Encerrar sessão"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
