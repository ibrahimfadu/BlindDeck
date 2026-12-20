"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Flame,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  History as HistoryIcon,
  ArrowRight,
  Check,
  AlertCircle,
  Trophy,
  X,
  Target,
  Layers,
  Lightbulb,
} from "lucide-react";
import { ProgressiveHintsPanel } from "./ProgressiveHintsPanel";
import type { DeckState, RequestedDifficulty, RevealedInfo } from "@/lib/types";
import { DifficultyBadge } from "./DifficultyBadge";
import { WeeklySlotsStrip } from "./WeeklySlotsStrip";
import { formatDuration, formatRelativeTime } from "@/lib/dates";
import { invalidateCached } from "@/lib/clientCache";
import { readJsonSafe, redirectIfUnauthorized } from "@/lib/safeFetch";

export function PracticeDashboard({
  initialState,
  isDemo = false,
}: {
  initialState: DeckState;
  isDemo?: boolean;
}) {
  const [deck, setDeck] = useState<DeckState>(initialState);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [revealed, setRevealed] = useState<RevealedInfo | null>(null);
  const [showCompleteForm, setShowCompleteForm] = useState(false);
  const [showHintsPanel, setShowHintsPanel] = useState(false);
  const [notes, setNotes] = useState("");
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    "any" | RequestedDifficulty
  >("any");
  const [drawMode, setDrawMode] = useState<"blind" | "focus">("blind");
  const [selectedPattern, setSelectedPattern] = useState<string>(
    initialState.patterns[0]?.slug ?? "1d-dp"
  );

  // Practice stopwatch
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const activeProblemId = deck.activeCard?.problem.id ?? null;
  const autoSyncedRef = useRef(false);

  useEffect(() => {
    setElapsedSec(0);
    setTimerRunning(false);
    setShowCompleteForm(false);
    setShowHintsPanel(false);
    setNotes("");
  }, [activeProblemId]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const handleSync = useCallback(async (silent = false) => {
    if (!silent) {
      setLoadingAction("sync");
      setSyncMessage(null);
    }
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{
        error?: string;
        deck?: DeckState;
        sync?: {
          ok: boolean;
          newlySolvedCount: number;
          newlySolved: Array<{
            leetcodeId: number;
            title: string;
            difficulty: string;
            patternName: string;
            wasActiveCard: boolean;
          }>;
          error?: string;
        };
      }>(res);
      if (data?.deck) setDeck(data.deck);

      if (res.ok && data?.sync?.ok) {
        if (data.sync.newlySolvedCount > 0) {
          const activeHit = data.sync.newlySolved.find((n) => n.wasActiveCard);
          if (activeHit) {
            setRevealed({
              leetcodeId: activeHit.leetcodeId,
              title: activeHit.title,
              difficulty: activeHit.difficulty,
              patternName: activeHit.patternName,
            });
          }
          setSyncMessage({
            type: "success",
            text: `Synced! Detected ${data.sync.newlySolvedCount} newly solved problem${
              data.sync.newlySolvedCount === 1 ? "" : "s"
            }.`,
          });
          invalidateCached();
        } else if (!silent) {
          setSyncMessage({
            type: "info",
            text: "Synced with LeetCode — no new solves found across your sheets yet.",
          });
        }
      } else if (!silent) {
        setSyncMessage({
          type: "error",
          text: data?.error ?? data?.sync?.error ?? "Sync failed.",
        });
      }
    } catch {
      if (!silent) {
        setSyncMessage({
          type: "error",
          text: "Could not reach the server. Please check your connection.",
        });
      }
    } finally {
      if (!silent) setLoadingAction(null);
    }
  }, []);

  // Gentle auto-sync on load if username is configured and last sync > 60s ago
  useEffect(() => {
    if (autoSyncedRef.current) return;
    autoSyncedRef.current = true;
    const { leetcodeUsername, autoSyncOnLoad, lastSyncedAt } = deck.stats;
    if (!leetcodeUsername || !autoSyncOnLoad) return;

    const ageMs = lastSyncedAt ? Date.now() - new Date(lastSyncedAt).getTime() : Infinity;
    if (ageMs > 60_000) {
      handleSync(true);
    }
  }, [deck.stats, handleSync]);

  const handleSheetChange = async (sheetSlug: string) => {
    if (sheetSlug === deck.stats.activeSheet) return;
    setLoadingAction("sheet");
    setSyncMessage(null);
    try {
      const saveRes = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeSheet: sheetSlug }),
      });
      if (redirectIfUnauthorized(saveRes)) return;
      if (!saveRes.ok) {
        const errData = await readJsonSafe<{ error?: string }>(saveRes);
        throw new Error(errData?.error ?? "Failed to switch active sheet.");
      }
      const deckRes = await fetch("/api/deck", { cache: "no-store" });
      if (redirectIfUnauthorized(deckRes)) return;
      const fresh = await readJsonSafe<DeckState & { error?: string }>(deckRes);
      if (!deckRes.ok || !fresh) {
        throw new Error(fresh?.error ?? "Failed to reload deck.");
      }
      setDeck(fresh);
      invalidateCached("settings");
      const sheetName =
        sheetSlug === "all"
          ? "All Sheets"
          : fresh.sheets.find((s) => s.slug === sheetSlug)?.name ?? sheetSlug;
      setSyncMessage({
        type: "info",
        text: `Active sheet switched to ${sheetName}.`,
      });
    } catch (err) {
      setSyncMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to switch active sheet.",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDraw = async (bonus = false, overridePatternSlug?: string) => {
    setLoadingAction("draw");
    setRevealed(null);
    setSyncMessage(null);
    const focusSlug =
      overridePatternSlug ?? (drawMode === "focus" ? selectedPattern : undefined);
    try {
      const res = await fetch("/api/deck/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bonus: focusSlug ? false : bonus,
          ...(selectedDifficulty !== "any" ? { difficulty: selectedDifficulty } : {}),
          ...(focusSlug ? { patternSlug: focusSlug } : {}),
        }),
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<DeckState & { error?: string }>(res);
      if (!res.ok || !data) {
        throw new Error(data?.error ?? "Failed to draw the next problem.");
      }
      setDeck(data);
      if (data.notice) {
        setSyncMessage({ type: "info", text: data.notice });
      }
    } catch (err) {
      setSyncMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to draw the next problem.",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDismissFocused = async () => {
    setLoadingAction("dismiss");
    setSyncMessage(null);
    try {
      const res = await fetch("/api/deck/dismiss", { method: "POST" });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<DeckState & { error?: string }>(res);
      if (!res.ok || !data) {
        throw new Error(data?.error ?? "Could not switch back to Blind Deck.");
      }
      setDeck(data);
    } catch (err) {
      setSyncMessage({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not switch back to Blind Deck.",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSkip = async () => {
    setLoadingAction("skip");
    setSyncMessage(null);
    try {
      const res = await fetch("/api/deck/skip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(selectedDifficulty !== "any" ? { difficulty: selectedDifficulty } : {}),
        }),
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<DeckState & { error?: string }>(res);
      if (!res.ok || !data) {
        throw new Error(data?.error ?? "Failed to swap problem.");
      }
      setDeck(data);
      setSyncMessage({
        type: "info",
        text:
          data.notice ??
          (deck.activeCard?.isFocused
            ? "Swapped to another problem in this same pattern."
            : "Swapped — that hidden pattern stays shuffled into this week's deck."),
      });
    } catch (err) {
      setSyncMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to swap problem.",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const handleComplete = async (asPrior = false) => {
    if (!deck.activeCard) return;
    setLoadingAction(asPrior ? "prior" : "complete");
    setSyncMessage(null);
    try {
      const res = await fetch("/api/deck/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId: deck.activeCard.problem.id,
          asPrior,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          ...(elapsedSec > 0 && !asPrior ? { timeSpentSec: elapsedSec } : {}),
        }),
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{
        deck?: DeckState;
        revealed?: RevealedInfo;
        error?: string;
      }>(res);
      if (!res.ok || !data?.deck || !data?.revealed) {
        throw new Error(data?.error ?? "Could not update problem.");
      }
      setDeck(data.deck);
      setRevealed(data.revealed);
      invalidateCached();
      setTimerRunning(false);
      setShowCompleteForm(false);
      setNotes("");
    } catch (err) {
      setSyncMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update problem.",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const { week, stats, activeCard } = deck;
  const pct =
    week.targetCount > 0
      ? Math.min(100, Math.round((week.completedCount / week.targetCount) * 100))
      : 0;
  const totalDoneEver = stats.totalSolvedCount + stats.priorSolvedCount;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-6">
      {/* Slim onboarding banner when LeetCode username isn't set yet (hidden in Demo Mode) */}
      {!isDemo && !stats.leetcodeUsername && !bannerDismissed && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 text-amber-200/90">
            <RefreshCw className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Connect your public LeetCode username to auto-detect solved problems — no cookies or password needed.
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/settings"
              className="rounded-lg bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-500/35 transition hover:bg-amber-500/30"
            >
              Connect
            </Link>
            <button
              onClick={() => setBannerDismissed(true)}
              className="rounded-md p-1 text-ink-dim hover:bg-elevated hover:text-ink"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top row: Header + Sync button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-ink-dim">
            Week of {week.label} · {week.daysRemaining}d left
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Blind Pattern Deck
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Flexible pace — solve 0 on busy days or 5 when you&apos;re in the zone. Patterns stay hidden until solved.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSync(false)}
            disabled={loadingAction === "sync" || !stats.leetcodeUsername}
            title={
              stats.leetcodeUsername
                ? `Last synced: ${formatRelativeTime(stats.lastSyncedAt)}`
                : "Add your LeetCode username in Settings first"
            }
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:border-slate-600 hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-amber-400 ${
                loadingAction === "sync" ? "animate-spin" : ""
              }`}
            />
            <span>{loadingAction === "sync" ? "Syncing..." : "Sync LeetCode"}</span>
          </button>
        </div>
      </div>

      {/* Quick Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-dim">
            This Week
          </p>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-semibold text-ink">
              {week.completedCount}
            </span>
            <span className="font-mono text-xs text-ink-dim">
              / {week.targetCount}
            </span>
            {week.bonusCompletedCount > 0 && (
              <span className="ml-1 rounded-full bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-indigo-300">
                +{week.bonusCompletedCount} bonus
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-dim">
            Solved Today
          </p>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-semibold text-ink">
              {stats.solvedToday}
            </span>
            <span className="text-xs text-ink-dim">no daily quota</span>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-dim">
            Streak
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <Flame
              className={`h-4 w-4 ${
                stats.currentStreak > 0 ? "text-amber-400" : "text-ink-dim"
              }`}
            />
            <span className="font-mono text-xl font-semibold text-ink">
              {stats.currentStreak}
            </span>
            <span className="text-xs text-ink-dim">
              day{stats.currentStreak === 1 ? "" : "s"}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-dim">
            {stats.activeSheet === "all"
              ? "All Sheets"
              : deck.sheets.find((s) => s.slug === stats.activeSheet)?.name ?? "Active Sheet"}
          </p>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-semibold text-ink">
              {totalDoneEver}
            </span>
            <span className="font-mono text-xs text-ink-dim">
              / {stats.totalPoolCount}
            </span>
          </div>
          {stats.lcTotalSolved !== null && (
            <p className="mt-0.5 font-mono text-[10px] text-ink-dim">
              LC Total: {stats.lcTotalSolved}
            </p>
          )}
        </div>
      </div>

      {/* Sheet Switcher Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="mr-1 inline-flex shrink-0 items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-ink-dim">
          <Layers className="h-3.5 w-3.5 text-amber-400" />
          Sheet
        </span>
        <button
          type="button"
          disabled={loadingAction === "sheet"}
          onClick={() => handleSheetChange("all")}
          className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            stats.activeSheet === "all"
              ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
              : "border-line bg-surface text-ink-muted hover:text-ink"
          }`}
        >
          <span>All</span>
          <span className="ml-1.5 font-mono text-[10px] opacity-75">
            {stats.catalogDoneCount}/{stats.catalogTotalCount}
          </span>
        </button>
        {deck.sheets.map((sheet) => {
          const active = stats.activeSheet === sheet.slug;
          const done = sheet.solved + sheet.priorSolved;
          return (
            <button
              key={sheet.slug}
              type="button"
              disabled={loadingAction === "sheet"}
              onClick={() => handleSheetChange(sheet.slug)}
              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  : "border-line bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              <span>{sheet.name}</span>
              <span className="ml-1.5 font-mono text-[10px] opacity-75">
                {done}/{sheet.total}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sync / Action feedback banner */}
      {syncMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs animate-pop ${
            syncMessage.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : syncMessage.type === "error"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
              : "border-line bg-surface text-ink-muted"
          }`}
        >
          <div className="flex items-center gap-2">
            {syncMessage.type === "success" ? (
              <Check className="h-3.5 w-3.5 shrink-0" />
            ) : syncMessage.type === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{syncMessage.text}</span>
          </div>
          <button
            onClick={() => setSyncMessage(null)}
            className="text-current/70 hover:text-current"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Pattern Reveal Banner (appears right after solving!) */}
      {revealed && (
        <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-surface to-surface p-5 animate-pop">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/30">
                <CheckCircle2 className="h-3 w-3" />
                {revealed.asPrior ? "Marked as previously solved" : "Pattern Revealed"}
              </div>
              <h2 className="mt-2 text-lg font-semibold text-ink">
                <span className="font-mono text-ink-dim">#{revealed.leetcodeId}</span>{" "}
                {revealed.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-elevated px-3 py-0.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30">
                  {revealed.patternName}
                </span>
                <DifficultyBadge difficulty={revealed.difficulty} />
              </div>
            </div>

            {!activeCard && !deck.allSolved && (
              <button
                onClick={() => handleDraw(week.isTargetMet)}
                disabled={loadingAction === "draw"}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
              >
                <Shuffle className="h-4 w-4" />
                <span>{week.isTargetMet ? "Draw Bonus Card" : "Draw Next Card"}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Active Blind Problem Card OR Draw CTA */}
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        {deck.allSolved ? (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Trophy className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-xl font-semibold text-ink">
              {stats.activeSheet === "all"
                ? "You finished every problem!"
                : "Sheet complete!"}
            </h2>
            <p className="mt-2 max-w-md text-sm text-ink-muted">
              Switch to another sheet above or head to Pool to reset any problems for another pass.
            </p>
            <Link
              href="/pool"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-elevated px-4 py-2.5 text-sm font-medium text-ink ring-1 ring-line transition hover:border-slate-600"
            >
              Browse Pool
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : activeCard ? (
          <div className="space-y-6">
            {/* Top metadata badges — ZERO pattern leak on blind cards! */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {activeCard.isFocused && activeCard.focusedPatternName ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-300 ring-1 ring-sky-500/30">
                    <Target className="h-3 w-3" />
                    Focus: {activeCard.focusedPatternName}
                  </span>
                ) : (
                  <>
                    {activeCard.isBonus && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300 ring-1 ring-indigo-500/30">
                        <Sparkles className="h-3 w-3" />
                        Bonus Card
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-500/25">
                      <EyeOff className="h-3 w-3" />
                      Pattern hidden
                    </span>
                  </>
                )}
                <DifficultyBadge
                  difficulty={activeCard.problem.difficulty}
                  hidden={activeCard.problem.difficultyHidden}
                />
                {activeCard.isFocused && (
                  <button
                    onClick={handleDismissFocused}
                    disabled={loadingAction !== null}
                    className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[11px] text-ink-dim transition hover:text-ink"
                  >
                    Exit Focus
                  </button>
                )}
              </div>

              {/* Compact Stopwatch */}
              <div className="flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1">
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  {formatTimer(elapsedSec)}
                </span>
                <button
                  onClick={() => setTimerRunning((r) => !r)}
                  className="rounded p-1 text-ink-muted transition hover:bg-elevated hover:text-ink"
                  title={timerRunning ? "Pause timer" : "Start timer"}
                >
                  {timerRunning ? (
                    <Pause className="h-3 w-3" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                </button>
                {elapsedSec > 0 && (
                  <button
                    onClick={() => {
                      setTimerRunning(false);
                      setElapsedSec(0);
                    }}
                    className="rounded p-1 text-ink-dim transition hover:bg-elevated hover:text-ink"
                    title="Reset timer"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Problem Title */}
            <div>
              <p className="font-mono text-sm text-ink-dim">
                LeetCode #{activeCard.problem.leetcodeId}
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {activeCard.problem.title}
              </h2>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-dim">
                <Lock className="h-3 w-3" />
                Identify the right pattern on your own — it unlocks once you solve it.
              </p>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={activeCard.problem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
              >
                <span>Open on LeetCode</span>
                <ExternalLink className="h-4 w-4" />
              </a>

              <button
                onClick={() => handleSync(false)}
                disabled={loadingAction !== null || !stats.leetcodeUsername}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-elevated px-4 py-2.5 text-sm font-medium text-ink transition hover:border-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 text-emerald-400 ${
                    loadingAction === "sync" ? "animate-spin" : ""
                  }`}
                />
                <span>Check LeetCode AC</span>
              </button>

              <button
                onClick={() => setShowCompleteForm((v) => !v)}
                disabled={loadingAction !== null}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Mark Solved</span>
              </button>

              <button
                onClick={() => setShowHintsPanel((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                  showHintsPanel
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-line bg-canvas text-ink-muted hover:border-slate-600 hover:text-ink"
                }`}
              >
                <Lightbulb className="h-4 w-4 text-amber-400" />
                <span>{showHintsPanel ? "Hide Hints" : "Need a Hint?"}</span>
              </button>
            </div>

            {showHintsPanel && (
              <ProgressiveHintsPanel
                leetcodeId={activeCard.problem.leetcodeId}
                title={activeCard.problem.title}
                compact
              />
            )}

            {/* Optional Note Drawer before confirming manual solve */}
            {showCompleteForm && (
              <div className="rounded-xl border border-line bg-canvas p-4 space-y-3 animate-pop">
                <label className="block text-xs font-medium text-ink-muted">
                  Quick reflection / approach note (optional — saved to History)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="What clicked? What edge case tripped you up?"
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    onClick={() => setShowCompleteForm(false)}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleComplete(false)}
                    disabled={loadingAction === "complete"}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {loadingAction === "complete" ? "Revealing..." : "Confirm & Reveal Pattern"}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Secondary actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 text-xs text-ink-muted">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  onClick={() => handleComplete(true)}
                  disabled={loadingAction !== null}
                  className="inline-flex items-center gap-1.5 transition hover:text-ink disabled:opacity-50"
                >
                  <HistoryIcon className="h-3.5 w-3.5" />
                  <span>Already solved before (deal another)</span>
                </button>

                <button
                  onClick={handleSkip}
                  disabled={loadingAction !== null}
                  className="inline-flex items-center gap-1.5 transition hover:text-ink disabled:opacity-50"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>
                    {loadingAction === "skip"
                      ? "Swapping..."
                      : selectedDifficulty === "any"
                      ? "Skip for later"
                      : `Swap for ${selectedDifficulty}`}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-line bg-canvas p-0.5">
                {(["any", "Easy", "Medium", "Hard"] as const).map((opt) => {
                  const active = selectedDifficulty === opt;
                  const count =
                    opt === "any"
                      ? stats.unsolvedCount
                      : stats.unsolvedByDifficulty[opt];
                  const disabled = opt !== "any" && count === 0;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedDifficulty(opt)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${
                        active
                          ? opt === "Easy"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : opt === "Medium"
                            ? "bg-amber-500/20 text-amber-300"
                            : opt === "Hard"
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-elevated text-ink"
                          : "text-ink-dim hover:text-ink"
                      }`}
                    >
                      {opt === "any" ? "Any" : opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-6 text-center">
            {/* Mode Switcher: Blind Deck vs Focus Pattern */}
            <div className="mb-6 inline-flex rounded-xl border border-line bg-canvas p-1">
              <button
                type="button"
                onClick={() => setDrawMode("blind")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                  drawMode === "blind"
                    ? "bg-elevated text-ink ring-1 ring-line"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                <span>Blind Deck</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawMode("focus")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                  drawMode === "focus"
                    ? "bg-elevated text-ink ring-1 ring-line"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Target className="h-3.5 w-3.5 text-sky-400" />
                <span>Focus Pattern</span>
              </button>
            </div>

            {drawMode === "focus" ? (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
                  <Target className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-semibold text-ink">
                  Target a specific pattern
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-ink-muted">
                  Want to drill DP, Graphs, or Trees directly? Pick a pattern below — your shuffled blind weekly deck stays untouched.
                </p>

                <div className="mt-5 w-full max-w-sm">
                  <select
                    value={selectedPattern}
                    onChange={(e) => setSelectedPattern(e.target.value)}
                    className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-sky-500/50 focus:outline-none"
                  >
                    {deck.patterns.map((pat) => (
                      <option key={pat.slug} value={pat.slug}>
                        {pat.name} ({pat.unsolvedInSheet} left in sheet)
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
                  {week.isTargetMet ? (
                    <Sparkles className="h-6 w-6" />
                  ) : (
                    <Shuffle className="h-6 w-6" />
                  )}
                </div>
                <h2 className="mt-4 text-xl font-semibold text-ink">
                  {week.isTargetMet
                    ? "Weekly target complete!"
                    : "Ready for your next blind card?"}
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-ink-muted">
                  {week.isTargetMet
                    ? "You covered every planned slot this week. Keep going with balanced bonus problems — still blind, no repeats."
                    : `${week.remainingCount} hidden slot${
                        week.remainingCount === 1 ? "" : "s"
                      } left in this week's shuffled deck. Draw whenever you're ready to practice.`}
                </p>
              </>
            )}

            {/* Per-draw difficulty selector */}
            <div className="mt-5 flex flex-col items-center gap-2">
              <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-xl border border-line bg-canvas p-1">
                {(["any", "Easy", "Medium", "Hard"] as const).map((opt) => {
                  const active = selectedDifficulty === opt;
                  const count =
                    opt === "any"
                      ? stats.unsolvedCount
                      : stats.unsolvedByDifficulty[opt];
                  const disabled = opt !== "any" && count === 0;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedDifficulty(opt)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${
                        active
                          ? opt === "Easy"
                            ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/35"
                            : opt === "Medium"
                            ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/35"
                            : opt === "Hard"
                            ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/35"
                            : "bg-elevated text-ink ring-1 ring-line"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      <span>{opt === "any" ? "Any (Settings mix)" : opt}</span>
                      <span className="font-mono text-[10px] opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-ink-dim">
                {drawMode === "focus"
                  ? "No repeats — also credits a matching slot this week if solved."
                  : selectedDifficulty === "any"
                  ? "Uses your saved Settings mix — pattern stays hidden."
                  : `Pulls an unsolved ${selectedDifficulty} from a balanced hidden pattern this week.`}
              </p>
            </div>

            <button
              onClick={() => handleDraw(week.isTargetMet)}
              disabled={loadingAction === "draw"}
              className={`mt-5 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-zinc-950 transition disabled:opacity-60 ${
                drawMode === "focus"
                  ? "bg-sky-400 hover:bg-sky-300"
                  : "bg-amber-500 hover:bg-amber-400"
              }`}
            >
              {drawMode === "focus" ? (
                <Target className="h-4 w-4" />
              ) : (
                <Shuffle className="h-4 w-4" />
              )}
              <span>
                {loadingAction === "draw"
                  ? "Drawing..."
                  : drawMode === "focus"
                  ? `Practice ${
                      deck.patterns.find((p) => p.slug === selectedPattern)?.name ??
                      "Pattern"
                    }`
                  : week.isTargetMet
                  ? selectedDifficulty === "any"
                    ? "Draw Bonus Problem"
                    : `Draw ${selectedDifficulty} Bonus`
                  : selectedDifficulty === "any"
                  ? "Draw Next Problem"
                  : `Draw ${selectedDifficulty} Problem`}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Masked Weekly Deck Progress Strip */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-ink">
                Weekly Shuffled Deck
              </h3>
              <span className="font-mono text-xs text-ink-dim">{pct}%</span>
            </div>
            <p className="mt-0.5 text-xs text-ink-dim">
              Order is randomized and hidden so every pattern gets covered without spoiling what comes next.
            </p>
          </div>
          <Link
            href="/weekly"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-amber-400 transition hover:text-amber-300"
          >
            Weekly Review
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4">
          <WeeklySlotsStrip slots={deck.slots} />
        </div>
      </section>

      {/* Recent Reveals */}
      {deck.recentReveals.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">
              Recently Revealed This Week
            </h3>
            <Link
              href="/history"
              className="text-xs font-medium text-ink-muted transition hover:text-ink"
            >
              View all
            </Link>
          </div>

          <div className="mt-3 divide-y divide-line">
            {deck.recentReveals.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-amber-300"
                  >
                    <span className="font-mono text-xs text-ink-dim">
                      #{item.leetcodeId}
                    </span>
                    <span className="truncate">{item.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 opacity-0 transition group-hover:opacity-70" />
                  </a>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-dim">
                    <span>{formatRelativeTime(item.solvedAt)}</span>
                    {item.timeSpentSec ? (
                      <span>· {formatDuration(item.timeSpentSec)}</span>
                    ) : null}
                    {item.solvedVia === "leetcode_sync" && (
                      <span className="text-emerald-400/90">· synced from LeetCode</span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-full bg-elevated px-2.5 py-0.5 text-[11px] font-medium text-ink-muted ring-1 ring-line">
                    {item.patternName}
                  </span>
                  <DifficultyBadge difficulty={item.difficulty} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
