import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { createSessionCookie } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/security/audit";
import {
  checkRateLimitDistributed,
  getClientIp,
} from "@/lib/security/rate-limit";
import { registerSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipRate = await checkRateLimitDistributed(
    `register:ip:${ip}`,
    8,
    60 * 60 * 1000
  );
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: "Limite de cadastros atingido. Tente novamente mais tarde." },
      { status: 429 }
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        role: "USER",
        plan: "FREE",
      },
    });

    await createSessionCookie(
      {
        userId: user.id,
        email: user.email,
        name: user.name,
        role: "USER",
        plan: "FREE",
      },
      {
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
      }
    );

    await recordAuditLog({
      userId: user.id,
      action: "REGISTER_SUCCESS",
      resource: "auth/register",
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          plan: user.plan,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Erro interno ao criar conta." },
      { status: 500 }
    );
  }
}
