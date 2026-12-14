"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellPlus, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface CloneWishlistButtonProps {
  wishlistId: string;
  itemCount: number;
  slug: string;
}

export function CloneWishlistButton({
  wishlistId,
  itemCount,
  slug,
}: CloneWishlistButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleFollow() {
    if (itemCount === 0) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/lists/${wishlistId}/clone-monitors`, {
        method: "POST",
      });
      if (res.status === 401) {
        toast.info("Faça login para monitorar todos os itens desta vitrine com 1 clique.");
        router.push(`/login?next=${encodeURIComponent(`/u/${slug}`)}`);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível monitorar esta vitrine.");
        return;
      }
      setDone(true);
      const parts: string[] = [];
      if (data.createdCount > 0) parts.push(`${data.createdCount} adicionado(s)`);
      if (data.existingCount > 0) parts.push(`${data.existingCount} já monitorado(s)`);
      if (data.skippedLimitCount > 0)
        parts.push(`${data.skippedLimitCount} fora do limite do plano`);
      toast.success(`Vitrine acompanhada: ${parts.join(", ")}.`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant={done ? "success" : "outline"}
      onClick={handleFollow}
      disabled={loading || itemCount === 0}
      className={
        done
          ? ""
          : "bg-white/15 text-current border-current/25 hover:bg-white/25"
      }
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : done ? (
        <CheckCircle2 className="h-3.5 w-3.5" />
      ) : (
        <BellPlus className="h-3.5 w-3.5" />
      )}
      {done
        ? "Itens adicionados ao seu Radar!"
        : `Monitorar todos (${itemCount}) em 1 clique`}
    </Button>
  );
}
