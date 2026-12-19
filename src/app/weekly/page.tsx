"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  Lock,
  Sparkles,
  CalendarRange,
} from "lucide-react";
import { DifficultyBadge } from "@/components/DifficultyBadge";
import { WeeklySlotsStrip } from "@/components/WeeklySlotsStrip";
import { formatRelativeTime } from "@/lib/dates";
import { getCached, setCached } from "@/lib/clientCache";
import { readJsonSafe, redirectIfUnauthorized } from "@/lib/safeFetch";
import type { MaskedSlot } from "@/lib/types";

interface PatternCov {
  id: number;
  slug: string;
  name: string;
  planned: number;
  completed: number;
  totalSolvedEver: number;
  totalInPattern: number;
  problems: Array<{
    id: number;
    leetcodeId: number;
    title: string;
    difficulty: string;
    url: string;
    solvedVia: string | null;
    solvedAt: string | null;
  }>;
}

interface CycleData {
  id: number;
  weekStart: string;
  weekEnd: string;
  label: string;
  isPast: boolean;
  isRevealed: boolean;
  manuallyRevealed: boolean;
  targetCount: number;
  completedCount: number;
  bonusCompletedCount: number;
  totalPatternsInPool: number;
  coveredPatternsCount: number | null;
  maskedSlots: MaskedSlot[];
  completedProblems: Array<{
    id: number;
    leetcodeId: number;
    title: string;
    difficulty: string;
    url: string;
    patternName: string;
    solvedVia: string | null;
    completedAt: string | null;
    isBonus: boolean;
  }>;
  patternCoverage: PatternCov[] | null;
}

export default function WeeklyPage() {
  const [cycles, setCycles] = useState<CycleData[]>(
    () => getCached<CycleData[]>("weekly") ?? []
  );
  const [loading, setLoading] = useState(() => !getCached<CycleData[]>("weekly"));
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const loadWeekly = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/weekly", { cache: "no-store" });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{ cycles?: CycleData[]; error?: string }>(res);
      if (!res.ok) {
        setError(data?.error ?? "Failed to load weekly overview.");
        return;
      }
      const next = data?.cycles ?? [];
      setCycles(next);
      setCached("weekly", next);
    } catch {
      setError("Network error while loading weekly overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWeekly();
  }, [loadWeekly]);

  const toggleReveal = async (cycle: CycleData) => {
    setTogglingId(cycle.id);
    setError(null);
    try {
      const res = await fetch("/api/weekly/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cycleId: cycle.id, reveal: !cycle.manuallyRevealed }),
      });
      if (redirectIfUnauthorized(res)) return;
      if (!res.ok) {
        const data = await readJsonSafe<{ error?: string }>(res);
        setError(data?.error ?? "Failed to update reveal setting.");
        return;
      }
      await loadWeekly();
    } catch {
      setError("Network error while updating reveal state.");
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-surface" />
        <div className="h-44 animate-pulse rounded-2xl bg-surface" />
        <div className="h-44 animate-pulse rounded-2xl bg-surface" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Weekly Review
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          The active week stays masked so you don&apos;t know which patterns remain. Completed weeks automatically unlock the full 18-pattern breakdown.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="space-y-6">
        {cycles.map((cycle) => {
          const pct =
            cycle.targetCount > 0
              ? Math.min(100, Math.round((cycle.completedCount / cycle.targetCount) * 100))
              : 0;

          return (
            <section
              key={cycle.id}
              className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5"
            >
              {/* Header */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CalendarRange className="h-4 w-4 text-amber-400" />
                    <h2 className="text-lg font-semibold text-ink">{cycle.label}</h2>
                    {!cycle.isPast && (
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-500/30">
                        Active Week
                      </span>
                    )}
                    {cycle.bonusCompletedCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                        <Sparkles className="h-3 w-3" />+{cycle.bonusCompletedCount} bonus
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-dim">
                    {cycle.completedCount} / {cycle.targetCount} target slots ({pct}%)
                    {cycle.coveredPatternsCount !== null
                      ? ` · ${cycle.coveredPatternsCount} / ${cycle.totalPatternsInPool} patterns covered`
                      : " · Pattern breakdown masked"}
                  </p>
                </div>

                {!cycle.isPast && (
                  <button
                    onClick={() => toggleReveal(cycle)}
                    disabled={togglingId === cycle.id}
                    className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink-muted transition hover:border-slate-600 hover:text-ink disabled:opacity-50"
                  >
                    {cycle.manuallyRevealed ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Re-mask active week</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>Peek pattern breakdown</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Shuffled Slots Strip */}
              <WeeklySlotsStrip slots={cycle.maskedSlots} />

              {/* Pattern Breakdown (Hidden while active unless user peeks) */}
              {cycle.isRevealed && cycle.patternCoverage ? (
                <div className="space-y-3 pt-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-dim">
                    18-Pattern Coverage Matrix
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {cycle.patternCoverage.map((pat) => {
                      const hit = pat.completed > 0;
                      const planned = pat.planned > 0;
                      return (
                        <div
                          key={pat.id}
                          className={`rounded-xl border p-3 transition ${
                            hit
                              ? "border-emerald-500/30 bg-emerald-500/[0.06]"
                              : planned
                              ? "border-line bg-canvas"
                              : "border-line/60 bg-canvas/50 opacity-70"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-medium text-ink">
                              {pat.name}
                            </span>
                            {hit ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                            ) : (
                              <span className="font-mono text-[10px] text-ink-dim">
                                {planned ? `0/${pat.planned}` : "—"}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 font-mono text-[11px] text-ink-dim">
                            {pat.completed}/{pat.planned} this week · {pat.totalSolvedEver}/
                            {pat.totalInPattern} total
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-line bg-canvas/60 px-4 py-3.5 text-xs text-ink-dim">
                  <Lock className="h-4 w-4 shrink-0 text-amber-400/80" />
                  <span>
                    Remaining patterns are hidden until this week ends on{" "}
                    <span className="font-mono text-ink-muted">{cycle.weekEnd}</span> so every draw stays a surprise.
                  </span>
                </div>
              )}

              {/* Completed problems this week (safe to show — already solved!) */}
              {cycle.completedProblems.length > 0 && (
                <div className="space-y-2 border-t border-line pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-dim">
                    Solved This Week ({cycle.completedProblems.length})
                  </h3>
                  <div className="divide-y divide-line">
                    {cycle.completedProblems.map((prob) => (
                      <div
                        key={prob.id}
                        className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <a
                            href={prob.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-amber-300 truncate"
                          >
                            <span className="font-mono text-xs text-ink-dim">
                              #{prob.leetcodeId}
                            </span>
                            <span className="truncate">{prob.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                          </a>
                          <span className="text-[11px] text-ink-dim shrink-0">
                            {formatRelativeTime(prob.completedAt)}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="rounded-full bg-elevated px-2.5 py-0.5 text-[11px] text-ink-muted ring-1 ring-line">
                            {prob.patternName}
                          </span>
                          <DifficultyBadge difficulty={prob.difficulty} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
