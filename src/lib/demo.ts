import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCachedCatalog, type CachedCatalog } from "./catalog";
import { formatWeekLabel, getWeekRange } from "./dates";
import type { DeckState, RequestedDifficulty } from "./types";

export const DEMO_STATE_COOKIE = "blinddeck_demo_state";

// Compact cookie payload (< 1KB) — zero database writes for demo visitors!
export interface DemoState {
  sheet: string; // "all" | "neetcode-150" | "striver-sde" | "blind-75" | "grind-75"
  hideDiff: boolean;
  target: number;
  mix: string;
  solvedIds: number[]; // leetcodeIds
  priorIds: number[]; // leetcodeIds
  activeId: number | null; // leetcodeId
  activeFocused: boolean;
  slotOrder: number[]; // patternIds for weekly blind deck
  doneSlots: number[]; // patternIds completed this week
  notes: Record<string, string>; // leetcodeId -> short note (capped)
}

const DEFAULT_SOLVED_LC_IDS = [1, 20, 121, 200]; // Two Sum, Valid Parentheses, Best Time Stock, Number of Islands
const DEFAULT_PRIOR_LC_IDS = [217, 242]; // Contains Duplicate, Valid Anagram

function cryptoShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createInitialDemoState(catalog: CachedCatalog): DemoState {
  const patternIds = catalog.patterns.map((p) => p.id);
  const donePatternIds = DEFAULT_SOLVED_LC_IDS.map(
    (lcId) => catalog.problems.find((p) => p.leetcodeId === lcId)?.patternId
  ).filter((id): id is number => typeof id === "number");

  const remaining = cryptoShuffle(
    patternIds.filter((id) => !donePatternIds.includes(id))
  );
  const slotOrder = [...donePatternIds, ...remaining];

  // Deal one realistic blind active card right away so the landing demo feels instant & exciting!
  const firstPendingPatternId = remaining[0];
  const candidate =
    catalog.problems.find(
      (p) =>
        p.patternId === firstPendingPatternId &&
        !DEFAULT_SOLVED_LC_IDS.includes(p.leetcodeId) &&
        !DEFAULT_PRIOR_LC_IDS.includes(p.leetcodeId) &&
        p.difficulty === "Medium"
    ) ??
    catalog.problems.find(
      (p) =>
        p.patternId === firstPendingPatternId &&
        !DEFAULT_SOLVED_LC_IDS.includes(p.leetcodeId) &&
        !DEFAULT_PRIOR_LC_IDS.includes(p.leetcodeId)
    );

  return {
    sheet: "all",
    hideDiff: true,
    target: slotOrder.length,
    mix: "balanced",
    solvedIds: [...DEFAULT_SOLVED_LC_IDS],
    priorIds: [...DEFAULT_PRIOR_LC_IDS],
    activeId: candidate?.leetcodeId ?? null,
    activeFocused: false,
    slotOrder,
    doneSlots: [...donePatternIds],
    notes: {
      "1": "Used a hash map to look up target - num in O(1).",
    },
  };
}

export async function readDemoState(catalog: CachedCatalog): Promise<DemoState> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DEMO_STATE_COOKIE)?.value;
  if (!raw) return createInitialDemoState(catalog);

  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<DemoState>;
    if (!Array.isArray(parsed.solvedIds) || !Array.isArray(parsed.slotOrder)) {
      return createInitialDemoState(catalog);
    }
    return {
      sheet: typeof parsed.sheet === "string" ? parsed.sheet : "all",
      hideDiff: typeof parsed.hideDiff === "boolean" ? parsed.hideDiff : true,
      target: typeof parsed.target === "number" ? parsed.target : catalog.patterns.length,
      mix: typeof parsed.mix === "string" ? parsed.mix : "balanced",
      solvedIds: parsed.solvedIds.slice(0, 60),
      priorIds: Array.isArray(parsed.priorIds) ? parsed.priorIds.slice(0, 60) : [],
      activeId: typeof parsed.activeId === "number" ? parsed.activeId : null,
      activeFocused: Boolean(parsed.activeFocused),
      slotOrder: parsed.slotOrder.slice(0, 36),
      doneSlots: Array.isArray(parsed.doneSlots) ? parsed.doneSlots.slice(0, 36) : [],
      notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
    };
  } catch {
    return createInitialDemoState(catalog);
  }
}

export function attachDemoStateCookie(res: NextResponse, state: DemoState): void {
  // Trim notes to keep cookie comfortably small (< 3KB)
  const compactNotes: Record<string, string> = {};
  for (const [k, v] of Object.entries(state.notes).slice(0, 10)) {
    compactNotes[k] = String(v).slice(0, 120);
  }
  const safeState: DemoState = {
    ...state,
    solvedIds: state.solvedIds.slice(0, 60),
    priorIds: state.priorIds.slice(0, 60),
    notes: compactNotes,
  };
  const encoded = Buffer.from(JSON.stringify(safeState), "utf8").toString("base64url");
  res.cookies.set(DEMO_STATE_COOKIE, encoded, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

export function clearDemoStateCookie(res: NextResponse): void {
  res.cookies.set(DEMO_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function buildDemoDeckState(catalog: CachedCatalog, state: DemoState): DeckState {
  const week = getWeekRange();
  const solvedSet = new Set(state.solvedIds);
  const priorSet = new Set(state.priorIds);

  const sheets = catalog.sheets.map((s) => {
    const inSheet = catalog.problems.filter((p) => p.sheetSlugs.includes(s.slug));
    const solved = inSheet.filter((p) => solvedSet.has(p.leetcodeId)).length;
    const priorSolved = inSheet.filter((p) => priorSet.has(p.leetcodeId)).length;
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
    state.sheet === "all"
      ? catalog.problems
      : catalog.problems.filter((p) => p.sheetSlugs.includes(state.sheet));

  let totalSolvedCount = 0;
  let priorSolvedCount = 0;
  const unsolvedByDifficulty = { Easy: 0, Medium: 0, Hard: 0 };

  for (const p of activePool) {
    if (solvedSet.has(p.leetcodeId)) totalSolvedCount++;
    else if (priorSet.has(p.leetcodeId)) priorSolvedCount++;
    else if (p.difficulty === "Easy") unsolvedByDifficulty.Easy++;
    else if (p.difficulty === "Medium") unsolvedByDifficulty.Medium++;
    else if (p.difficulty === "Hard") unsolvedByDifficulty.Hard++;
  }

  const catalogDoneCount = catalog.problems.filter(
    (p) => solvedSet.has(p.leetcodeId) || priorSet.has(p.leetcodeId)
  ).length;

  const patterns = catalog.patterns.map((pat) => {
    const inPat = activePool.filter((p) => p.patternId === pat.id);
    const solvedInSheet = inPat.filter(
      (p) => solvedSet.has(p.leetcodeId) || priorSet.has(p.leetcodeId)
    ).length;
    return {
      slug: pat.slug,
      name: pat.name,
      description: pat.description,
      totalInSheet: inPat.length,
      solvedInSheet,
      unsolvedInSheet: Math.max(0, inPat.length - solvedInSheet),
    };
  });

  const activeProb = state.activeId
    ? catalog.problems.find((p) => p.leetcodeId === state.activeId)
    : undefined;

  const activeCard =
    activeProb && !solvedSet.has(activeProb.leetcodeId) && !priorSet.has(activeProb.leetcodeId)
      ? {
          slotId: activeProb.id,
          slotIndex: 0,
          isBonus: false,
          isFocused: state.activeFocused,
          focusedPatternName: state.activeFocused ? activeProb.patternName : null,
          focusedPatternSlug: state.activeFocused ? activeProb.patternSlug : null,
          assignedAt: new Date().toISOString(),
          problem: {
            id: activeProb.id,
            leetcodeId: activeProb.leetcodeId,
            title: activeProb.title,
            titleSlug: activeProb.titleSlug,
            url: activeProb.url,
            difficulty: state.hideDiff ? null : activeProb.difficulty,
            difficultyHidden: state.hideDiff,
          },
        }
      : null;

  const doneSet = new Set(state.doneSlots);
  const maskedSlots = state.slotOrder.map((patId, idx) => {
    const isDone = doneSet.has(patId);
    const isActive =
      !isDone && activeCard && !activeCard.isFocused && activeProb?.patternId === patId;
    return {
      slotIndex: idx,
      status: isDone ? "completed" : isActive ? "active" : "pending",
      isBonus: false,
      isFocused: false,
      completedAt: isDone ? new Date().toISOString() : null,
    };
  });

  const completedCount = maskedSlots.filter((s) => s.status === "completed").length;
  const recentReveals = [...state.solvedIds]
    .reverse()
    .slice(0, 5)
    .map((lcId) => catalog.problems.find((p) => p.leetcodeId === lcId))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      id: p.id,
      leetcodeId: p.leetcodeId,
      title: p.title,
      url: p.url,
      difficulty: p.difficulty,
      patternName: p.patternName,
      patternSlug: p.patternSlug,
      solvedAt: new Date().toISOString(),
      solvedVia: "manual",
      timeSpentSec: 900,
    }));

  const unsolvedCount =
    unsolvedByDifficulty.Easy + unsolvedByDifficulty.Medium + unsolvedByDifficulty.Hard;

  return {
    week: {
      cycleId: 0,
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      label: `${formatWeekLabel(week.weekStart, week.weekEnd)} (Demo)`,
      daysRemaining: week.daysRemaining,
      targetCount: maskedSlots.length,
      completedCount,
      bonusCompletedCount: 0,
      focusedCompletedCount: 0,
      remainingCount: Math.max(0, maskedSlots.length - completedCount),
      isTargetMet: completedCount >= maskedSlots.length && maskedSlots.length > 0,
      isRevealed: false,
    },
    slots: maskedSlots,
    activeCard,
    recentReveals,
    sheets,
    patterns,
    stats: {
      activeSheet: state.sheet,
      totalPoolCount: activePool.length,
      totalSolvedCount,
      priorSolvedCount,
      unsolvedCount,
      catalogTotalCount: catalog.problems.length,
      catalogDoneCount,
      weeklySolvedCount: state.solvedIds.length,
      solvedToday: Math.min(2, state.solvedIds.length),
      currentStreak: 3,
      leetcodeUsername: null,
      lastSyncedAt: null,
      lcTotalSolved: null,
      lcEasySolved: null,
      lcMediumSolved: null,
      lcHardSolved: null,
      hideDifficulty: state.hideDiff,
      difficultyMix: state.mix,
      unsolvedByDifficulty,
      autoSyncOnLoad: false,
    },
    allSolved: unsolvedCount === 0,
    notice: null,
  };
}

export function pickDemoProblem(
  catalog: CachedCatalog,
  state: DemoState,
  opts: { difficulty?: RequestedDifficulty; patternSlug?: string; excludeId?: number } = {}
) {
  const blocked = new Set([...state.solvedIds, ...state.priorIds]);
  if (opts.excludeId) blocked.add(opts.excludeId);

  let pool =
    state.sheet === "all"
      ? catalog.problems
      : catalog.problems.filter((p) => p.sheetSlugs.includes(state.sheet));
  pool = pool.filter((p) => !blocked.has(p.leetcodeId));

  let notice: string | null = null;
  if (opts.patternSlug) {
    const inPat = pool.filter((p) => p.patternSlug === opts.patternSlug);
    if (inPat.length > 0) pool = inPat;
    else {
      const anySheetPat = catalog.problems.filter(
        (p) => p.patternSlug === opts.patternSlug && !blocked.has(p.leetcodeId)
      );
      if (anySheetPat.length > 0) {
        pool = anySheetPat;
        notice = "Pulled from the full catalog for this demo pattern.";
      }
    }
  } else {
    const doneSet = new Set(state.doneSlots);
    const pendingPatternIds = state.slotOrder.filter((id) => !doneSet.has(id));
    if (pendingPatternIds.length > 0) {
      const inPending = pool.filter((p) => pendingPatternIds.includes(p.patternId));
      if (inPending.length > 0) pool = inPending;
    }
  }

  if (opts.difficulty) {
    const exact = pool.filter((p) => p.difficulty === opts.difficulty);
    if (exact.length > 0) pool = exact;
    else {
      notice = `No unsolved ${opts.difficulty} left in this demo selection — drew the closest match.`;
    }
  }

  if (pool.length === 0) return { problem: null, notice: "All problems in this demo pool are done!" };
  return {
    problem: pool[crypto.randomInt(0, pool.length)],
    notice,
  };
}

export async function getDemoDeckState() {
  const catalog = await getCachedCatalog();
  const state = await readDemoState(catalog);
  return buildDemoDeckState(catalog, state);
}
