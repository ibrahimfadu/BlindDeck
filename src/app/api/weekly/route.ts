import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { getOrCreateCurrentCycle } from "@/lib/deck";
import { formatWeekLabel, isWeekPast } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.user.id;

    // Fetch catalog + cycles + progress in parallel (cuts round-trips dramatically)
    const [catalog, , cycles, progressRows] = await Promise.all([
      getCachedCatalog(),
      getOrCreateCurrentCycle(userId),
      prisma.weeklyCycle.findMany({
        where: { userId },
        orderBy: { weekStart: "desc" },
        take: 12,
        include: {
          slots: { orderBy: { slotIndex: "asc" } },
        },
      }),
      prisma.userProblemProgress.findMany({ where: { userId } }),
    ]);

    const progMap = new Map(progressRows.map((p) => [p.problemId, p]));
    const allPatterns = catalog.patterns;

    const responseCycles = cycles.map((cycle) => {
      const isPast = isWeekPast(cycle.weekEnd);
      const isRevealed = isPast || Boolean(cycle.revealedAt);
      const regularSlots = cycle.slots.filter((s) => !s.isBonus && !s.isFocused);
      const bonusSlots = cycle.slots.filter((s) => s.isBonus);
      const completedRegular = regularSlots.filter((s) => s.status === "completed").length;
      const completedBonus = bonusSlots.filter((s) => s.status === "completed").length;

      const patternCoverage = isRevealed
        ? allPatterns.map((p) => {
            const slotsForPattern = cycle.slots.filter((s) => s.patternId === p.id);
            const completedForPattern = slotsForPattern.filter((s) => s.status === "completed");
            const patProblems = catalog.problems.filter((pr) => pr.patternId === p.id);
            return {
              id: p.id,
              slug: p.slug,
              name: p.name,
              planned: slotsForPattern.length,
              completed: completedForPattern.length,
              totalSolvedEver: patProblems.filter((pr) => {
                const st = progMap.get(pr.id)?.status;
                return st === "solved" || st === "prior_solved";
              }).length,
              totalInPattern: patProblems.length,
              problems: completedForPattern
                .map((s) => (s.problemId ? catalog.problemById.get(s.problemId) : null))
                .filter((pr): pr is NonNullable<typeof pr> => Boolean(pr))
                .map((pr) => {
                  const prog = progMap.get(pr.id);
                  return {
                    id: pr.id,
                    leetcodeId: pr.leetcodeId,
                    title: pr.title,
                    difficulty: pr.difficulty,
                    url: pr.url,
                    solvedVia: prog?.solvedVia ?? null,
                    solvedAt: prog?.solvedAt?.toISOString() ?? null,
                  };
                }),
            };
          })
        : null;

      const completedProblems = cycle.slots
        .filter((s) => s.status === "completed" && s.problemId !== null)
        .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0))
        .map((s) => {
          const pr = catalog.problemById.get(s.problemId as number);
          const pat = catalog.patternById.get(s.patternId);
          if (!pr || !pat) return null;
          const prog = progMap.get(pr.id);
          return {
            id: pr.id,
            leetcodeId: pr.leetcodeId,
            title: pr.title,
            difficulty: pr.difficulty,
            url: pr.url,
            patternName: pat.name,
            solvedVia: prog?.solvedVia ?? null,
            completedAt: s.completedAt?.toISOString() ?? null,
            isBonus: s.isBonus,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

      return {
        id: cycle.id,
        weekStart: cycle.weekStart,
        weekEnd: cycle.weekEnd,
        label: formatWeekLabel(cycle.weekStart, cycle.weekEnd),
        isPast,
        isRevealed,
        manuallyRevealed: Boolean(cycle.revealedAt),
        targetCount: regularSlots.length,
        completedCount: completedRegular,
        bonusCompletedCount: completedBonus,
        totalPatternsInPool: allPatterns.length,
        coveredPatternsCount: isRevealed
          ? new Set(
              cycle.slots
                .filter((s) => s.status === "completed")
                .map((s) => s.patternId)
            ).size
          : null,
        maskedSlots: cycle.slots
          .filter((s) => !s.isFocused)
          .map((s) => ({
            slotIndex: s.slotIndex,
            status: s.status,
            isBonus: s.isBonus,
          })),
        completedProblems,
        patternCoverage,
      };
    });

    return NextResponse.json({
      cycles: responseCycles,
      totalPatterns: allPatterns.length,
    });
  } catch (err) {
    console.error("GET /api/weekly failed:", err);
    return NextResponse.json(
      { error: "Failed to load weekly overview." },
      { status: 500 }
    );
  }
}
