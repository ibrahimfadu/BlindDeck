import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApiUser } from "@/lib/auth";
import { getWeekRange } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAdminApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { weekStart } = getWeekRange();

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        username: true,
        createdAt: true,
        settings: {
          select: {
            leetcodeUsername: true,
            weeklyTarget: true,
            lcTotalSolved: true,
            lcEasySolved: true,
            lcMediumSolved: true,
            lcHardSolved: true,
            lastSyncedAt: true,
          },
        },
        progress: {
          select: {
            status: true,
            solvedAt: true,
          },
        },
        cycles: {
          where: { weekStart },
          select: {
            targetCount: true,
            slots: {
              select: {
                status: true,
                isBonus: true,
              },
            },
          },
        },
      },
    });

    const formatted = users.map((u, idx) => {
      const solvedCount = u.progress.filter((p) => p.status === "solved").length;
      const priorSolvedCount = u.progress.filter((p) => p.status === "prior_solved").length;
      const currentCycle = u.cycles[0] ?? null;
      const regularSlots = currentCycle
        ? currentCycle.slots.filter((s) => !s.isBonus)
        : [];
      const weekCompleted = regularSlots.filter((s) => s.status === "completed").length;
      const weekBonus = currentCycle
        ? currentCycle.slots.filter((s) => s.isBonus && s.status === "completed").length
        : 0;
      const weekTarget = currentCycle ? regularSlots.length : u.settings?.weeklyTarget ?? 18;

      const lastSolveTs = u.progress
        .map((p) => p.solvedAt?.getTime() ?? 0)
        .reduce((max, cur) => Math.max(max, cur), 0);

      return {
        id: u.id,
        username: u.username,
        isSelf: u.id === auth.user.id,
        isFirstUser: idx === 0,
        createdAt: u.createdAt.toISOString(),
        leetcodeUsername: u.settings?.leetcodeUsername ?? null,
        lcTotalSolved: u.settings?.lcTotalSolved ?? null,
        lcEasySolved: u.settings?.lcEasySolved ?? null,
        lcMediumSolved: u.settings?.lcMediumSolved ?? null,
        lcHardSolved: u.settings?.lcHardSolved ?? null,
        lastSyncedAt: u.settings?.lastSyncedAt?.toISOString() ?? null,
        solvedCount,
        priorSolvedCount,
        weekCompleted,
        weekBonus,
        weekTarget,
        lastSolvedAt: lastSolveTs > 0 ? new Date(lastSolveTs).toISOString() : null,
      };
    });

    const summary = {
      totalUsers: formatted.length,
      linkedLeetCode: formatted.filter((u) => Boolean(u.leetcodeUsername)).length,
      totalSolvedHere: formatted.reduce((sum, u) => sum + u.solvedCount, 0),
      activeThisWeek: formatted.filter((u) => u.weekCompleted > 0 || u.weekBonus > 0).length,
    };

    return NextResponse.json({
      users: formatted,
      summary,
      adminRule: auth.source,
      currentAdmin: auth.user.username,
    });
  } catch (err) {
    console.error("GET /api/admin/users failed:", err);
    return NextResponse.json(
      { error: "Failed to load users." },
      { status: 500 }
    );
  }
}
