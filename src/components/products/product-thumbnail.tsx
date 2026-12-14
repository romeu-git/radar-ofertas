"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Laptop,
  Smartphone,
  Headphones,
  Monitor,
  Gamepad2,
  Tv,
  Watch,
  Camera,
  Cpu,
  Keyboard,
  Speaker,
  Home,
  Coffee,
  Dumbbell,
  BookOpen,
  ShoppingBag,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getProductIconMeta,
  hasRecognizedListingImage,
} from "@/lib/products/product-icons";

export function ProductGlyph({
  iconId,
  className = "h-6 w-6",
}: {
  iconId: string | null | undefined;
  className?: string;
}) {
  switch (iconId) {
    case "laptop":
      return <Laptop className={className} />;
    case "smartphone":
      return <Smartphone className={className} />;
    case "headphones":
      return <Headphones className={className} />;
    case "monitor":
      return <Monitor className={className} />;
    case "gamepad":
      return <Gamepad2 className={className} />;
    case "tv":
      return <Tv className={className} />;
    case "watch":
      return <Watch className={className} />;
    case "camera":
      return <Camera className={className} />;
    case "cpu":
      return <Cpu className={className} />;
    case "keyboard":
      return <Keyboard className={className} />;
    case "speaker":
      return <Speaker className={className} />;
    case "home":
      return <Home className={className} />;
    case "coffee":
      return <Coffee className={className} />;
    case "dumbbell":
      return <Dumbbell className={className} />;
    case "book":
      return <BookOpen className={className} />;
    case "shopping-bag":
      return <ShoppingBag className={className} />;
    default:
      return <Package className={className} />;
  }
}

interface ProductThumbnailProps {
  imageUrl?: string | null;
  customIcon?: string | null;
  alt: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  xs: { box: "h-7 w-7", px: 28, icon: "h-3.5 w-3.5" },
  sm: { box: "h-12 w-12", px: 48, icon: "h-5 w-5" },
  md: { box: "h-16 w-16", px: 64, icon: "h-7 w-7" },
  lg: { box: "h-20 w-20", px: 80, icon: "h-8 w-8" },
};

/**
 * Miniatura inteligente de produto:
 * 1. Se o cliente escolheu um ícone personalizado (`customIcon`), exibe o ícone escolhido.
 * 2. Por padrão (`customIcon === null`), utiliza a primeira imagem do anúncio (`imageUrl`).
 * 3. Se a imagem do anúncio não existir, for o placeholder genérico ou falhar ao carregar, exibe o fallback elegante de ícone.
 */
export function ProductThumbnail({
  imageUrl,
  customIcon,
  alt,
  size = "md",
  className,
}: ProductThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const dims = SIZE_MAP[size];
  const iconMeta = getProductIconMeta(customIcon);

  const shouldShowImage =
    !iconMeta && hasRecognizedListingImage(imageUrl) && !imgFailed;

  if (shouldShowImage && imageUrl) {
    return (
      <div
        className={cn(
          dims.box,
          "relative rounded-lg border border-[#E5E7EB] bg-[#F8F9FC] p-1.5 flex items-center justify-center overflow-hidden shrink-0",
          className
        )}
      >
        <Image
          src={imageUrl}
          alt={alt}
          width={dims.px}
          height={dims.px}
          unoptimized
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      style={
        iconMeta
          ? { backgroundColor: iconMeta.bgHex, color: iconMeta.fgHex }
          : undefined
      }
      className={cn(
        dims.box,
        "rounded-lg border border-[#E5E7EB] flex items-center justify-center shrink-0",
        !iconMeta && "bg-[#F1F3F9] text-[#6B7280]",
        className
      )}
      title={iconMeta ? `Ícone: ${iconMeta.label}` : alt}
    >
      <ProductGlyph iconId={customIcon} className={dims.icon} />
    </div>
  );
}
