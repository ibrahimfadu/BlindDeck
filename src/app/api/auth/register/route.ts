import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureCatalogSeeded } from "@/lib/catalog";
import {
  attachSessionCookie,
  hashPassword,
  isAdminUser,
  normalizeAppUsername,
} from "@/lib/auth";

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
});

export async function POST(req: NextRequest) {
  try {
    await ensureCatalogSeeded();

    const raw = await req.json();
    const parsed = registerSchema.safeParse(raw);
    if (!parsed.success) {
      const firstErr = parsed.error.issues[0]?.message ?? "Invalid input.";
      return NextResponse.json({ error: firstErr }, { status: 400 });
    }

    const username = normalizeAppUsername(parsed.data.username);
    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json(
        { error: "That username is already taken. Try signing in instead." },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: {
        username,
        passwordHash: hashPassword(parsed.data.password),
        settings: {
          create: {
            weeklyTarget: 18,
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
    console.error("POST /api/auth/register failed:", err);
    return NextResponse.json(
      { error: "Could not create account. Check DATABASE_URL and SESSION_SECRET." },
      { status: 500 }
    );
  }
}
