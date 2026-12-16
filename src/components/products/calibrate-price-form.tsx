"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PencilLine } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CalibratePriceForm({
  productId,
  currentPriceCents,
  priceSource,
}: {
  productId: string;
  currentPriceCents: number;
  priceSource: string;
}) {
  const router = useRouter();
  const [price, setPrice] = useState((currentPriceCents / 100).toFixed(2));
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number.parseFloat(price.replace(",", "."));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error("Informe um preço válido maior que zero.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPriceReais: numeric }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao atualizar preço.");
        return;
      }
      toast.success("Preço real calibrado e inteligência recalculada!");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] dark:border-white/10 dark:bg-white/5 p-3.5 flex flex-col sm:flex-row sm:items-end gap-3"
    >
      <div className="flex-1 space-y-1">
        <Label htmlFor="calibrate-price" className="text-xs text-[#475569] dark:text-[#94A3B8]">
          {priceSource === "MOCK"
            ? "Modo Mock ativo: informe o preço real visto na loja (R$)"
            : "Atualizar preço atual manualmente (R$)"}
        </Label>
        <Input
          id="calibrate-price"
          type="number"
          step="0.01"
          min="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="font-price"
        />
      </div>
      <Button type="submit" size="sm" variant="accent" disabled={saving}>
        <PencilLine className="h-3.5 w-3.5" />
        {saving ? "Salvando..." : "Calibrar preço"}
      </Button>
    </form>
  );
}
