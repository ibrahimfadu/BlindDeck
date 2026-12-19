import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { getOrCreateCurrentCycle } from "@/lib/deck";
import { formatWeekLabel, isWeekPast } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.user.id;

    await getOrCreateCurrentCycle(userId);

    const [cycles, allPatterns, progressRows] = await Promise.all([
      prisma.weeklyCycle.findMany({
        where: { userId },
        orderBy: { weekStart: "desc" },
        take: 12,
        include: {
          slots: {
            orderBy: { slotIndex: "asc" },
            include: {
              pattern: true,
              problem: {
                select: {
                  id: true,
                  leetcodeId: true,
                  title: true,
                  difficulty: true,
                  url: true,
                },
              },
            },
          },
        },
      }),
      prisma.pattern.findMany({
        orderBy: { sortOrder: "asc" },
        include: { problems: { select: { id: true } } },
      }),
      prisma.userProblemProgress.findMany({
        where: { userId },
      }),
    ]);

    const progMap = new Map(progressRows.map((p) => [p.problemId, p]));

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
            return {
              id: p.id,
              slug: p.slug,
              name: p.name,
              planned: slotsForPattern.length,
              completed: completedForPattern.length,
              totalSolvedEver: p.problems.filter((pr) => {
                const st = progMap.get(pr.id)?.status;
                return st === "solved" || st === "prior_solved";
              }).length,
              totalInPattern: p.problems.length,
              problems: completedForPattern
                .filter((s) => s.problem)
                .map((s) => {
                  const prog = progMap.get(s.problem!.id);
                  return {
                    id: s.problem!.id,
                    leetcodeId: s.problem!.leetcodeId,
                    title: s.problem!.title,
                    difficulty: s.problem!.difficulty,
                    url: s.problem!.url,
                    solvedVia: prog?.solvedVia ?? null,
                    solvedAt: prog?.solvedAt?.toISOString() ?? null,
                  };
                }),
            };
          })
        : null;

      const completedProblems = cycle.slots
        .filter((s) => s.status === "completed" && s.problem)
        .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0))
        .map((s) => {
          const prog = progMap.get(s.problem!.id);
          return {
            id: s.problem!.id,
            leetcodeId: s.problem!.leetcodeId,
            title: s.problem!.title,
            difficulty: s.problem!.difficulty,
            url: s.problem!.url,
            patternName: s.pattern.name,
            solvedVia: prog?.solvedVia ?? null,
            completedAt: s.completedAt?.toISOString() ?? null,
            isBonus: s.isBonus,
          };
        });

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
