"use client";

import { ExternalLink, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { AffiliateClickSource } from "@/lib/affiliates/analytics";

interface BuyWithCouponButtonProps {
  productId?: string;
  directUrl?: string;
  couponCode?: string | null;
  source?: AffiliateClickSource;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}

/**
 * Botão 1-clique: copia automaticamente o melhor cupom para a área de transferência
 * e abre o link de afiliado com rastreamento de origem (?source=...) e hash #radar_coupon=.
 */
export function BuyWithCouponButton({
  productId,
  directUrl,
  couponCode,
  source = "DIRECT",
  label,
  variant = "success",
  size = "sm",
  className,
}: BuyWithCouponButtonProps) {
  function handleClick() {
    let targetUrl = directUrl ?? "#";
    if (productId) {
      const params = new URLSearchParams();
      if (couponCode) params.set("coupon", couponCode);
      if (source) params.set("source", source);
      const qs = params.toString();
      targetUrl = `/api/out/${productId}${qs ? `?${qs}` : ""}`;
    }

    if (couponCode) {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        navigator.clipboard.writeText(couponCode).catch(() => {});
      }
      toast.success(
        `Cupom ${couponCode} copiado! Cole no checkout ou deixe a extensão aplicar automaticamente.`,
        { duration: 4500 }
      );
    }

    window.open(targetUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleClick}
      className={className}
    >
      {couponCode ? (
        <Ticket className="h-3.5 w-3.5" />
      ) : (
        <ExternalLink className="h-3.5 w-3.5" />
      )}
      {label ?? (couponCode ? `Pegar ${couponCode} + Comprar` : "Ir para oferta")}
    </Button>
  );
}
