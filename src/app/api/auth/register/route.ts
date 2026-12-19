import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ensureCatalogSeeded } from "@/lib/catalog";
import {
  attachSessionCookie,
  hashPassword,
  isAdminUser,
  normalizeAppUsername,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { parseJsonBody } from "@/lib/apiJson";

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(24, "Username must be at most 24 characters.")
    .regex(/^[a-zA-Z0-9_-]+$/, "Use only letters, numbers, dashes, or underscores."),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(100),
  inviteCode: z.string().max(100).optional(),
});

function inviteCodeMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided.trim(), "utf8");
  const b = Buffer.from(expected.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, 5, 10 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many signup attempts. Please wait ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    await ensureCatalogSeeded();

    const body = await parseJsonBody(req);
    if (!body.ok) return body.response;
    const parsed = registerSchema.safeParse(body.data);
    if (!parsed.success) {
      const firstErr = parsed.error.issues[0]?.message ?? "Invalid input.";
      return NextResponse.json({ error: firstErr }, { status: 400 });
    }

    // Optional invite gate when INVITE_CODE is configured in Vercel env vars
    const requiredInvite = process.env.INVITE_CODE?.trim();
    if (requiredInvite && !inviteCodeMatches(parsed.data.inviteCode ?? "", requiredInvite)) {
      return NextResponse.json(
        { error: "Invalid or missing invite code." },
        { status: 403 }
      );
    }

    const username = normalizeAppUsername(parsed.data.username);
    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json(
        { error: "That username is already taken. Try signing in instead." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        username,
        passwordHash,
        settings: {
          create: {
            weeklyTarget: 18,
            activeSheet: "all",
            hideDifficulty: true,
            rolloverMode: "rollover",
            difficultyMix: "balanced",
            autoSyncOnLoad: true,
          },
        },
      },
      select: { id: true, username: true },
    });

    const adminCheck = await isAdminUser({ id: user.id, username: user.username });
    const res = NextResponse.json(
      { user: { id: user.id, username: user.username, isAdmin: adminCheck.allowed } },
      { status: 201 }
    );
    attachSessionCookie(res, user.id, user.username, adminCheck.allowed);
    return res;
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "That username is already taken. Try signing in instead." },
        { status: 409 }
      );
    }
    console.error("POST /api/auth/register failed:", err);
    return NextResponse.json(
      { error: "Could not create account. Check DATABASE_URL and SESSION_SECRET." },
      { status: 500 }
    );
  }
}
