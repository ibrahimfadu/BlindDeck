"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ExternalLink,
  Search,
  Save,
  RotateCcw,
  FileText,
  Check,
} from "lucide-react";
import { DifficultyBadge } from "@/components/DifficultyBadge";
import { formatDuration, formatRelativeTime } from "@/lib/dates";
import { getCached, setCached, invalidateCached } from "@/lib/clientCache";
import { readJsonSafe, redirectIfUnauthorized } from "@/lib/safeFetch";

interface HistoryItem {
  id: number;
  leetcodeId: number;
  title: string;
  url: string;
  difficulty: string;
  patternName: string;
  patternSlug: string;
  status: string;
  solvedAt: string | null;
  solvedVia: string | null;
  notes: string;
  timeSpentSec: number | null;
}

interface PatternOption {
  slug: string;
  name: string;
}

export default function HistoryPage() {
  const initialCache = getCached<{ items: HistoryItem[]; patterns: PatternOption[] }>(
    "history:all_solved"
  );
  const [items, setItems] = useState<HistoryItem[]>(() => initialCache?.items ?? []);
  const [patterns, setPatterns] = useState<PatternOption[]>(
    () => initialCache?.patterns ?? []
  );
  const [loading, setLoading] = useState(() => !initialCache);
  const [query, setQuery] = useState("");
  const [patternFilter, setPatternFilter] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all_solved");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const [savedId, setSavedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (patternFilter) params.set("pattern", patternFilter);
    if (difficultyFilter) params.set("difficulty", difficultyFilter);
    params.set("status", statusFilter);

    const isDefault =
      !query.trim() && !patternFilter && !difficultyFilter && statusFilter === "all_solved";

    try {
      setError(null);
      const res = await fetch(`/api/history?${params.toString()}`, {
        cache: "no-store",
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{
        items?: HistoryItem[];
        patterns?: PatternOption[];
        error?: string;
      }>(res);
      if (!res.ok) {
        setError(data?.error ?? "Failed to load history.");
        return;
      }
      const nextItems = data?.items ?? [];
      setItems(nextItems);
      if (data?.patterns) setPatterns(data.patterns);
      if (isDefault) {
        setCached("history:all_solved", {
          items: nextItems,
          patterns: data?.patterns ?? [],
        });
      }
    } catch {
      setError("Network error while loading history.");
    } finally {
      setLoading(false);
    }
  }, [query, patternFilter, difficultyFilter, statusFilter]);

  useEffect(() => {
    const delay = query.trim() ? 150 : 0;
    const t = setTimeout(loadHistory, delay);
    return () => clearTimeout(t);
  }, [loadHistory, query]);

  const saveNote = async (id: number) => {
    setError(null);
    try {
      const res = await fetch(`/api/problems/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: draftNote }),
      });
      if (redirectIfUnauthorized(res)) return;
      if (!res.ok) {
        const data = await readJsonSafe<{ error?: string }>(res);
        setError(data?.error ?? "Failed to save note.");
        return;
      }
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, notes: draftNote } : item))
      );
      invalidateCached("history");
      setEditingId(null);
      setSavedId(id);
      setTimeout(() => setSavedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      setError("Network error while saving note.");
    }
  };

  const resetProblem = async (id: number) => {
    setError(null);
    try {
      const res = await fetch(`/api/problems/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "unsolved" }),
      });
      if (redirectIfUnauthorized(res)) return;
      if (!res.ok) {
        const data = await readJsonSafe<{ error?: string }>(res);
        setError(data?.error ?? "Failed to re-queue problem.");
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      invalidateCached();
    } catch {
      setError("Network error while updating problem.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Solved History
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Every problem you&apos;ve completed or imported — with revealed patterns, time spent, and personal notes.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, #, or pattern..."
            className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
          />
        </div>

        <select
          value={patternFilter}
          onChange={(e) => setPatternFilter(e.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
        >
          <option value="">All patterns</option>
          {patterns.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
          >
            <option value="">All diff</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
          >
            <option value="all_solved">All done</option>
            <option value="solved">New</option>
            <option value="prior_solved">Prior</option>
          </select>
        </div>
      </div>

      {/* Results */}
      <section className="rounded-2xl border border-line bg-surface">
        {loading ? (
          <div className="p-8 text-center text-sm text-ink-dim">Loading history...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-ink">No solved problems match yet.</p>
            <p className="mt-1 text-xs text-ink-dim">
              Draw a card on Practice, sync your LeetCode account, or mark prior problems in Pool.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {items.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <div key={item.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-amber-300"
                      >
                        <span className="font-mono text-xs text-ink-dim">
                          #{item.leetcodeId}
                        </span>
                        <span>{item.title}</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-dim">
                        <span>
                          {item.status === "prior_solved"
                            ? "Imported prior solve"
                            : `Solved ${formatRelativeTime(item.solvedAt)}`}
                        </span>
                        {item.solvedVia === "leetcode_sync" && (
                          <span className="text-emerald-400">· LeetCode Sync</span>
                        )}
                        {item.timeSpentSec ? (
                          <span>· {formatDuration(item.timeSpentSec)}</span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-elevated px-2.5 py-0.5 text-[11px] font-medium text-ink-muted ring-1 ring-line">
                        {item.patternName}
                      </span>
                      <DifficultyBadge difficulty={item.difficulty} />
                    </div>
                  </div>

                  {/* Notes area */}
                  {isEditing ? (
                    <div className="space-y-2 rounded-xl border border-line bg-canvas p-3">
                      <textarea
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                        rows={3}
                        placeholder="Approach, complexity, edge cases..."
                        className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setEditingId(null)}
                          className="rounded-lg px-2.5 py-1 text-xs text-ink-muted hover:text-ink"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => saveNote(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                        >
                          <Save className="h-3 w-3" />
                          Save note
                        </button>
                      </div>
                    </div>
                  ) : (
                    item.notes && (
                      <p className="rounded-lg bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-muted whitespace-pre-wrap">
                        {item.notes}
                      </p>
                    )
                  )}

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-ink-dim">
                    <button
                      onClick={() => {
                        setEditingId(item.id);
                        setDraftNote(item.notes ?? "");
                      }}
                      className="inline-flex items-center gap-1 transition hover:text-ink"
                    >
                      <FileText className="h-3 w-3" />
                      <span>{item.notes ? "Edit note" : "Add note"}</span>
                    </button>

                    {savedId === item.id && (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Check className="h-3 w-3" />
                        Saved
                      </span>
                    )}

                    <button
                      onClick={() => resetProblem(item.id)}
                      className="inline-flex items-center gap-1 transition hover:text-rose-300"
                      title="Marks as unsolved so it can appear again in future decks"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Re-queue</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
