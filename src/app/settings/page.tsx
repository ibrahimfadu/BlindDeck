"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Download,
  RefreshCw,
  Save,
  AlertCircle,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/dates";
import { getCached, setCached, invalidateCached } from "@/lib/clientCache";
import { readJsonSafe, redirectIfUnauthorized } from "@/lib/safeFetch";

type DifficultyMixOption =
  | "balanced"
  | "easy_focus"
  | "medium_focus"
  | "no_hard"
  | "easy_only"
  | "medium_only"
  | "hard_only";

interface SettingsData {
  leetcodeUsername: string | null;
  weeklyTarget: number;
  activeSheet: "all" | "neetcode-150" | "striver-sde" | "blind-75" | "grind-75";
  hideDifficulty: boolean;
  rolloverMode: "rollover" | "fresh";
  difficultyMix: DifficultyMixOption;
  autoSyncOnLoad: boolean;
  lastSyncedAt: string | null;
  lcTotalSolved: number | null;
  lcEasySolved: number | null;
  lcMediumSolved: number | null;
  lcHardSolved: number | null;
  lcRanking: number | null;
  lcRealName: string | null;
}

interface SyncLogRow {
  id: number;
  username: string;
  fetchedCount: number;
  matchedCount: number;
  newlySolvedCount: number;
  errorMessage: string | null;
  syncedAt: string;
}

export default function SettingsPage() {
  const initialSettingsCache = getCached<{
    settings: SettingsData;
    logs: SyncLogRow[];
  }>("settings");
  const s0 = initialSettingsCache?.settings ?? null;

  const [settings, setSettings] = useState<SettingsData | null>(() => s0);
  const [logs, setLogs] = useState<SyncLogRow[]>(
    () => initialSettingsCache?.logs ?? []
  );
  const [username, setUsername] = useState(() => s0?.leetcodeUsername ?? "");
  const [weeklyTarget, setWeeklyTarget] = useState(() => s0?.weeklyTarget ?? 18);
  const [activeSheet, setActiveSheet] = useState<
    "all" | "neetcode-150" | "striver-sde" | "blind-75" | "grind-75"
  >(() => s0?.activeSheet ?? "all");
  const [hideDifficulty, setHideDifficulty] = useState(() => s0?.hideDifficulty ?? true);
  const [autoSyncOnLoad, setAutoSyncOnLoad] = useState(() => s0?.autoSyncOnLoad ?? true);
  const [rolloverMode, setRolloverMode] = useState<"rollover" | "fresh">(
    () => s0?.rolloverMode ?? "rollover"
  );
  const [difficultyMix, setDifficultyMix] = useState<DifficultyMixOption>(
    () => s0?.difficultyMix ?? "balanced"
  );
  const [adjustCurrentWeek, setAdjustCurrentWeek] = useState(true);

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{
        settings?: SettingsData;
        recentLogs?: SyncLogRow[];
        error?: string;
      }>(res);
      if (!res.ok || !data?.settings) {
        setFeedback({
          type: "error",
          text: data?.error ?? "Failed to load settings. Please refresh.",
        });
        return;
      }
      const s = data.settings;
      const recentLogs = data.recentLogs ?? [];
      setSettings(s);
      setLogs(recentLogs);
      setCached("settings", { settings: s, logs: recentLogs });
      setUsername(s.leetcodeUsername ?? "");
      setWeeklyTarget(s.weeklyTarget);
      setActiveSheet(s.activeSheet ?? "all");
      setHideDifficulty(s.hideDifficulty);
      setAutoSyncOnLoad(s.autoSyncOnLoad);
      setRolloverMode(s.rolloverMode);
      setDifficultyMix(s.difficultyMix);
    } catch {
      setFeedback({
        type: "error",
        text: "Could not reach the server to load settings.",
      });
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leetcodeUsername: username.trim() || null,
          weeklyTarget,
          activeSheet,
          hideDifficulty,
          autoSyncOnLoad,
          rolloverMode,
          difficultyMix,
          adjustCurrentWeek,
        }),
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{ settings?: SettingsData; error?: string }>(res);
      if (!res.ok || !data?.settings) {
        throw new Error(data?.error ?? "Failed to save settings.");
      }
      setSettings(data.settings);
      setCached("settings", { settings: data.settings, logs });
      invalidateCached("weekly");
      setUsername(data.settings.leetcodeUsername ?? "");
      setFeedback({ type: "success", text: "Settings saved." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndSync = async () => {
    setSyncing(true);
    setFeedback(null);
    try {
      // Save username first so it persists even if user only typed it here
      const saveRes = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leetcodeUsername: username.trim() || null }),
      });
      if (redirectIfUnauthorized(saveRes)) return;
      if (!saveRes.ok) {
        const errData = await readJsonSafe<{ error?: string }>(saveRes);
        throw new Error(errData?.error ?? "Could not save LeetCode username.");
      }

      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim() }),
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{
        error?: string;
        sync?: {
          ok: boolean;
          username: string;
          fetchedCount: number;
          newlySolvedCount: number;
          error?: string;
        };
      }>(res);
      await loadSettings();

      if (res.ok && data?.sync?.ok) {
        if (data.sync.newlySolvedCount > 0) invalidateCached();
        setFeedback({
          type: "success",
          text: `Connected to @${data.sync.username}! Fetched ${data.sync.fetchedCount} recent AC submissions (${data.sync.newlySolvedCount} newly marked solved).`,
        });
      } else {
        setFeedback({
          type: "error",
          text: data?.error ?? data?.sync?.error ?? "Sync failed.",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to reach LeetCode sync API.",
      });
    } finally {
      setSyncing(false);
    }
  };

  if (!settings) {
    if (feedback?.type === "error") {
      return (
        <div className="mx-auto max-w-md rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-6 w-6 text-rose-400" />
          <p className="text-sm text-rose-200">{feedback.text}</p>
          <button
            onClick={() => {
              setFeedback(null);
              loadSettings();
            }}
            className="rounded-lg bg-elevated px-4 py-1.5 text-xs font-medium text-ink ring-1 ring-line hover:border-slate-600"
          >
            Retry
          </button>
        </div>
      );
    }
    return <div className="h-64 animate-pulse rounded-2xl bg-surface" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Connect your public LeetCode profile and tune how the hidden weekly deck behaves.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs animate-pop ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {feedback.type === "success" ? (
            <Check className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* LeetCode Integration */}
      <section className="rounded-2xl border border-line bg-surface p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-ink">
            LeetCode Integration
          </h2>
          <p className="mt-1 text-xs text-ink-dim">
            Uses LeetCode&apos;s public GraphQL endpoint with just your username — no cookies, session tokens, or passwords required. Syncs profile stats and recent accepted submissions.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="LeetCode username or profile URL (e.g. leetcode.com/u/you)"
            className="flex-1 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
          />
          <button
            onClick={handleSaveAndSync}
            disabled={syncing || !username.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Syncing..." : "Save & Test Sync"}</span>
          </button>
        </div>

        {settings.lcTotalSolved !== null && (
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-ink-dim">Total AC</p>
              <p className="font-mono text-lg font-semibold text-ink">
                {settings.lcTotalSolved}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-dim">Easy</p>
              <p className="font-mono text-lg font-semibold text-emerald-400">
                {settings.lcEasySolved ?? 0}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-dim">Medium</p>
              <p className="font-mono text-lg font-semibold text-amber-400">
                {settings.lcMediumSolved ?? 0}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-dim">Hard</p>
              <p className="font-mono text-lg font-semibold text-rose-400">
                {settings.lcHardSolved ?? 0}
              </p>
            </div>
          </div>
        )}

        <label className="flex items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-medium text-ink">Auto-sync on app load</p>
            <p className="text-xs text-ink-dim">
              Quietly checks LeetCode for recent AC solves when you open Practice.
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoSyncOnLoad}
            onChange={(e) => setAutoSyncOnLoad(e.target.checked)}
            className="h-4 w-4 accent-amber-500"
          />
        </label>
      </section>

      {/* Deck Behavior */}
      <section className="rounded-2xl border border-line bg-surface p-6 space-y-5">
        <h2 className="text-base font-semibold text-ink">
          Weekly Deck Behavior
        </h2>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-ink">
              Flexible Weekly Target
            </label>
            <span className="font-mono text-sm font-semibold text-amber-400">
              {weeklyTarget} problems / week
            </span>
          </div>
          <input
            type="range"
            min={6}
            max={36}
            step={1}
            value={weeklyTarget}
            onChange={(e) => setWeeklyTarget(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
          <p className="text-xs text-ink-dim">
            18 covers all 18 NeetCode patterns once per week. No daily quota — finish 0 today and 4 tomorrow whenever it fits your schedule.
          </p>
          <label className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={adjustCurrentWeek}
              onChange={(e) => setAdjustCurrentWeek(e.target.checked)}
              className="h-3.5 w-3.5 accent-amber-500"
            />
            Also resize pending slots in the current active week
          </label>
        </div>

        <label className="flex items-center justify-between gap-4 border-t border-line pt-4 text-sm">
          <div>
            <p className="font-medium text-ink">Hide difficulty on active card</p>
            <p className="text-xs text-ink-dim">
              Prevents difficulty from hinting at the pattern or approach before you solve.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hideDifficulty}
            onChange={(e) => setHideDifficulty(e.target.checked)}
            className="h-4 w-4 accent-amber-500"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted">
              Active Sheet
            </label>
            <select
              value={activeSheet}
              onChange={(e) =>
                setActiveSheet(
                  e.target.value as
                    | "all"
                    | "neetcode-150"
                    | "striver-sde"
                    | "blind-75"
                    | "grind-75"
                )
              }
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
            >
              <option value="all">All Sheets (219 unique)</option>
              <option value="neetcode-150">NeetCode 150 (150)</option>
              <option value="striver-sde">Striver SDE Sheet (119)</option>
              <option value="blind-75">Blind 75 (75)</option>
              <option value="grind-75">Grind 75 (75)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted">
              Difficulty Mix
            </label>
            <select
              value={difficultyMix}
              onChange={(e) =>
                setDifficultyMix(e.target.value as DifficultyMixOption)
              }
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
            >
              <option value="balanced">Balanced (35% Easy / 47% Med / 18% Hard)</option>
              <option value="easy_focus">Easy Focus (65% Easy / 30% Med / 5% Hard)</option>
              <option value="medium_focus">Medium Focus (18% Easy / 70% Med / 12% Hard)</option>
              <option value="no_hard">Skip Hards (Easy & Medium only)</option>
              <option value="easy_only">Easy Only (strict until exhausted)</option>
              <option value="medium_only">Medium Only (strict until exhausted)</option>
              <option value="hard_only">Hard Only (strict until exhausted)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted">
              Next Week Rollover
            </label>
            <select
              value={rolloverMode}
              onChange={(e) =>
                setRolloverMode(e.target.value as "rollover" | "fresh")
              }
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
            >
              <option value="rollover">Prioritize missed patterns from last week</option>
              <option value="fresh">Start a fresh balanced shuffle every Monday</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <a
            href="/api/export"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink-muted transition hover:text-ink"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON Backup
          </a>

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save Settings"}</span>
          </button>
        </div>
      </section>

      {/* Recent Sync Logs */}
      {logs.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-dim">
            Recent Sync Activity
          </h2>
          <div className="divide-y divide-line text-xs">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-ink-muted">@{log.username}</span>
                  {log.errorMessage ? (
                    <span className="text-rose-400">{log.errorMessage}</span>
                  ) : (
                    <span className="text-ink-dim">
                      fetched {log.fetchedCount} · matched {log.matchedCount} ·{" "}
                      <span className="text-emerald-400">
                        +{log.newlySolvedCount} new
                      </span>
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] text-ink-dim">
                  {formatRelativeTime(log.syncedAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
