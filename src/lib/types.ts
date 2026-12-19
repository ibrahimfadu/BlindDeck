export interface MaskedSlot {
  slotIndex: number;
  status: "pending" | "active" | "completed" | "skipped" | string;
  isBonus: boolean;
  completedAt: string | null;
}

export interface ActiveCard {
  slotId: number;
  slotIndex: number;
  isBonus: boolean;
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
    remainingCount: number;
    isTargetMet: boolean;
    isRevealed: boolean;
  };
  slots: MaskedSlot[];
  activeCard: ActiveCard | null;
  recentReveals: RecentReveal[];
  stats: {
    totalPoolCount: number;
    totalSolvedCount: number;
    priorSolvedCount: number;
    unsolvedCount: number;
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
