import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { getOrCreateCurrentCycle } from "@/lib/deck";
import { formatWeekLabel, getWeekRange, isWeekPast } from "@/lib/dates";
import { readDemoState } from "@/lib/demo";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.user.id;

    if (auth.user.isDemo) {
      const catalog = await getCachedCatalog();
      const demo = await readDemoState(catalog);
      const week = getWeekRange();
      const doneSet = new Set(demo.doneSlots);
      const solvedSet = new Set(demo.solvedIds);
      const priorSet = new Set(demo.priorIds);

      const completedProblems = [...demo.solvedIds]
        .reverse()
        .map((lcId) => catalog.problems.find((p) => p.leetcodeId === lcId))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map((pr) => ({
          id: pr.id,
          leetcodeId: pr.leetcodeId,
          title: pr.title,
          difficulty: pr.difficulty,
          url: pr.url,
          patternName: pr.patternName,
          solvedVia: "manual",
          completedAt: new Date().toISOString(),
          isBonus: false,
        }));

      return NextResponse.json({
        cycles: [
          {
            id: 0,
            weekStart: week.weekStart,
            weekEnd: week.weekEnd,
            label: `${formatWeekLabel(week.weekStart, week.weekEnd)} (Demo)`,
            isPast: false,
            isRevealed: false,
            manuallyRevealed: false,
            targetCount: demo.slotOrder.length,
            completedCount: demo.doneSlots.length,
            bonusCompletedCount: 0,
            totalPatternsInPool: catalog.patterns.length,
            coveredPatternsCount: null,
            maskedSlots: demo.slotOrder.map((patId, idx) => ({
              slotIndex: idx,
              status: doneSet.has(patId) ? "completed" : "pending",
              isBonus: false,
            })),
            completedProblems,
            patternCoverage: catalog.patterns.map((p) => {
              const patProbs = catalog.problems.filter((pr) => pr.patternId === p.id);
              return {
                id: p.id,
                slug: p.slug,
                name: p.name,
                planned: 1,
                completed: doneSet.has(p.id) ? 1 : 0,
                totalSolvedEver: patProbs.filter(
                  (pr) => solvedSet.has(pr.leetcodeId) || priorSet.has(pr.leetcodeId)
                ).length,
                totalInPattern: patProbs.length,
                problems: [],
              };
            }),
          },
        ],
        totalPatterns: catalog.patterns.length,
      });
    }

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
