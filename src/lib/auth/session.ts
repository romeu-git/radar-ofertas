import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import { generateSecureToken, sha256Hex } from "@/lib/security/crypto";

export const SESSION_COOKIE_NAME = "radar_ofertas_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 dias

export interface SessionPayload {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  role: "USER" | "ADMIN";
  plan: "FREE" | "PRO" | "AGENCY";
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getEnvConfig().authSecret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.sessionId !== "string"
    ) {
      return null;
    }
    const plan =
      payload.plan === "PRO" || payload.plan === "AGENCY"
        ? payload.plan
        : "FREE";
    return {
      sessionId: payload.sessionId,
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role === "ADMIN" ? "ADMIN" : "USER",
      plan,
    };
  } catch {
    return null;
  }
}

/**
 * Cria sessão persistida e revogável no banco de dados e grava JWT assinado em cookie HttpOnly.
 */
export async function createSessionCookie(
  user: {
    userId: string;
    email: string;
    name: string;
    role: "USER" | "ADMIN";
    plan?: string;
  },
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<string> {
  const rawToken = generateSecureToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  const dbSession = await prisma.session.create({
    data: {
      userId: user.userId,
      tokenHash,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent?.slice(0, 220) ?? null,
      expiresAt,
    },
  });

  const plan =
    user.plan === "PRO" || user.plan === "AGENCY" ? user.plan : "FREE";

  const jwt = await signSessionToken({
    sessionId: dbSession.id,
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
    plan,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return dbSession.id;
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const parsed = await verifySessionToken(token);
    if (parsed?.sessionId) {
      await prisma.session
        .updateMany({
          where: { id: parsed.sessionId, revokedAt: null },
          data: { revokedAt: new Date() },
        })
        .catch(() => {});
    }
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function revokeAllUserSessions(userId: string): Promise<number> {
  const res = await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return res.count;
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Valida JWT + existência e vigência da sessão revogável no banco.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const parsed = await verifySessionToken(token);
  if (!parsed) return null;

  const dbSession = await prisma.session.findUnique({
    where: { id: parsed.sessionId },
    select: {
      id: true,
      userId: true,
      revokedAt: true,
      expiresAt: true,
      user: { select: { role: true, plan: true, name: true, email: true } },
    },
  });

  if (
    !dbSession ||
    dbSession.revokedAt !== null ||
    dbSession.expiresAt.getTime() <= Date.now()
  ) {
    return null;
  }

  const plan =
    dbSession.user.plan === "PRO" || dbSession.user.plan === "AGENCY"
      ? dbSession.user.plan
      : "FREE";

  return {
    sessionId: dbSession.id,
    userId: dbSession.userId,
    email: dbSession.user.email,
    name: dbSession.user.name,
    role: dbSession.user.role === "ADMIN" ? "ADMIN" : "USER",
    plan,
  };
}
