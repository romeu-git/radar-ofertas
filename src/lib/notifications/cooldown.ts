import type { CooldownDecision } from "@/lib/notifications/types";

export interface CooldownCheckInput {
  lastAlertedAt: Date | null;
  lastAlertedPriceCents: number | null;
  currentPriceCents: number;
  cooldownHours: number;
  now?: Date;
  bypassCooldown?: boolean;
  /** Permite furar o cooldown se houver nova queda relevante abaixo do último preço alertado */
  extraDropOverridePercent?: number;
}

/**
 * Avalia se um alerta pode ser disparado respeitando a trava anti-spam configurável.
 */
export function evaluateNotificationCooldown(
  input: CooldownCheckInput
): CooldownDecision {
  if (input.bypassCooldown) {
    return { allowed: true };
  }

  if (!input.lastAlertedAt) {
    return { allowed: true };
  }

  const now = input.now ?? new Date();
  const cooldownMs = Math.max(1, input.cooldownHours) * 60 * 60 * 1000;
  const elapsedMs = now.getTime() - input.lastAlertedAt.getTime();

  if (elapsedMs >= cooldownMs) {
    return { allowed: true };
  }

  // Override inteligente: se o preço caiu mais >= 5% em relação ao último preço já alertado
  const overrideThreshold = input.extraDropOverridePercent ?? 5;
  if (
    input.lastAlertedPriceCents &&
    input.lastAlertedPriceCents > 0 &&
    input.currentPriceCents < input.lastAlertedPriceCents
  ) {
    const extraDrop =
      ((input.lastAlertedPriceCents - input.currentPriceCents) /
        input.lastAlertedPriceCents) *
      100;
    if (extraDrop >= overrideThreshold) {
      return {
        allowed: true,
        reason: `Nova queda adicional de ${extraDrop.toFixed(1)}% superou a trava de cooldown.`,
      };
    }
  }

  const nextAllowedAt = new Date(input.lastAlertedAt.getTime() + cooldownMs);
  const remainingMinutes = Math.max(
    1,
    Math.ceil((nextAllowedAt.getTime() - now.getTime()) / (60 * 1000))
  );

  return {
    allowed: false,
    reason: `Cooldown anti-spam de ${input.cooldownHours}h ativo (próximo disparo liberado em ~${remainingMinutes} min).`,
    nextAllowedAt,
  };
}
