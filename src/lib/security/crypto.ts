import crypto from "node:crypto";
import { getEnvConfig } from "@/lib/env";

const ENC_PREFIX = "enc:v1:";

function deriveAesKey(secret?: string): Buffer {
  const raw = secret ?? getEnvConfig().encryptionKey;
  return crypto.createHash("sha256").update(raw).digest();
}

/**
 * Criptografa segredos (ex.: authToken de webhooks) em repouso usando AES-256-GCM autenticado.
 */
export function encryptSecret(plaintext: string, secretOverride?: string): string {
  if (!plaintext) return "";
  if (plaintext.startsWith(ENC_PREFIX)) return plaintext;

  const key = deriveAesKey(secretOverride);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString("base64url")}:${authTag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

/**
 * Descriptografa segredos protegidos com AES-256-GCM; mantém compatibilidade com registros legados sem prefixo.
 */
export function decryptSecret(stored: string | null | undefined, secretOverride?: string): string {
  if (!stored) return "";
  if (!stored.startsWith(ENC_PREFIX)) {
    return stored;
  }

  const parts = stored.slice(ENC_PREFIX.length).split(":");
  if (parts.length !== 3) {
    throw new Error("Formato de segredo criptografado inválido.");
  }

  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveAesKey(secretOverride);
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64url")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function signHmacSha256Hex(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyHmacSha256Hex(
  payload: string,
  providedSignatureHex: string,
  secret: string
): boolean {
  if (!providedSignatureHex || !secret) return false;
  const expected = signHmacSha256Hex(payload, secret);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(providedSignatureHex.trim().toLowerCase(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Comparação em tempo constante (constant-time) para segredos (ex.: CRON_SECRET),
 * usando SHA-256 prévio para normalizar comprimentos e evitar timing side-channels.
 */
export function safeCompareSecret(
  provided: string | null | undefined,
  expected: string | null | undefined
): boolean {
  if (!provided || !expected) return false;
  const a = crypto.createHash("sha256").update(provided, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}
