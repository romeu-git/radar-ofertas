"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, ImageIcon, Check, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  PRODUCT_ICON_OPTIONS,
  hasRecognizedListingImage,
} from "@/lib/products/product-icons";
import { ProductGlyph, ProductThumbnail } from "@/components/products/product-thumbnail";

interface ProductIconPickerProps {
  productId: string;
  productTitle: string;
  imageUrl: string | null;
  customIcon: string | null;
  compactTrigger?: boolean;
}

/**
 * Permite ao cliente escolher qual ícone exibir para o produto:
 * - Padrão: primeira imagem do anúncio (se disponível/reconhecida).
 * - Personalizado: galeria com 16 ícones curados (ideal quando o anúncio não retorna foto).
 */
export function ProductIconPicker({
  productId,
  productTitle,
  imageUrl,
  customIcon,
  compactTrigger = false,
}: ProductIconPickerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(customIcon);
  const [saving, setSaving] = useState(false);

  const hasPhoto = hasRecognizedListingImage(imageUrl);

  async function handleSave(nextIcon: string | null) {
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customIcon: nextIcon }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível salvar o ícone.");
        return;
      }
      setSelected(nextIcon);
      toast.success(
        nextIcon
          ? "Ícone personalizado salvo no produto!"
          : "Miniatura restaurada para a imagem do anúncio."
      );
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {compactTrigger ? (
          <button
            type="button"
            className="group relative rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D9381E]"
            title="Clique para trocar miniatura ou escolher ícone"
          >
            <ProductThumbnail
              imageUrl={imageUrl}
              customIcon={selected}
              alt={productTitle}
              size="md"
            />
            <span className="absolute -bottom-1.5 -right-1.5 h-5 w-5 rounded-full bg-[#111318] text-white border border-white flex items-center justify-center shadow-sm opacity-90 group-hover:bg-[#D9381E] transition-colors">
              <Pencil className="h-2.5 w-2.5" />
            </span>
          </button>
        ) : (
          <Button type="button" variant="outline" size="sm">
            <Sparkles className="h-3.5 w-3.5 text-[#D9381E]" />
            {selected
              ? "Trocar ícone"
              : hasPhoto
                ? "Personalizar ícone"
                : "Escolher ícone"}
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Miniatura e Ícone do Produto</DialogTitle>
          <DialogDescription>
            Por padrão, usamos a primeira imagem oficial do anúncio. Se não estiver disponível ou se preferir identificar visualmente por categoria, escolha um ícone abaixo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Opção Padrão: Foto do Anúncio */}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(null)}
            className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
              selected === null
                ? "border-2 border-[#EA3815] bg-[#FFF1EE]/60 dark:bg-[#EA3815]/15"
                : "border-[#E2E8F0] bg-[#F6F8FC] hover:bg-[#EEF2F7] dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-11 w-11 rounded-lg border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B0F19] flex items-center justify-center shrink-0">
                <ImageIcon className="h-5 w-5 text-[#111827] dark:text-[#F8FAFC]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  Imagem do anúncio (Padrão automático)
                </p>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {hasPhoto
                    ? "Miniatura oficial detectada para este produto."
                    : "Nenhuma foto reconhecida neste anúncio — escolha um ícone abaixo."}
                </p>
              </div>
            </div>
            {selected === null && (
              <Check className="h-4 w-4 text-[#EA3815] dark:text-[#FF4D2D] shrink-0" />
            )}
          </button>

          {/* Galeria de 16 Ícones */}
          <div className="space-y-2">
            <p className="label-caps text-[#475569] dark:text-[#94A3B8]">
              Ou escolha um ícone personalizado
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-64 overflow-y-auto p-0.5">
              {PRODUCT_ICON_OPTIONS.map((opt) => {
                const active = selected === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(opt.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-center transition-all duration-state ${
                      active
                        ? "border-2 border-[#EA3815] bg-[#FFF1EE]/70 dark:bg-[#EA3815]/15 shadow-xs"
                        : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F6F8FC] dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
                    }`}
                  >
                    <span
                      className="h-10 w-10 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: opt.bgHex, color: opt.fgHex }}
                    >
                      <ProductGlyph iconId={opt.id} className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#111827] dark:text-[#F8FAFC] leading-tight">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
