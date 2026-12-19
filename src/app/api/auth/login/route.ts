import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  attachSessionCookie,
  isAdminUser,
  normalizeAppUsername,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { parseJsonBody } from "@/lib/apiJson";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many sign-in attempts. Please wait ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await parseJsonBody(req);
    if (!body.ok) return body.response;
    const parsed = loginSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter both username and password." },
        { status: 400 }
      );
    }

    const username = normalizeAppUsername(parsed.data.username);
    const user = await prisma.user.findUnique({ where: { username } });

    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const adminCheck = await isAdminUser({ id: user.id, username: user.username });
    const res = NextResponse.json({
      user: { id: user.id, username: user.username, isAdmin: adminCheck.allowed },
    });
    attachSessionCookie(res, user.id, user.username, adminCheck.allowed);
    return res;
  } catch (err) {
    console.error("POST /api/auth/login failed:", err);
    return NextResponse.json(
      { error: "Failed to sign in." },
      { status: 500 }
    );
  }
}
