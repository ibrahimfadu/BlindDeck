import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { getOrCreateSettings } from "@/lib/deck";
import { normalizeUsername } from "@/lib/leetcode";
import { getWeekRange } from "@/lib/dates";
import { parseJsonBody } from "@/lib/apiJson";
import { attachDemoStateCookie, readDemoState } from "@/lib/demo";

export const dynamic = "force-dynamic";

const settingsPatchSchema = z.object({
  leetcodeUsername: z.string().max(120).nullable().optional(),
  weeklyTarget: z.number().int().min(3).max(40).optional(),
  activeSheet: z
    .enum(["all", "neetcode-150", "striver-sde", "blind-75", "grind-75"])
    .optional(),
  hideDifficulty: z.boolean().optional(),
  rolloverMode: z.enum(["rollover", "fresh"]).optional(),
  difficultyMix: z
    .enum([
      "balanced",
      "easy_focus",
      "medium_focus",
      "no_hard",
      "easy_only",
      "medium_only",
      "hard_only",
    ])
    .optional(),
  autoSyncOnLoad: z.boolean().optional(),
  adjustCurrentWeek: z.boolean().optional(),
});

export async function GET() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.user.id;

    if (auth.user.isDemo) {
      const catalog = await getCachedCatalog();
      const demo = await readDemoState(catalog);
      return NextResponse.json({
        settings: {
          leetcodeUsername: null,
          weeklyTarget: demo.target,
          activeSheet: demo.sheet,
          hideDifficulty: demo.hideDiff,
          rolloverMode: "rollover",
          difficultyMix: demo.mix,
          autoSyncOnLoad: false,
          lastSyncedAt: null,
          lcTotalSolved: null,
          lcEasySolved: null,
          lcMediumSolved: null,
          lcHardSolved: null,
          lcRanking: null,
          lcRealName: null,
        },
        recentLogs: [],
        user: auth.user,
      });
    }

    const settings = await getOrCreateSettings(userId);
    const recentLogs = await prisma.syncLog.findMany({
      where: { userId },
      orderBy: { syncedAt: "desc" },
      take: 8,
    });
    return NextResponse.json({
      settings,
      recentLogs,
      user: auth.user,
    });
  } catch (err) {
    console.error("GET /api/settings failed:", err);
    return NextResponse.json(
      { error: "Failed to load settings." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.user.id;

    const body = await parseJsonBody(req);
    if (!body.ok) return body.response;
    const parsed = settingsPatchSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings values.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { adjustCurrentWeek, leetcodeUsername, ...rest } = parsed.data;

    if (auth.user.isDemo) {
      const catalog = await getCachedCatalog();
      const demo = await readDemoState(catalog);
      if (parsed.data.activeSheet) demo.sheet = parsed.data.activeSheet;
      if (parsed.data.hideDifficulty !== undefined) demo.hideDiff = parsed.data.hideDifficulty;
      if (parsed.data.weeklyTarget !== undefined) demo.target = parsed.data.weeklyTarget;
      if (parsed.data.difficultyMix) demo.mix = parsed.data.difficultyMix;
      const res = NextResponse.json({
        settings: {
          leetcodeUsername: null,
          weeklyTarget: demo.target,
          activeSheet: demo.sheet,
          hideDifficulty: demo.hideDiff,
          rolloverMode: parsed.data.rolloverMode ?? "rollover",
          difficultyMix: demo.mix,
          autoSyncOnLoad: false,
          lastSyncedAt: null,
          lcTotalSolved: null,
          lcEasySolved: null,
          lcMediumSolved: null,
          lcHardSolved: null,
          lcRanking: null,
          lcRealName: null,
        },
      });
      attachDemoStateCookie(res, demo);
      return res;
    }
    const normalizedUser =
      leetcodeUsername === null
        ? null
        : leetcodeUsername !== undefined
        ? normalizeUsername(leetcodeUsername) || null
        : undefined;

    const updated = await prisma.userSettings.upsert({
      where: { userId },
      update: {
        ...rest,
        ...(normalizedUser !== undefined ? { leetcodeUsername: normalizedUser } : {}),
      },
      create: {
        userId,
        ...rest,
        leetcodeUsername: normalizedUser ?? null,
      },
    });

    if (adjustCurrentWeek && parsed.data.weeklyTarget !== undefined) {
      const { weekStart } = getWeekRange();
      const cycle = await prisma.weeklyCycle.findUnique({
        where: { userId_weekStart: { userId, weekStart } },
        include: { slots: { orderBy: { slotIndex: "asc" } } },
      });

      if (cycle) {
        const regularSlots = cycle.slots.filter((s) => !s.isBonus && !s.isFocused);
        const currentTotal = regularSlots.length;
        const desiredTotal = parsed.data.weeklyTarget;

        if (desiredTotal < currentTotal) {
          const removable = regularSlots
            .filter((s) => s.status === "pending")
            .reverse()
            .slice(0, currentTotal - desiredTotal);
          if (removable.length > 0) {
            await prisma.weeklyDeckSlot.deleteMany({
              where: { id: { in: removable.map((r) => r.id) } },
            });
          }
        } else if (desiredTotal > currentTotal) {
          const needed = desiredTotal - currentTotal;
          const [patterns, doneRows] = await Promise.all([
            prisma.pattern.findMany({
              include: { problems: { select: { id: true } } },
            }),
            prisma.userProblemProgress.findMany({
              where: { userId, status: { in: ["solved", "prior_solved"] } },
              select: { problemId: true },
            }),
          ]);
          const doneSet = new Set(doneRows.map((r) => r.problemId));
          const eligible = patterns.filter((p) =>
            p.problems.some((pr) => !doneSet.has(pr.id))
          );

          if (eligible.length > 0) {
            const counts = new Map<number, number>();
            for (const s of cycle.slots) {
              counts.set(s.patternId, (counts.get(s.patternId) ?? 0) + 1);
            }
            const nextIndexStart =
              cycle.slots.length > 0
                ? Math.max(...cycle.slots.map((s) => s.slotIndex)) + 1
                : 0;

            const toCreate: Array<{
              cycleId: number;
              slotIndex: number;
              patternId: number;
              status: string;
              isBonus: boolean;
            }> = [];
            for (let i = 0; i < needed; i++) {
              const minC = Math.min(...eligible.map((p) => counts.get(p.id) ?? 0));
              const tied = eligible.filter((p) => (counts.get(p.id) ?? 0) === minC);
              const pick = tied[crypto.randomInt(0, tied.length)];
              counts.set(pick.id, (counts.get(pick.id) ?? 0) + 1);
              toCreate.push({
                cycleId: cycle.id,
                slotIndex: nextIndexStart + i,
                patternId: pick.id,
                status: "pending",
                isBonus: false,
              });
            }

            await prisma.weeklyDeckSlot.createMany({ data: toCreate });
          }
        }

        const refreshedCount = await prisma.weeklyDeckSlot.count({
          where: { cycleId: cycle.id, isBonus: false, isFocused: false },
        });
        await prisma.weeklyCycle.update({
          where: { id: cycle.id },
          data: { targetCount: refreshedCount },
        });
      }
    }

    return NextResponse.json({ settings: updated });
  } catch (err) {
    console.error("PATCH /api/settings failed:", err);
    return NextResponse.json(
      { error: "Failed to save settings." },
      { status: 500 }
    );
  }
}
