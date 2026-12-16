"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className }: ThemeToggleProps) {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggleTheme() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("radar-theme", nextDark ? "dark" : "light");
    } catch {
      // storage indisponível (ex.: aba privada restrita)
    }
  }

  const label = isDark ? "Modo Claro" : "Caçador Tech Dark";
  const ariaLabel = isDark
    ? "Alternar para Modo Claro"
    : "Alternar para Modo Escuro Caçador Tech";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      aria-pressed={mounted ? isDark : false}
      title={ariaLabel}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors duration-state",
        "border-[#E2E8F0] bg-white/80 text-[#111827] hover:bg-[#F1F5F9]",
        "dark:border-white/10 dark:bg-white/5 dark:text-[#F8FAFC] dark:hover:bg-white/10",
        compact ? "h-9 w-9 p-0" : "w-full px-3 py-2 justify-between",
        className
      )}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        {mounted && isDark ? (
          <Sun className="h-4 w-4 text-[#FBBF24] shrink-0" />
        ) : (
          <Moon className="h-4 w-4 text-[#475569] dark:text-[#94A3B8] shrink-0" />
        )}
        {!compact && <span className="truncate">{mounted ? label : "Modo Escuro"}</span>}
      </span>
      {!compact && (
        <span
          className={cn(
            "text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md",
            mounted && isDark
              ? "bg-[#22C55E]/15 text-[#22C55E]"
              : "bg-[#EEF2F7] text-[#475569]"
          )}
        >
          {mounted && isDark ? "Dark" : "Light"}
        </span>
      )}
    </button>
  );
}
