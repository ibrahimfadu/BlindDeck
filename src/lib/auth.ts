import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "blinddeck_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 days

// Local dev fallback only — in production, set SESSION_SECRET in your host's environment variables.
let devEphemeralSecret: string | null = null;
function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET environment variable must be set (at least 16 characters) in production."
    );
  }
  if (!devEphemeralSecret) {
    devEphemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return devEphemeralSecret;
}

function scryptAsync(password: string, salt: string, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = await scryptAsync(password, salt, 64);
  const stored = Buffer.from(keyHex, "hex");
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

interface SessionPayload {
  uid: string;
  usr?: string;
  adm?: boolean;
  demo?: boolean;
  exp: number;
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;

    const expectedSig = crypto
      .createHmac("sha256", getSessionSecret())
      .update(encoded)
      .digest();
    const providedSig = Buffer.from(sig, "base64url");
    if (expectedSig.length !== providedSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, providedSig)) return null;

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;

    if (!payload.uid || typeof payload.exp !== "number") return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function attachSessionCookie(
  res: NextResponse,
  userId: string,
  username?: string,
  isAdmin?: boolean
): void {
  const token = signToken({
    uid: userId,
    ...(username ? { usr: username } : {}),
    ...(isAdmin !== undefined ? { adm: isAdmin } : {}),
    exp: Date.now() + SESSION_MAX_AGE_SEC * 1000,
  });

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  });
}

export function attachDemoSessionCookie(res: NextResponse): void {
  const token = signToken({
    uid: "demo",
    usr: "demo",
    adm: false,
    demo: true,
    exp: Date.now() + 60 * 60 * 24 * 1000, // 24 hours
  });

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Session cookie (no maxAge) or short 1-day lifetime so demo feels clearly temporary
    maxAge: 60 * 60 * 24,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export interface SessionUser {
  id: string;
  username: string;
  isAdmin?: boolean;
  isDemo?: boolean;
}

/**
 * Fast zero-DB session check from the HMAC-signed cookie payload.
 * Falls back to the database only for legacy cookies issued before username/admin claims were added.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;

  const payload = verifyToken(raw);
  if (!payload) return null;

  if (payload.demo) {
    return {
      id: "demo",
      username: "demo",
      isAdmin: false,
      isDemo: true,
    };
  }

  if (payload.usr) {
    return {
      id: payload.uid,
      username: payload.usr,
      isAdmin: Boolean(payload.adm),
      isDemo: false,
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.uid },
    select: { id: true, username: true },
  });

  return user ?? null;
}

export async function requireApiUser(): Promise<
  { user: SessionUser; errorResponse: null } | { user: null; errorResponse: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Please sign in to continue." },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export function normalizeAppUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Determines whether a signed-in user has access to `/admin`.
 * - If ADMIN_USERNAME is set (comma-separated allowed), strictly matches that list.
 * - Otherwise defaults to the first registered user in the database so it works immediately.
 */
export async function isAdminUser(user: SessionUser | null): Promise<{
  allowed: boolean;
  source: "env" | "first_user";
}> {
  if (!user || user.isDemo) return { allowed: false, source: "first_user" };

  const configured = (process.env.ADMIN_USERNAME ?? "")
    .split(",")
    .map((u) => normalizeAppUsername(u))
    .filter(Boolean);

  if (configured.length > 0) {
    return {
      allowed: configured.includes(normalizeAppUsername(user.username)),
      source: "env",
    };
  }

  const firstUser = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  return {
    allowed: Boolean(firstUser && firstUser.id === user.id),
    source: "first_user",
  };
}

export async function requireAdminApiUser(): Promise<
  | { user: SessionUser; source: "env" | "first_user"; errorResponse: null }
  | { user: null; source: null; errorResponse: NextResponse }
> {
  const auth = await requireApiUser();
  if (auth.errorResponse) {
    return { user: null, source: null, errorResponse: auth.errorResponse };
  }
  const check = await isAdminUser(auth.user);
  if (!check.allowed) {
    return {
      user: null,
      source: null,
      errorResponse: NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user, source: check.source, errorResponse: null };
}
