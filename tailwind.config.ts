import type { Config } from "tailwindcss";
import designTokens from "./tailwind.tokens.json";

const exportedColors = designTokens.theme.extend.colors;

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-rubik)", "Rubik", "system-ui", "sans-serif"],
        price: [
          "var(--font-roboto-mono)",
          "Roboto Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
        mono: [
          "var(--font-roboto-mono)",
          "Roboto Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      colors: {
        // Tokens exportados diretamente de DESIGN.md — Light Clean Glass & Caçador Tech Dark
        brand: exportedColors,
        rail: exportedColors.rail,
        "rail-surface": exportedColors["rail-surface"],
        "rail-border": exportedColors["rail-border"],
        "primary-soft": exportedColors["primary-soft"],
        "primary-ink": exportedColors["primary-ink"],
        "accent-soft": exportedColors["accent-soft"],
        "accent-ink": exportedColors["accent-ink"],
        "success-soft": exportedColors["success-soft"],
        "danger-soft": exportedColors["danger-soft"],
        "warning-soft": exportedColors["warning-soft"],
        "ml-primary": exportedColors["ml-primary"],
        "ml-secondary": exportedColors["ml-secondary"],
        "ml-action": exportedColors["ml-action"],
        "ml-tint": exportedColors["ml-tint"],
        "amazon-primary": exportedColors["amazon-primary"],
        "amazon-secondary": exportedColors["amazon-secondary"],
        "amazon-prime": exportedColors["amazon-prime"],
        "amazon-tint": exportedColors["amazon-tint"],
        "shopee-primary": exportedColors["shopee-primary"],
        "shopee-deep": exportedColors["shopee-deep"],
        "shopee-light": exportedColors["shopee-light"],
        "shopee-tint": exportedColors["shopee-tint"],
        "shopee-ink": exportedColors["shopee-ink"],
        // Mapeamento semântico shadcn/ui sincronizado com DESIGN.md
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        sm: designTokens.theme.extend.borderRadius.sm,
        md: designTokens.theme.extend.borderRadius.md,
        lg: designTokens.theme.extend.borderRadius.lg,
        xl: designTokens.theme.extend.borderRadius.xl,
        full: designTokens.theme.extend.borderRadius.full,
      },
      transitionDuration: {
        state: "140ms",
        enter: "200ms",
        exit: "130ms",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
