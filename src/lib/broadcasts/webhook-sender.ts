export interface BroadcastChannelTarget {
  id: string;
  name: string;
  provider: string; // "TELEGRAM_BOT" | "EVOLUTION_API" | "WHATSAPP_CLOUD"
  webhookUrl: string;
  targetId: string;
  authToken: string | null;
}

export interface BroadcastSendResult {
  channelId: string;
  provider: string;
  status: "SENT" | "MOCK_SENT" | "FAILED";
  responseBody: string;
  errorMessage?: string;
}

function isPlaceholderWebhook(url: string): boolean {
  return (
    url.includes("<TOKEN>") ||
    url.includes("seudominio.com") ||
    url.includes("example.com") ||
    url.includes("mock://")
  );
}

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^fc/i,
  /^fd/i,
  /^fe80/i,
  /\.local$/i,
  /\.internal$/i,
];

/**
 * Proteção anti-SSRF: permite apenas HTTPS público em webhooks externos reais.
 */
export function validateSafeWebhookUrl(rawUrl: string): {
  valid: boolean;
  reason?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: "URL de webhook inválida." };
  }

  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      reason: "Apenas webhooks HTTPS são permitidos por segurança.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_IP_PATTERNS.some((pattern) => pattern.test(host))) {
    return {
      valid: false,
      reason:
        "Endereços internos, loopback ou metadados de rede privada não são permitidos em webhooks.",
    };
  }

  return { valid: true };
}

/**
 * Envia o post aprovado para Telegram Bot API, Evolution API ou WhatsApp Cloud API.
 * Quando o webhook é um placeholder de demonstração ou não há authToken configurado,
 * executa em modo MOCK_SENT seguro para validar o fluxo completo sem disparos acidentais.
 */
export async function sendBroadcastToChannel(
  channel: BroadcastChannelTarget,
  message: string
): Promise<BroadcastSendResult> {
  if (isPlaceholderWebhook(channel.webhookUrl) || !channel.authToken) {
    return {
      channelId: channel.id,
      provider: channel.provider,
      status: "MOCK_SENT",
      responseBody: JSON.stringify({
        mock: true,
        provider: channel.provider,
        targetId: channel.targetId,
        previewLength: message.length,
        dispatchedAt: new Date().toISOString(),
      }),
    };
  }

  const safety = validateSafeWebhookUrl(channel.webhookUrl);
  if (!safety.valid) {
    return {
      channelId: channel.id,
      provider: channel.provider,
      status: "FAILED",
      responseBody: "",
      errorMessage: safety.reason ?? "Webhook bloqueado pela política anti-SSRF.",
    };
  }

  try {
    let body: Record<string, unknown>;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (channel.provider === "TELEGRAM_BOT") {
      body = {
        chat_id: channel.targetId,
        text: message,
        parse_mode: "Markdown",
        disable_web_page_preview: false,
      };
    } else if (channel.provider === "EVOLUTION_API") {
      headers["apikey"] = channel.authToken;
      body = {
        number: channel.targetId,
        text: message,
      };
    } else {
      headers["Authorization"] = `Bearer ${channel.authToken}`;
      body = {
        messaging_product: "whatsapp",
        to: channel.targetId,
        type: "text",
        text: { body: message, preview_url: true },
      };
    }

    const res = await fetch(channel.webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const text = await res.text();

    if (!res.ok) {
      return {
        channelId: channel.id,
        provider: channel.provider,
        status: "FAILED",
        responseBody: text.slice(0, 500),
        errorMessage: `Webhook retornou HTTP ${res.status}`,
      };
    }

    return {
      channelId: channel.id,
      provider: channel.provider,
      status: "SENT",
      responseBody: text.slice(0, 500),
    };
  } catch (err) {
    return {
      channelId: channel.id,
      provider: channel.provider,
      status: "FAILED",
      responseBody: "",
      errorMessage:
        err instanceof Error ? err.message : "Erro de conexão com webhook",
    };
  }
}
