import { prisma } from "@/lib/db";

export type AuditAction =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "ACCOUNT_LOCKED"
  | "REGISTER_SUCCESS"
  | "LOGOUT"
  | "SESSION_REVOKED_ALL"
  | "SESSION_REVOKED_SINGLE"
  | "LGPD_DATA_EXPORTED"
  | "PRODUCT_TAMPER_BLOCKED"
  | "PRODUCT_PRICE_CALIBRATED"
  | "PASSWORD_RESET_REQUESTED"
  | "PASSWORD_RESET_COMPLETED"
  | "PLAN_UPDATED"
  | "WEBHOOK_CHANNEL_CREATED";

export async function recordAuditLog(params: {
  userId?: string | null;
  action: AuditAction;
  resource?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        resource: params.resource ?? null,
        ipAddress: params.ipAddress ?? null,
        metadata: params.metadata ? JSON.stringify(params.metadata) : null,
      },
    });
  } catch (err) {
    console.error("AuditLog write failed:", err);
  }
}
