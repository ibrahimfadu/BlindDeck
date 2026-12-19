import crypto from "crypto";
import { prisma } from "./prisma";
import { ensureCatalogSeeded } from "./catalog";
import { getWeekRange, toDateKey } from "./dates";

export type DifficultyMix =
  | "balanced"
  | "easy_focus"
  | "medium_focus"
  | "no_hard"
  | "easy_only"
  | "medium_only"
  | "hard_only";

export type RequestedDifficulty = "Easy" | "Medium" | "Hard";

function strictDifficultyFromMix(mix: string): RequestedDifficulty | undefined {
  if (mix === "easy_only") return "Easy";
  if (mix === "medium_only") return "Medium";
  if (mix === "hard_only") return "Hard";
  return undefined;
}

function cryptoShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function declusterAdjacent(patternIds: number[]): number[] {
  if (patternIds.length <= 2) return patternIds;
  const arr = [...patternIds];
  for (let attempt = 0; attempt < 25; attempt++) {
    let hasAdjacent = false;
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] === arr[i - 1]) {
        hasAdjacent = true;
        for (let j = 0; j < arr.length; j++) {
          if (
            j !== i &&
            arr[j] !== arr[i] &&
            (j === 0 || arr[j - 1] !== arr[i]) &&
            (j === arr.length - 1 || arr[j + 1] !== arr[i])
          ) {
            [arr[i], arr[j]] = [arr[j], arr[i]];
            break;
          }
        }
      }
    }
    if (!hasAdjacent) break;
  }
  return arr;
}

function sheetFilterWhere(activeSheet: string) {
  if (!activeSheet || activeSheet === "all") return {};
  return {
    sheets: {
      some: {
        sheet: { slug: activeSheet },
      },
    },
  };
}

export async function getOrCreateSettings(userId: string) {
  return prisma.userSettings.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      weeklyTarget: 18,
      activeSheet: "all",
      hideDifficulty: true,
      rolloverMode: "rollover",
      difficultyMix: "balanced",
      autoSyncOnLoad: true,
    },
  });
}

async function getProgressMapForUser(userId: string) {
  const rows = await prisma.userProblemProgress.findMany({
    where: { userId },
  });
  return new Map(rows.map((r) => [r.problemId, r]));
}

async function getPatternIdsWithDifficulty(
  userId: string,
  difficulty: RequestedDifficulty,
  activeSheet: string,
  excludeProblemIds: number[] = []
): Promise<Set<number>> {
  const [problems, progressRows] = await Promise.all([
    prisma.problem.findMany({
      where: {
        difficulty,
        ...sheetFilterWhere(activeSheet),
        ...(excludeProblemIds.length > 0 ? { id: { notIn: excludeProblemIds } } : {}),
      },
      select: { id: true, patternId: true },
    }),
    prisma.userProblemProgress.findMany({
      where: { userId, status: { in: ["solved", "prior_solved"] } },
      select: { problemId: true },
    }),
  ]);

  const doneSet = new Set(progressRows.map((r) => r.problemId));
  const result = new Set<number>();
  for (const p of problems) {
    if (!doneSet.has(p.id)) {
      result.add(p.patternId);
    }
  }
  return result;
}

/**
 * Builds the hidden, pattern-balanced shuffled deck for the user's current Monday–Sunday week.
 */
export async function getOrCreateCurrentCycle(userId: string) {
  await ensureCatalogSeeded();
  const settings = await getOrCreateSettings(userId);
  const week = getWeekRange();

  const existing = await prisma.weeklyCycle.findUnique({
    where: {
      userId_weekStart: {
        userId,
        weekStart: week.weekStart,
      },
    },
    include: {
      slots: { orderBy: { slotIndex: "asc" } },
    },
  });

  if (existing) {
    return { cycle: existing, settings, week };
  }

  const [patterns, doneRows] = await Promise.all([
    prisma.pattern.findMany({
      include: {
        problems: {
          where: sheetFilterWhere(settings.activeSheet),
          select: { id: true },
        },
      },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.userProblemProgress.findMany({
      where: { userId, status: { in: ["solved", "prior_solved"] } },
      select: { problemId: true },
    }),
  ]);

  const doneSet = new Set(doneRows.map((r) => r.problemId));

  const eligiblePatterns = patterns
    .map((p) => ({
      id: p.id,
      unsolvedCount: p.problems.filter((pr) => !doneSet.has(pr.id)).length,
    }))
    .filter((p) => p.unsolvedCount > 0);

  const prevCycle = await prisma.weeklyCycle.findFirst({
    where: { userId, weekStart: { lt: week.weekStart } },
    orderBy: { weekStart: "desc" },
    include: { slots: true },
  });

  const coveredLastWeek = new Set<number>();
  const missedLastWeek = new Set<number>();
  if (prevCycle) {
    for (const s of prevCycle.slots) {
      if (s.status === "completed") coveredLastWeek.add(s.patternId);
      else if (!s.isFocused) missedLastWeek.add(s.patternId);
    }
  }

  const prioritized = cryptoShuffle(eligiblePatterns).sort((a, b) => {
    if (settings.rolloverMode === "rollover") {
      const aMissed = missedLastWeek.has(a.id) ? 1 : 0;
      const bMissed = missedLastWeek.has(b.id) ? 1 : 0;
      if (aMissed !== bMissed) return bMissed - aMissed;
    }
    const aUncovered = !coveredLastWeek.has(a.id) ? 1 : 0;
    const bUncovered = !coveredLastWeek.has(b.id) ? 1 : 0;
    if (aUncovered !== bUncovered) return bUncovered - aUncovered;
    return 0;
  });

  const targetCount = Math.max(1, settings.weeklyTarget);
  const chosenPatternIds: number[] = [];

  if (prioritized.length > 0) {
    const remainingBudget = new Map<number, number>(
      prioritized.map((p) => [p.id, p.unsolvedCount])
    );

    let roundAdded = true;
    while (chosenPatternIds.length < targetCount && roundAdded) {
      roundAdded = false;
      for (const p of prioritized) {
        if (chosenPatternIds.length >= targetCount) break;
        const left = remainingBudget.get(p.id) ?? 0;
        if (left > 0) {
          chosenPatternIds.push(p.id);
          remainingBudget.set(p.id, left - 1);
          roundAdded = true;
        }
      }
    }
  }

  const shuffledIds = declusterAdjacent(cryptoShuffle(chosenPatternIds));
  const seedHash = crypto.randomBytes(6).toString("hex");

  const created = await prisma.weeklyCycle.create({
    data: {
      userId,
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      targetCount: shuffledIds.length,
      seedHash,
      slots: {
        create: shuffledIds.map((patternId, idx) => ({
          slotIndex: idx,
          patternId,
          status: "pending",
          isBonus: false,
          isFocused: false,
        })),
      },
    },
    include: {
      slots: { orderBy: { slotIndex: "asc" } },
    },
  });

  return { cycle: created, settings, week };
}

async function pickProblemForPattern(
  userId: string,
  patternId: number,
  difficultyMix: string,
  activeSheet: string,
  excludeProblemIds: number[] = [],
  preferredDifficulty?: RequestedDifficulty
) {
  const [problems, progressMap] = await Promise.all([
    prisma.problem.findMany({
      where: {
        patternId,
        ...sheetFilterWhere(activeSheet),
        ...(excludeProblemIds.length > 0 ? { id: { notIn: excludeProblemIds } } : {}),
      },
    }),
    getProgressMapForUser(userId),
  ]);

  const candidates = problems.filter((p) => {
    const st = progressMap.get(p.id)?.status ?? "unsolved";
    return st === "unsolved";
  });

  if (candidates.length === 0) return null;

  const skipsOf = (id: number) => progressMap.get(id)?.timesSkipped ?? 0;
  const minSkips = Math.min(...candidates.map((c) => skipsOf(c.id)));
  const freshCandidates = candidates.filter((c) => skipsOf(c.id) === minSkips);
  const pool = freshCandidates.length > 0 ? freshCandidates : candidates;

  const byDiff = (d: string) => pool.filter((p) => p.difficulty === d);
  const easies = byDiff("Easy");
  const mediums = byDiff("Medium");
  const hards = byDiff("Hard");

  const effectiveStrict = preferredDifficulty ?? strictDifficultyFromMix(difficultyMix);
  let selectedPool = pool;

  if (effectiveStrict) {
    const exactAll = candidates.filter((p) => p.difficulty === effectiveStrict);
    const exactFresh = pool.filter((p) => p.difficulty === effectiveStrict);
    if (exactFresh.length > 0) selectedPool = exactFresh;
    else if (exactAll.length > 0) selectedPool = exactAll;
  } else if (difficultyMix === "no_hard") {
    const nonHard = [...easies, ...mediums];
    if (nonHard.length > 0) selectedPool = nonHard;
  } else if (difficultyMix === "easy_focus") {
    const roll = crypto.randomInt(0, 100);
    if (roll < 65 && easies.length > 0) selectedPool = easies;
    else if (roll < 95 && mediums.length > 0) selectedPool = mediums;
    else if (hards.length > 0) selectedPool = hards;
  } else if (difficultyMix === "medium_focus") {
    const roll = crypto.randomInt(0, 100);
    if (roll < 70 && mediums.length > 0) selectedPool = mediums;
    else if (roll < 88 && easies.length > 0) selectedPool = easies;
    else if (hards.length > 0) selectedPool = hards;
  } else {
    const roll = crypto.randomInt(0, 100);
    if (roll < 35 && easies.length > 0) selectedPool = easies;
    else if (roll < 82 && mediums.length > 0) selectedPool = mediums;
    else if (hards.length > 0) selectedPool = hards;
  }

  return selectedPool[crypto.randomInt(0, selectedPool.length)];
}

async function pickBalancedFallbackPatternId(
  userId: string,
  existingSlots: Array<{ patternId: number; isFocused: boolean }>,
  activeSheet: string,
  preferredDifficulty?: RequestedDifficulty
) {
  const counts = new Map<number, number>();
  for (const s of existingSlots) {
    if (s.isFocused) continue;
    counts.set(s.patternId, (counts.get(s.patternId) ?? 0) + 1);
  }

  const [patterns, doneRows] = await Promise.all([
    prisma.pattern.findMany({
      include: {
        problems: {
          where: sheetFilterWhere(activeSheet),
          select: { id: true, difficulty: true },
        },
      },
    }),
    prisma.userProblemProgress.findMany({
      where: { userId, status: { in: ["solved", "prior_solved"] } },
      select: { problemId: true },
    }),
  ]);
  const doneSet = new Set(doneRows.map((r) => r.problemId));

  let eligible = patterns
    .map((p) => ({
      id: p.id,
      unsolved: p.problems.filter((pr) => !doneSet.has(pr.id)),
    }))
    .filter((p) => p.unsolved.length > 0);

  if (eligible.length === 0) return null;

  if (preferredDifficulty) {
    const withDiff = eligible.filter((p) =>
      p.unsolved.some((pr) => pr.difficulty === preferredDifficulty)
    );
    if (withDiff.length > 0) eligible = withDiff;
  }

  const minCount = Math.min(...eligible.map((p) => counts.get(p.id) ?? 0));
  const tied = eligible.filter((p) => (counts.get(p.id) ?? 0) === minCount);

  return tied[crypto.randomInt(0, tied.length)].id;
}

/**
 * Draws the next problem card:
 * - If `patternSlug` is provided -> Focus Pattern mode (draws directly from that pattern without spoiling the blind deck).
 * - Otherwise -> Blind Weekly Deck mode (pattern hidden, balanced across the week).
 */
export async function drawNextProblem(
  userId: string,
  forceBonus = false,
  preferredDifficulty?: RequestedDifficulty,
  patternSlug?: string
) {
  const { cycle, settings } = await getOrCreateCurrentCycle(userId);
  const desiredDiff = preferredDifficulty ?? strictDifficultyFromMix(settings.difficultyMix);
  const activeSheet = settings.activeSheet || "all";

  // Check existing active card
  const activeSlot = cycle.slots.find((s) => s.status === "active");
  if (activeSlot && activeSlot.problemId) {
    const progress = await prisma.userProblemProgress.findUnique({
      where: { userId_problemId: { userId, problemId: activeSlot.problemId } },
    });
    if (!progress || progress.status === "unsolved") {
      return getMaskedDeckState(userId);
    }
    await prisma.weeklyDeckSlot.update({
      where: { id: activeSlot.id },
      data: { status: "completed", completedAt: progress.solvedAt ?? new Date() },
    });
    activeSlot.status = "completed";
  }

  let notice: string | null = null;

  // === FOCUS PATTERN MODE ===
  if (patternSlug) {
    const pattern = await prisma.pattern.findUnique({ where: { slug: patternSlug } });
    if (!pattern) {
      throw new Error("Pattern not found.");
    }

    let chosenProblem = await pickProblemForPattern(
      userId,
      pattern.id,
      settings.difficultyMix,
      activeSheet,
      [],
      preferredDifficulty
    );
    let usedSheet = activeSheet;

    // If the active sheet ran dry for this pattern, check across all sheets automatically!
    if (!chosenProblem && activeSheet !== "all") {
      chosenProblem = await pickProblemForPattern(
        userId,
        pattern.id,
        settings.difficultyMix,
        "all",
        [],
        preferredDifficulty
      );
      if (chosenProblem) {
        usedSheet = "all";
        notice = `No unsolved ${pattern.name} problems left in your active sheet — pulled one from the full catalog.`;
      }
    }

    if (!chosenProblem) {
      const state = await getMaskedDeckState(userId);
      return {
        ...state,
        notice: `All ${pattern.name} problems are already solved! Pick another pattern or re-queue one from History.`,
      };
    }

    if (desiredDiff && chosenProblem.difficulty !== desiredDiff) {
      notice = `No unsolved ${desiredDiff} ${pattern.name} problems left${
        usedSheet === "all" ? "" : " in this sheet"
      } — drew ${chosenProblem.difficulty} instead.`;
    }

    const nextIndex = cycle.slots.length > 0 ? Math.max(...cycle.slots.map((s) => s.slotIndex)) + 1 : 0;
    const now = new Date();

    await prisma.$transaction([
      prisma.weeklyDeckSlot.create({
        data: {
          cycleId: cycle.id,
          slotIndex: nextIndex,
          patternId: pattern.id,
          problemId: chosenProblem.id,
          status: "active",
          isBonus: false,
          isFocused: true,
          assignedAt: now,
        },
      }),
      prisma.userProblemProgress.upsert({
        where: { userId_problemId: { userId, problemId: chosenProblem.id } },
        update: { lastShownAt: now },
        create: {
          userId,
          problemId: chosenProblem.id,
          status: "unsolved",
          lastShownAt: now,
        },
      }),
    ]);

    const state = await getMaskedDeckState(userId);
    return { ...state, notice };
  }

  // === BLIND WEEKLY DECK MODE ===
  const pendingSlots = !forceBonus
    ? cycle.slots.filter((s) => s.status === "pending" && !s.isFocused)
    : [];

  if (pendingSlots.length > 0) {
    const firstSlot = pendingSlots[0];
    let finalPatternId = firstSlot.patternId;
    let swapTarget: (typeof pendingSlots)[number] | undefined;

    if (desiredDiff) {
      const eligiblePatterns = await getPatternIdsWithDifficulty(
        userId,
        desiredDiff,
        activeSheet
      );
      if (!eligiblePatterns.has(firstSlot.patternId)) {
        const matchingPending = pendingSlots
          .slice(1)
          .filter((s) => eligiblePatterns.has(s.patternId));
        if (matchingPending.length > 0) {
          swapTarget = matchingPending[crypto.randomInt(0, matchingPending.length)];
          finalPatternId = swapTarget.patternId;
        } else {
          notice = `No unsolved ${desiredDiff} problems left in this week's remaining slots — drew the closest match instead.`;
        }
      }
    }

    let chosenProblem = await pickProblemForPattern(
      userId,
      finalPatternId,
      settings.difficultyMix,
      activeSheet,
      [],
      preferredDifficulty
    );

    if (!chosenProblem) {
      const fallbackId = await pickBalancedFallbackPatternId(
        userId,
        cycle.slots,
        activeSheet,
        desiredDiff
      );
      if (!fallbackId) {
        const state = await getMaskedDeckState(userId);
        return {
          ...state,
          notice:
            activeSheet !== "all"
              ? "You finished every problem in your active sheet! Switch sheets to keep going."
              : null,
        };
      }
      finalPatternId = fallbackId;
      swapTarget = undefined;
      chosenProblem = await pickProblemForPattern(
        userId,
        finalPatternId,
        settings.difficultyMix,
        activeSheet,
        [],
        preferredDifficulty
      );
    }

    if (!chosenProblem) return getMaskedDeckState(userId);

    const now = new Date();
    const tx = [];
    if (swapTarget) {
      tx.push(
        prisma.weeklyDeckSlot.update({
          where: { id: swapTarget.id },
          data: {
            patternId: firstSlot.patternId,
            problemId: null,
            status: "pending",
          },
        })
      );
    }
    tx.push(
      prisma.weeklyDeckSlot.update({
        where: { id: firstSlot.id },
        data: {
          patternId: finalPatternId,
          problemId: chosenProblem.id,
          status: "active",
          assignedAt: now,
        },
      }),
      prisma.userProblemProgress.upsert({
        where: { userId_problemId: { userId, problemId: chosenProblem.id } },
        update: { lastShownAt: now },
        create: {
          userId,
          problemId: chosenProblem.id,
          status: "unsolved",
          lastShownAt: now,
        },
      })
    );
    await prisma.$transaction(tx);

    const state = await getMaskedDeckState(userId);
    return { ...state, notice };
  }

  // Bonus card draw
  const fallbackPatternId = await pickBalancedFallbackPatternId(
    userId,
    cycle.slots,
    activeSheet,
    desiredDiff
  );
  if (!fallbackPatternId) return getMaskedDeckState(userId);

  const chosenProblem = await pickProblemForPattern(
    userId,
    fallbackPatternId,
    settings.difficultyMix,
    activeSheet,
    [],
    preferredDifficulty
  );
  if (!chosenProblem) return getMaskedDeckState(userId);

  if (desiredDiff && chosenProblem.difficulty !== desiredDiff) {
    notice = `No unsolved ${desiredDiff} problems left in this sheet — drew ${chosenProblem.difficulty} instead.`;
  }

  const nextIndex = cycle.slots.length > 0 ? Math.max(...cycle.slots.map((s) => s.slotIndex)) + 1 : 0;
  const now = new Date();

  await prisma.$transaction([
    prisma.weeklyDeckSlot.create({
      data: {
        cycleId: cycle.id,
        slotIndex: nextIndex,
        patternId: fallbackPatternId,
        problemId: chosenProblem.id,
        status: "active",
        isBonus: true,
        isFocused: false,
        assignedAt: now,
      },
    }),
    prisma.userProblemProgress.upsert({
      where: { userId_problemId: { userId, problemId: chosenProblem.id } },
      update: { lastShownAt: now },
      create: {
        userId,
        problemId: chosenProblem.id,
        status: "unsolved",
        lastShownAt: now,
      },
    }),
  ]);

  const state = await getMaskedDeckState(userId);
  return { ...state, notice };
}

export async function skipActiveProblem(
  userId: string,
  preferredDifficulty?: RequestedDifficulty
) {
  const { cycle, settings } = await getOrCreateCurrentCycle(userId);
  const desiredDiff = preferredDifficulty ?? strictDifficultyFromMix(settings.difficultyMix);
  const activeSheet = settings.activeSheet || "all";
  const activeSlot = cycle.slots.find((s) => s.status === "active");

  if (!activeSlot) {
    return drawNextProblem(userId, false, preferredDifficulty);
  }

  const skippedProblemId = activeSlot.problemId;
  if (skippedProblemId) {
    await prisma.userProblemProgress.upsert({
      where: { userId_problemId: { userId, problemId: skippedProblemId } },
      update: { timesSkipped: { increment: 1 } },
      create: {
        userId,
        problemId: skippedProblemId,
        status: "unsolved",
        timesSkipped: 1,
      },
    });
  }

  let notice: string | null = null;

  // For focused pattern cards: swap within the SAME chosen pattern!
  if (activeSlot.isFocused) {
    const alternative = await pickProblemForPattern(
      userId,
      activeSlot.patternId,
      settings.difficultyMix,
      activeSheet,
      skippedProblemId ? [skippedProblemId] : [],
      preferredDifficulty
    );
    if (alternative) {
      const now = new Date();
      await prisma.$transaction([
        prisma.weeklyDeckSlot.update({
          where: { id: activeSlot.id },
          data: { problemId: alternative.id, assignedAt: now },
        }),
        prisma.userProblemProgress.upsert({
          where: { userId_problemId: { userId, problemId: alternative.id } },
          update: { lastShownAt: now },
          create: {
            userId,
            problemId: alternative.id,
            status: "unsolved",
            lastShownAt: now,
          },
        }),
      ]);
      if (desiredDiff && alternative.difficulty !== desiredDiff) {
        notice = `No other unsolved ${desiredDiff} problems left in this pattern — swapped for ${alternative.difficulty}.`;
      }
    } else {
      notice = "No other unsolved problems left in this pattern and sheet.";
    }
    const state = await getMaskedDeckState(userId);
    return { ...state, notice };
  }

  // For blind weekly cards: push pattern later & swap
  const pendingOthers = cycle.slots.filter(
    (s) => s.status === "pending" && !s.isFocused && s.id !== activeSlot.id
  );

  if (pendingOthers.length > 0) {
    const diffPatternSlots = pendingOthers.filter((s) => s.patternId !== activeSlot.patternId);
    let swapPool = diffPatternSlots.length > 0 ? diffPatternSlots : pendingOthers;

    if (desiredDiff) {
      const eligiblePatterns = await getPatternIdsWithDifficulty(
        userId,
        desiredDiff,
        activeSheet,
        skippedProblemId ? [skippedProblemId] : []
      );
      const matchingDiffPool = swapPool.filter((s) => eligiblePatterns.has(s.patternId));
      if (matchingDiffPool.length > 0) {
        swapPool = matchingDiffPool;
      } else {
        notice = `No unsolved ${desiredDiff} problems left in remaining slots — swapped with the closest match.`;
      }
    }

    const swapWith = swapPool[crypto.randomInt(0, swapPool.length)];
    const newProblem = await pickProblemForPattern(
      userId,
      swapWith.patternId,
      settings.difficultyMix,
      activeSheet,
      skippedProblemId ? [skippedProblemId] : [],
      preferredDifficulty
    );

    if (newProblem) {
      const now = new Date();
      await prisma.$transaction([
        prisma.weeklyDeckSlot.update({
          where: { id: swapWith.id },
          data: {
            patternId: activeSlot.patternId,
            problemId: null,
            status: "pending",
          },
        }),
        prisma.weeklyDeckSlot.update({
          where: { id: activeSlot.id },
          data: {
            patternId: swapWith.patternId,
            problemId: newProblem.id,
            status: "active",
            assignedAt: now,
          },
        }),
        prisma.userProblemProgress.upsert({
          where: { userId_problemId: { userId, problemId: newProblem.id } },
          update: { lastShownAt: now },
          create: {
            userId,
            problemId: newProblem.id,
            status: "unsolved",
            lastShownAt: now,
          },
        }),
      ]);
      const state = await getMaskedDeckState(userId);
      return { ...state, notice };
    }
  }

  const alternativeProblem = await pickProblemForPattern(
    userId,
    activeSlot.patternId,
    settings.difficultyMix,
    activeSheet,
    skippedProblemId ? [skippedProblemId] : [],
    preferredDifficulty
  );

  if (alternativeProblem) {
    const now = new Date();
    await prisma.$transaction([
      prisma.weeklyDeckSlot.update({
        where: { id: activeSlot.id },
        data: { problemId: alternativeProblem.id, assignedAt: now },
      }),
      prisma.userProblemProgress.upsert({
        where: { userId_problemId: { userId, problemId: alternativeProblem.id } },
        update: { lastShownAt: now },
        create: {
          userId,
          problemId: alternativeProblem.id,
          status: "unsolved",
          lastShownAt: now,
        },
      }),
    ]);
  }

  const state = await getMaskedDeckState(userId);
  return { ...state, notice };
}

/**
 * Releases an active focused pattern card back so the user can return to Blind Deck mode
 * without leaving any card stuck open.
 */
export async function dismissFocusedActiveCard(userId: string) {
  const { cycle } = await getOrCreateCurrentCycle(userId);
  const activeSlot = cycle.slots.find((s) => s.status === "active" && s.isFocused);
  if (activeSlot) {
    await prisma.weeklyDeckSlot.delete({ where: { id: activeSlot.id } });
  }
  return getMaskedDeckState(userId);
}

export async function completeProblem(
  userId: string,
  problemId: number,
  options: {
    asPrior?: boolean;
    notes?: string;
    timeSpentSec?: number;
  } = {}
) {
  const { asPrior = false, notes, timeSpentSec } = options;
  const problem = await prisma.problem.findUnique({
    where: { id: problemId },
    include: { pattern: true },
  });

  if (!problem) {
    throw new Error("Problem not found.");
  }

  const now = new Date();
  const status = asPrior ? "prior_solved" : "solved";

  await prisma.userProblemProgress.upsert({
    where: { userId_problemId: { userId, problemId: problem.id } },
    update: {
      status,
      ...(asPrior ? {} : { solvedAt: now }),
      solvedVia: asPrior ? "prior_import" : "manual",
      ...(notes !== undefined ? { notes } : {}),
      ...(timeSpentSec !== undefined ? { timeSpentSec } : {}),
    },
    create: {
      userId,
      problemId: problem.id,
      status,
      solvedAt: asPrior ? null : now,
      solvedVia: asPrior ? "prior_import" : "manual",
      ...(notes !== undefined ? { notes } : {}),
      ...(timeSpentSec !== undefined ? { timeSpentSec } : {}),
    },
  });

  const { cycle } = await getOrCreateCurrentCycle(userId);
  const activeSlot = cycle.slots.find(
    (s) => s.status === "active" && s.problemId === problem.id
  );

  if (activeSlot) {
    if (asPrior) {
      if (activeSlot.isFocused) {
        const focusedPattern = await prisma.pattern.findUnique({
          where: { id: activeSlot.patternId },
        });
        await prisma.weeklyDeckSlot.delete({ where: { id: activeSlot.id } });
        await drawNextProblem(userId, false, undefined, focusedPattern?.slug);
      } else {
        await prisma.weeklyDeckSlot.update({
          where: { id: activeSlot.id },
          data: { status: "pending", problemId: null, assignedAt: null },
        });
        await drawNextProblem(userId, activeSlot.isBonus);
      }
    } else {
      await prisma.weeklyDeckSlot.update({
        where: { id: activeSlot.id },
        data: { status: "completed", completedAt: now },
      });
      // If solved via Focus Pattern, silently credit a matching pending blind slot too if one exists
      if (activeSlot.isFocused) {
        const matchingPending = cycle.slots.find(
          (s) => s.status === "pending" && !s.isFocused && s.patternId === problem.patternId
        );
        if (matchingPending) {
          await prisma.weeklyDeckSlot.update({
            where: { id: matchingPending.id },
            data: {
              status: "completed",
              problemId: problem.id,
              assignedAt: matchingPending.assignedAt ?? now,
              completedAt: now,
            },
          });
        }
      }
    }
  } else if (!asPrior) {
    const matchingPending = cycle.slots.find(
      (s) => s.status === "pending" && !s.isFocused && s.patternId === problem.patternId
    );
    if (matchingPending) {
      await prisma.weeklyDeckSlot.update({
        where: { id: matchingPending.id },
        data: {
          status: "completed",
          problemId: problem.id,
          assignedAt: matchingPending.assignedAt ?? now,
          completedAt: now,
        },
      });
    }
  }

  const deck = await getMaskedDeckState(userId);

  return {
    deck,
    revealed: {
      leetcodeId: problem.leetcodeId,
      title: problem.title,
      difficulty: problem.difficulty,
      patternName: problem.pattern.name,
      patternSlug: problem.pattern.slug,
      asPrior,
    },
  };
}

async function computeStreak(userId: string): Promise<{ currentStreak: number; solvedToday: number }> {
  const solved = await prisma.userProblemProgress.findMany({
    where: { userId, status: "solved", solvedAt: { not: null } },
    select: { solvedAt: true },
  });

  const daySet = new Set<string>();
  const todayKey = toDateKey(new Date());
  let solvedToday = 0;

  for (const row of solved) {
    if (!row.solvedAt) continue;
    const key = toDateKey(row.solvedAt);
    daySet.add(key);
    if (key === todayKey) solvedToday++;
  }

  let streak = 0;
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  if (!daySet.has(toDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (daySet.has(toDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { currentStreak: streak, solvedToday };
}

export async function getMaskedDeckState(userId: string) {
  const { cycle, settings, week } = await getOrCreateCurrentCycle(userId);
  const activeSheet = settings.activeSheet || "all";

  const [allProblems, allSheets, allPatterns, progressMap, streakData, weeklySolvedCount] =
    await Promise.all([
      prisma.problem.findMany({
        select: {
          id: true,
          difficulty: true,
          patternId: true,
          sheets: { select: { sheet: { select: { slug: true } } } },
        },
      }),
      prisma.sheet.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.pattern.findMany({ orderBy: { sortOrder: "asc" } }),
      getProgressMapForUser(userId),
      computeStreak(userId),
      prisma.userProblemProgress.count({
        where: {
          userId,
          status: "solved",
          solvedAt: { gte: week.startDate, lte: week.endDate },
        },
      }),
    ]);

  // Build per-sheet stats
  const sheets = allSheets.map((s) => {
    const inSheet = allProblems.filter((p) =>
      p.sheets.some((ps) => ps.sheet.slug === s.slug)
    );
    let solved = 0;
    let priorSolved = 0;
    for (const p of inSheet) {
      const st = progressMap.get(p.id)?.status ?? "unsolved";
      if (st === "solved") solved++;
      else if (st === "prior_solved") priorSolved++;
    }
    return {
      slug: s.slug,
      name: s.name,
      description: s.description,
      total: inSheet.length,
      solved,
      priorSolved,
      unsolved: Math.max(0, inSheet.length - solved - priorSolved),
    };
  });

  const activePool =
    activeSheet === "all"
      ? allProblems
      : allProblems.filter((p) =>
          p.sheets.some((ps) => ps.sheet.slug === activeSheet)
        );

  let totalSolvedCount = 0;
  let priorSolvedCount = 0;
  const unsolvedByDifficulty = { Easy: 0, Medium: 0, Hard: 0 };

  for (const prob of activePool) {
    const st = progressMap.get(prob.id)?.status ?? "unsolved";
    if (st === "solved") totalSolvedCount++;
    else if (st === "prior_solved") priorSolvedCount++;
    else {
      if (prob.difficulty === "Easy") unsolvedByDifficulty.Easy++;
      else if (prob.difficulty === "Medium") unsolvedByDifficulty.Medium++;
      else if (prob.difficulty === "Hard") unsolvedByDifficulty.Hard++;
    }
  }

  let catalogDoneCount = 0;
  for (const prob of allProblems) {
    const st = progressMap.get(prob.id)?.status ?? "unsolved";
    if (st === "solved" || st === "prior_solved") catalogDoneCount++;
  }

  const patterns = allPatterns.map((pat) => {
    const inPat = activePool.filter((p) => p.patternId === pat.id);
    const solvedInSheet = inPat.filter((p) => {
      const st = progressMap.get(p.id)?.status ?? "unsolved";
      return st === "solved" || st === "prior_solved";
    }).length;
    return {
      slug: pat.slug,
      name: pat.name,
      description: pat.description,
      totalInSheet: inPat.length,
      solvedInSheet,
      unsolvedInSheet: Math.max(0, inPat.length - solvedInSheet),
    };
  });

  const totalPoolCount = activePool.length;
  const unsolvedCount =
    unsolvedByDifficulty.Easy + unsolvedByDifficulty.Medium + unsolvedByDifficulty.Hard;

  const activeSlot = cycle.slots.find((s) => s.status === "active");
  let activeCard: {
    slotId: number;
    slotIndex: number;
    isBonus: boolean;
    isFocused: boolean;
    focusedPatternName: string | null;
    focusedPatternSlug: string | null;
    assignedAt: string | null;
    problem: {
      id: number;
      leetcodeId: number;
      title: string;
      titleSlug: string;
      url: string;
      difficulty: string | null;
      difficultyHidden: boolean;
    };
  } | null = null;

  if (activeSlot && activeSlot.problemId) {
    const prob = await prisma.problem.findUnique({
      where: { id: activeSlot.problemId },
      select: {
        id: true,
        leetcodeId: true,
        title: true,
        titleSlug: true,
        url: true,
        difficulty: true,
        pattern: { select: { name: true, slug: true } },
      },
    });
    const st = prob ? progressMap.get(prob.id)?.status ?? "unsolved" : "solved";

    if (prob && st === "unsolved") {
      // STRICT ANTI-LEAK: Only expose pattern name/slug if the user deliberately chose Focus Pattern mode!
      activeCard = {
        slotId: activeSlot.id,
        slotIndex: activeSlot.slotIndex,
        isBonus: activeSlot.isBonus,
        isFocused: activeSlot.isFocused,
        focusedPatternName: activeSlot.isFocused ? prob.pattern.name : null,
        focusedPatternSlug: activeSlot.isFocused ? prob.pattern.slug : null,
        assignedAt: activeSlot.assignedAt?.toISOString() ?? null,
        problem: {
          id: prob.id,
          leetcodeId: prob.leetcodeId,
          title: prob.title,
          titleSlug: prob.titleSlug,
          url: prob.url,
          difficulty: settings.hideDifficulty ? null : prob.difficulty,
          difficultyHidden: settings.hideDifficulty,
        },
      };
    }
  }

  const regularSlots = cycle.slots.filter((s) => !s.isBonus && !s.isFocused);
  const bonusSlots = cycle.slots.filter((s) => s.isBonus);
  const focusedSlots = cycle.slots.filter((s) => s.isFocused);
  const completedRegular = regularSlots.filter((s) => s.status === "completed").length;
  const completedBonus = bonusSlots.filter((s) => s.status === "completed").length;
  const completedFocused = focusedSlots.filter((s) => s.status === "completed").length;

  const completedProblemIds = cycle.slots
    .filter((s) => s.status === "completed" && s.problemId !== null)
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0))
    .slice(0, 6)
    .map((s) => s.problemId as number);

  const uniqueRecentIds = Array.from(new Set(completedProblemIds));
  const recentSolvedRows =
    uniqueRecentIds.length > 0
      ? await prisma.problem.findMany({
          where: { id: { in: uniqueRecentIds } },
          include: { pattern: true },
        })
      : [];

  const recentMap = new Map(recentSolvedRows.map((p) => [p.id, p]));
  const recentReveals = uniqueRecentIds
    .map((id) => recentMap.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => {
      const prog = progressMap.get(p.id);
      return {
        id: p.id,
        leetcodeId: p.leetcodeId,
        title: p.title,
        url: p.url,
        difficulty: p.difficulty,
        patternName: p.pattern.name,
        patternSlug: p.pattern.slug,
        solvedAt: prog?.solvedAt?.toISOString() ?? null,
        solvedVia: prog?.solvedVia ?? null,
        timeSpentSec: prog?.timeSpentSec ?? null,
      };
    });

  // Never include focused slots in the shuffled blind deck strip
  const maskedSlots = cycle.slots
    .filter((s) => !s.isFocused)
    .map((s) => ({
      slotIndex: s.slotIndex,
      status: s.status,
      isBonus: s.isBonus,
      isFocused: false,
      completedAt: s.completedAt?.toISOString() ?? null,
    }));

  return {
    week: {
      cycleId: cycle.id,
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      label: week.label,
      daysRemaining: week.daysRemaining,
      targetCount: regularSlots.length,
      completedCount: completedRegular,
      bonusCompletedCount: completedBonus,
      focusedCompletedCount: completedFocused,
      remainingCount: Math.max(0, regularSlots.length - completedRegular),
      isTargetMet: completedRegular >= regularSlots.length && regularSlots.length > 0,
      isRevealed: Boolean(cycle.revealedAt),
    },
    slots: maskedSlots,
    activeCard,
    recentReveals,
    sheets,
    patterns,
    stats: {
      activeSheet,
      totalPoolCount,
      totalSolvedCount,
      priorSolvedCount,
      unsolvedCount,
      catalogTotalCount: allProblems.length,
      catalogDoneCount,
      weeklySolvedCount,
      solvedToday: streakData.solvedToday,
      currentStreak: streakData.currentStreak,
      leetcodeUsername: settings.leetcodeUsername,
      lastSyncedAt: settings.lastSyncedAt?.toISOString() ?? null,
      lcTotalSolved: settings.lcTotalSolved,
      lcEasySolved: settings.lcEasySolved,
      lcMediumSolved: settings.lcMediumSolved,
      lcHardSolved: settings.lcHardSolved,
      hideDifficulty: settings.hideDifficulty,
      difficultyMix: settings.difficultyMix,
      unsolvedByDifficulty,
      autoSyncOnLoad: settings.autoSyncOnLoad,
    },
    allSolved: unsolvedCount === 0,
    notice: null as string | null,
  };
}
