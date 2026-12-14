import { NextResponse } from "next/server";
import { getSession, revokeCurrentSession } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/security/audit";
import { getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const session = await getSession();
  await revokeCurrentSession();
  if (session) {
    await recordAuditLog({
      userId: session.userId,
      action: "LOGOUT",
      resource: "auth/logout",
      ipAddress: getClientIp(request),
    });
  }
  return NextResponse.json({ ok: true });
}
