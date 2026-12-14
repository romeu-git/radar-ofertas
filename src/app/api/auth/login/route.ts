import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionCookie } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/security/audit";
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";
import { loginSchema } from "@/lib/validation/schemas";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 min

export async function POST(request: Request) {
  const ip = getClientIp(request);

  // Rate limit distribuído (Redis quando configurado, fallback memória local)
  const ipRate = await checkRateLimitDistributed(
    `login:ip:${ip}`,
    15,
    15 * 60 * 1000
  );
  if (!ipRate.allowed) {
    return NextResponse.json(
      {
        error: `Muitas tentativas de login. Aguarde ${ipRate.retryAfterSeconds}s e tente novamente.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
      }
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });

    if (user?.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const minutesLeft = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000)
      );
      return NextResponse.json(
        {
          error: `Conta temporariamente bloqueada após múltiplas tentativas incorretas. Tente novamente em ~${minutesLeft} min.`,
        },
        { status: 423 }
      );
    }

    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      if (user) {
        const nextAttempts = user.failedLoginAttempts + 1;
        const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: shouldLock ? 0 : nextAttempts,
            lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MS) : null,
          },
        });
        await recordAuditLog({
          userId: user.id,
          action: shouldLock ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
          resource: "auth/login",
          ipAddress: ip,
          metadata: { attempts: nextAttempts },
        });
      }

      return NextResponse.json(
        { error: "E-mail ou senha incorretos." },
        { status: 401 }
      );
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    await createSessionCookie(
      {
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role === "ADMIN" ? "ADMIN" : "USER",
        plan: user.plan,
      },
      {
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
      }
    );

    await recordAuditLog({
      userId: user.id,
      action: "LOGIN_SUCCESS",
      resource: "auth/login",
      ipAddress: ip,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        plan: user.plan,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Erro interno ao autenticar." },
      { status: 500 }
    );
  }
}
