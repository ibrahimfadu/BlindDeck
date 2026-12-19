"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  Lock,
  Search,
  Upload,
  RotateCcw,
  Layers,
} from "lucide-react";
import { DifficultyBadge } from "@/components/DifficultyBadge";
import { getCached, setCached, invalidateCached } from "@/lib/clientCache";
import { readJsonSafe, redirectIfUnauthorized } from "@/lib/safeFetch";

interface PoolItem {
  id: number;
  leetcodeId: number;
  title: string;
  titleSlug: string;
  url: string;
  difficulty: string;
  status: string;
  sheetSlugs: string[];
  patternName: string | null;
  patternMasked: boolean;
}

interface PoolCounts {
  total: number;
  unsolved: number;
  solved: number;
  priorSolved: number;
}

interface SheetCount {
  slug: string;
  name: string;
  total: number;
  done: number;
}

interface PatternOpt {
  slug: string;
  name: string;
}

const SHEET_BADGE: Record<string, string> = {
  "neetcode-150": "NC150",
  "striver-sde": "Striver",
  "blind-75": "B75",
  "grind-75": "G75",
};

interface PoolCachePayload {
  items: PoolItem[];
  counts: PoolCounts;
  sheets: SheetCount[];
  patterns: PatternOpt[];
}

export default function PoolPage() {
  const initialCache = getCached<PoolCachePayload>("pool:default");
  const [items, setItems] = useState<PoolItem[]>(() => initialCache?.items ?? []);
  const [counts, setCounts] = useState<PoolCounts>(
    () =>
      initialCache?.counts ?? {
        total: 0,
        unsolved: 0,
        solved: 0,
        priorSolved: 0,
      }
  );
  const [sheets, setSheets] = useState<SheetCount[]>(() => initialCache?.sheets ?? []);
  const [patterns, setPatterns] = useState<PatternOpt[]>(
    () => initialCache?.patterns ?? []
  );
  const [loading, setLoading] = useState(() => !initialCache);
  const [revealPatterns, setRevealPatterns] = useState(false);
  const [query, setQuery] = useState("");
  const [sheetFilter, setSheetFilter] = useState("all");
  const [patternFilter, setPatternFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");

  // Bulk prior-solved import
  const [showBulk, setShowBulk] = useState(false);
  const [bulkInput, setBulkInput] = useState("");
  const [bulkResult, setBulkResult] = useState<string | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPool = useCallback(async () => {
    const params = new URLSearchParams();
    params.set("revealPatterns", String(revealPatterns));
    if (query.trim()) params.set("q", query.trim());
    params.set("sheet", sheetFilter);
    if (revealPatterns && patternFilter !== "all") {
      params.set("pattern", patternFilter);
    }
    params.set("status", statusFilter);
    params.set("difficulty", difficultyFilter);

    try {
      setError(null);
      const res = await fetch(`/api/problems?${params.toString()}`, {
        cache: "no-store",
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<PoolCachePayload & { error?: string }>(res);
      if (!res.ok || !data) {
        setError(data?.error ?? "Failed to load problem pool.");
        return;
      }
      setItems(data.items ?? []);
      if (data.counts) setCounts(data.counts);
      if (data.sheets) setSheets(data.sheets);
      if (data.patterns) setPatterns(data.patterns);
      const isDefault =
        !revealPatterns &&
        !query.trim() &&
        sheetFilter === "all" &&
        statusFilter === "all" &&
        difficultyFilter === "all";
      if (isDefault) {
        setCached<PoolCachePayload>("pool:default", {
          items: data.items ?? [],
          counts: data.counts,
          sheets: data.sheets ?? [],
          patterns: data.patterns ?? [],
        });
      }
    } catch {
      setError("Network error while loading problem pool.");
    } finally {
      setLoading(false);
    }
  }, [revealPatterns, query, sheetFilter, patternFilter, statusFilter, difficultyFilter]);

  useEffect(() => {
    const delay = query.trim() ? 140 : 0;
    const t = setTimeout(loadPool, delay);
    return () => clearTimeout(t);
  }, [loadPool, query]);

  const setStatus = async (id: number, status: "unsolved" | "prior_solved") => {
    setError(null);
    try {
      const res = await fetch(`/api/problems/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (redirectIfUnauthorized(res)) return;
      if (!res.ok) {
        const data = await readJsonSafe<{ error?: string }>(res);
        setError(data?.error ?? "Failed to update problem status.");
        return;
      }
      invalidateCached();
      await loadPool();
    } catch {
      setError("Network error while updating problem.");
    }
  };

  const handleBulkImport = async () => {
    if (!bulkInput.trim()) return;
    setBulkLoading(true);
    setBulkResult(null);
    setError(null);
    try {
      const res = await fetch("/api/problems/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: bulkInput }),
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{
        matchedCount?: number;
        newlyMarkedCount?: number;
        alreadySolvedCount?: number;
        error?: string;
      }>(res);
      if (!res.ok || !data) throw new Error(data?.error ?? "Import failed.");
      setBulkResult(
        `Matched ${data.matchedCount ?? 0} problems — marked ${data.newlyMarkedCount ?? 0} new as already solved (${data.alreadySolvedCount ?? 0} were already done).`
      );
      setBulkInput("");
      invalidateCached();
      await loadPool();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Problem Sheets &amp; Pool
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Browse NeetCode 150, Striver SDE, Blind 75, and Grind 75 — solving a problem once updates every sheet it belongs to.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowBulk((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-elevated"
          >
            <Upload className="h-3.5 w-3.5 text-amber-400" />
            <span>Bulk import prior</span>
          </button>

          <button
            onClick={() => {
              setRevealPatterns((v) => {
                if (v) setPatternFilter("all");
                return !v;
              });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              revealPatterns
                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                : "border-line bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            {revealPatterns ? (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>Patterns visible</span>
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                <span>Blind guard ON</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Sheet Filter Pills */}
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="mr-1 inline-flex shrink-0 items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-ink-dim">
          <Layers className="h-3.5 w-3.5 text-amber-400" />
          Sheets
        </span>
        <button
          onClick={() => setSheetFilter("all")}
          className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            sheetFilter === "all"
              ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
              : "border-line bg-surface text-ink-muted hover:text-ink"
          }`}
        >
          All Sheets
        </button>
        {sheets.map((s) => (
          <button
            key={s.slug}
            onClick={() => setSheetFilter(s.slug)}
            className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              sheetFilter === s.slug
                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                : "border-line bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            <span>{s.name}</span>
            <span className="ml-1.5 font-mono text-[10px] opacity-75">
              {s.done}/{s.total}
            </span>
          </button>
        ))}
      </div>

      {/* Bulk import panel */}
      {showBulk && (
        <section className="rounded-2xl border border-line bg-surface p-5 space-y-3 animate-pop">
          <h2 className="text-sm font-semibold text-ink">
            Bulk-mark previously solved problems
          </h2>
          <p className="text-xs text-ink-dim">
            Paste LeetCode problem numbers (e.g. <code className="font-mono text-ink-muted">1, 20, 217, 242</code>), slugs, or full problem URLs separated by spaces, commas, or newlines.
          </p>
          <textarea
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            rows={3}
            placeholder="1, 20, 121, 217, https://leetcode.com/problems/two-sum/"
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            {bulkResult ? (
              <p className="text-xs text-emerald-300">{bulkResult}</p>
            ) : (
              <span />
            )}
            <button
              onClick={handleBulkImport}
              disabled={bulkLoading || !bulkInput.trim()}
              className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {bulkLoading ? "Importing..." : "Mark as Already Solved"}
            </button>
          </div>
        </section>
      )}

      {/* Counts strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "In View", val: counts.total, color: "text-ink" },
          { label: "Unsolved", val: counts.unsolved, color: "text-amber-300" },
          { label: "Solved Here", val: counts.solved, color: "text-emerald-400" },
          { label: "Prior Solved", val: counts.priorSolved, color: "text-sky-300" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[11px] uppercase tracking-wider text-ink-dim">
              {stat.label}
            </p>
            <p className={`mt-1 font-mono text-xl font-semibold ${stat.color}`}>
              {stat.val}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
        <div className={`relative ${revealPatterns ? "sm:col-span-1" : "sm:col-span-2"}`}>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              revealPatterns
                ? "Search title, #, pattern..."
                : "Search title or #..."
            }
            className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
          />
        </div>

        {revealPatterns && (
          <select
            value={patternFilter}
            onChange={(e) => setPatternFilter(e.target.value)}
            className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
          >
            <option value="all">All patterns</option>
            {patterns.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
        >
          <option value="all">All status</option>
          <option value="unsolved">Unsolved only</option>
          <option value="solved">Solved here</option>
          <option value="prior_solved">Prior solved</option>
        </select>

        <select
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-amber-500/50 focus:outline-none"
        >
          <option value="all">All difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
      </div>

      {/* Table */}
      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        {loading ? (
          <div className="p-8 text-center text-sm text-ink-dim">Loading pool...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-dim">No matching problems.</div>
        ) : (
          <div className="divide-y divide-line">
            {items.map((item) => {
              const isDone = item.status === "solved" || item.status === "prior_solved";
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="w-10 shrink-0 font-mono text-xs text-ink-dim">
                      #{item.leetcodeId}
                    </span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex min-w-0 items-center gap-1.5 text-sm font-medium hover:text-amber-300 ${
                        isDone ? "text-ink-muted" : "text-ink"
                      }`}
                    >
                      <span className="truncate">{item.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-50" />
                    </a>
                    <div className="hidden items-center gap-1 md:flex">
                      {item.sheetSlugs.map((slug) => (
                        <span
                          key={slug}
                          className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[9px] text-ink-dim ring-1 ring-line"
                        >
                          {SHEET_BADGE[slug] ?? slug}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {item.patternMasked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-0.5 text-[11px] text-ink-dim ring-1 ring-line">
                        <Lock className="h-2.5 w-2.5" />
                        Hidden
                      </span>
                    ) : (
                      <span className="rounded-full bg-elevated px-2.5 py-0.5 text-[11px] text-ink-muted ring-1 ring-line">
                        {item.patternName}
                      </span>
                    )}

                    <DifficultyBadge difficulty={item.difficulty} />

                    {isDone ? (
                      <button
                        onClick={() => setStatus(item.id, "unsolved")}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition hover:border-rose-500/30 hover:bg-rose-500/15 hover:text-rose-300"
                        title="Click to reset back to unsolved"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{item.status === "prior_solved" ? "Prior" : "Solved"}</span>
                        <RotateCcw className="ml-0.5 h-2.5 w-2.5 opacity-60" />
                      </button>
                    ) : (
                      <button
                        onClick={() => setStatus(item.id, "prior_solved")}
                        className="rounded-lg border border-line bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-muted transition hover:border-slate-600 hover:text-ink"
                      >
                        Mark prior
                      </button>
                    )}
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
