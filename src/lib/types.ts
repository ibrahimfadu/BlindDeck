export interface MaskedSlot {
  slotIndex: number;
  status: "pending" | "active" | "completed" | "skipped" | string;
  isBonus: boolean;
  isFocused?: boolean;
  completedAt: string | null;
}

export interface ActiveCard {
  slotId: number;
  slotIndex: number;
  isBonus: boolean;
  isFocused?: boolean;
  focusedPatternName?: string | null;
  focusedPatternSlug?: string | null;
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
}

export interface RecentReveal {
  id: number;
  leetcodeId: number;
  title: string;
  url: string;
  difficulty: string;
  patternName: string;
  patternSlug: string;
  solvedAt: string | null;
  solvedVia: string | null;
  timeSpentSec: number | null;
}

export interface SheetSummary {
  slug: string;
  name: string;
  description: string;
  total: number;
  solved: number;
  priorSolved: number;
  unsolved: number;
}

export interface PatternSummary {
  slug: string;
  name: string;
  description: string;
  totalInSheet: number;
  unsolvedInSheet: number;
  solvedInSheet: number;
}

export type RequestedDifficulty = "Easy" | "Medium" | "Hard";

export interface DeckState {
  week: {
    cycleId: number;
    weekStart: string;
    weekEnd: string;
    label: string;
    daysRemaining: number;
    targetCount: number;
    completedCount: number;
    bonusCompletedCount: number;
    focusedCompletedCount: number;
    remainingCount: number;
    isTargetMet: boolean;
    isRevealed: boolean;
  };
  slots: MaskedSlot[];
  activeCard: ActiveCard | null;
  recentReveals: RecentReveal[];
  sheets: SheetSummary[];
  patterns: PatternSummary[];
  stats: {
    activeSheet: string;
    totalPoolCount: number;
    totalSolvedCount: number;
    priorSolvedCount: number;
    unsolvedCount: number;
    catalogTotalCount: number;
    catalogDoneCount: number;
    weeklySolvedCount: number;
    solvedToday: number;
    currentStreak: number;
    leetcodeUsername: string | null;
    lastSyncedAt: string | null;
    lcTotalSolved: number | null;
    lcEasySolved: number | null;
    lcMediumSolved: number | null;
    lcHardSolved: number | null;
    hideDifficulty: boolean;
    difficultyMix: string;
    unsolvedByDifficulty: {
      Easy: number;
      Medium: number;
      Hard: number;
    };
    autoSyncOnLoad: boolean;
  };
  allSolved: boolean;
  notice?: string | null;
}

export interface RevealedInfo {
  leetcodeId: number;
  title: string;
  difficulty: string;
  patternName: string;
  patternSlug?: string;
  asPrior?: boolean;
}
