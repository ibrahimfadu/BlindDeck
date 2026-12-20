import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { syncLeetCodeProfile } from "@/lib/leetcode";
import { getMaskedDeckState } from "@/lib/deck";

export const dynamic = "force-dynamic";

const syncSchema = z
  .object({
    username: z.string().trim().min(1).max(100).optional(),
  })
  .optional();

export async function GET() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;
  if (auth.user.isDemo) {
    return NextResponse.json({ logs: [] });
  }

  const logs = await prisma.syncLog.findMany({
    where: { userId: auth.user.id },
    orderBy: { syncedAt: "desc" },
    take: 15,
  });
  return NextResponse.json({ logs });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    if (auth.user.isDemo) {
      return NextResponse.json(
        { error: "LeetCode sync requires a free account. In Demo Mode, try Mark Solved to reveal the pattern!" },
        { status: 403 }
      );
    }

    const rl = checkRateLimit(`sync:${auth.user.id}`, 1, 8_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Please wait ${rl.retryAfterSec}s before syncing again.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const raw = await req.json().catch(() => undefined);
    const parsed = syncSchema.safeParse(raw);
    const username = parsed.success ? parsed.data?.username : undefined;

    const syncResult = await syncLeetCodeProfile(auth.user.id, username);
    const deck = await getMaskedDeckState(auth.user.id);

    return NextResponse.json({
      sync: syncResult,
      deck,
    });
  } catch (err) {
    console.error("POST /api/sync failed:", err);
    return NextResponse.json(
      { error: "Failed to sync with LeetCode." },
      { status: 500 }
    );
  }
}
