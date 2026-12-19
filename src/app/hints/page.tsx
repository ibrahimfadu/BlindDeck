"use client";

import { useEffect, useMemo, useState } from "react";
import { Lightbulb, Search, ExternalLink, Sparkles } from "lucide-react";
import { ProgressiveHintsPanel } from "@/components/ProgressiveHintsPanel";
import { getCached, setCached } from "@/lib/clientCache";
import { readJsonSafe, redirectIfUnauthorized } from "@/lib/safeFetch";

interface CatalogProblem {
  leetcodeId: number;
  title: string;
  url: string;
}

interface HintsMeta {
  configured: boolean;
  provider: string | null;
  problems: CatalogProblem[];
}

export default function HintsPage() {
  const initial = getCached<HintsMeta>("hints:meta");
  const [meta, setMeta] = useState<HintsMeta | null>(() => initial);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<CatalogProblem | null>(null);
  const [customId, setCustomId] = useState("");
  const [customTitle, setCustomTitle] = useState("");

  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/hints", { cache: "no-store" })
      .then(async (r) => {
        if (redirectIfUnauthorized(r)) return;
        const data = await readJsonSafe<HintsMeta & { error?: string }>(r);
        if (!r.ok || !data) {
          setLoadError(data?.error ?? "Failed to load problem list for hints.");
          return;
        }
        setMeta(data);
        setCached("hints:meta", data);
      })
      .catch(() => {
        setLoadError("Network error while loading problem list.");
      });
  }, []);

  const matches = useMemo(() => {
    const list = meta?.problems ?? [];
    const q = search.trim().toLowerCase().replace(/^#/, "");
    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (p) =>
          String(p.leetcodeId).startsWith(q) ||
          String(p.leetcodeId) === q ||
          p.title.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [meta, search]);

  const handleUseCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const id = Number(customId.trim());
    if (!Number.isInteger(id) || id <= 0) return;
    const found = meta?.problems.find((p) => p.leetcodeId === id);
    if (found) {
      setSelected(found);
      return;
    }
    if (!customTitle.trim()) return;
    setSelected({
      leetcodeId: id,
      title: customTitle.trim(),
      url: `https://leetcode.com/problemset/?search=${id}`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-500/25">
            <Sparkles className="h-3 w-3" />
            AI Progressive Hint Coach
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
            Step-by-Step Hints
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Pick any LeetCode number and unlock hints one at a time — from a gentle nudge to pseudocode, without jumping straight to the answer.
          </p>
        </div>

        {meta?.provider && (
          <span className="self-start rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] text-ink-dim sm:self-auto">
            Provider: {meta.provider}
          </span>
        )}
      </div>

      {/* Problem Selector */}
      {loadError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {loadError}
        </div>
      )}

      <section className="rounded-2xl border border-line bg-surface p-5 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type a LeetCode number (e.g. 42, 200, 322) or title..."
            className="w-full rounded-xl border border-line bg-canvas py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
          />
        </div>

        {matches.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {matches.map((prob) => {
              const active = selected?.leetcodeId === prob.leetcodeId;
              return (
                <button
                  key={prob.leetcodeId}
                  type="button"
                  onClick={() => setSelected(prob)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    active
                      ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                      : "border-line bg-canvas text-ink-muted hover:border-slate-600 hover:text-ink"
                  }`}
                >
                  <span className="shrink-0 font-mono text-ink-dim">
                    #{prob.leetcodeId}
                  </span>
                  <span className="truncate font-medium">{prob.title}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Custom problem number outside built-in sheets */}
        <form
          onSubmit={handleUseCustom}
          className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center"
        >
          <span className="shrink-0 text-xs text-ink-dim">
            Not listed?
          </span>
          <input
            type="number"
            min={1}
            max={10000}
            value={customId}
            onChange={(e) => setCustomId(e.target.value)}
            placeholder="LC #"
            className="w-full rounded-lg border border-line bg-canvas px-3 py-1.5 font-mono text-xs text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none sm:w-24"
          />
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Problem title (e.g. Trapping Rain Water II)"
            className="flex-1 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!customId.trim()}
            className="shrink-0 rounded-lg bg-elevated px-3.5 py-1.5 text-xs font-medium text-ink ring-1 ring-line transition hover:border-slate-600 disabled:opacity-40"
          >
            Load Problem
          </button>
        </form>
      </section>

      {/* Active Progressive Hints Card */}
      {selected ? (
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
            <div>
              <p className="font-mono text-xs text-ink-dim">
                LeetCode #{selected.leetcodeId}
              </p>
              <h2 className="mt-0.5 text-xl font-semibold text-ink">
                {selected.title}
              </h2>
            </div>
            <a
              href={selected.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink-muted transition hover:text-amber-300"
            >
              <span>Open on LeetCode</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <ProgressiveHintsPanel
            leetcodeId={selected.leetcodeId}
            title={selected.title}
          />
        </section>
      ) : (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface/60 py-12 text-center">
          <Lightbulb className="h-7 w-7 text-amber-400/70" />
          <p className="mt-3 text-sm font-medium text-ink">
            Select a problem above to unlock Hint 1
          </p>
          <p className="mt-1 max-w-sm text-xs text-ink-dim">
            All 219 problems from NeetCode 150, Striver SDE, Blind 75, and Grind 75 are ready — plus you can type any custom LeetCode number.
          </p>
        </div>
      )}
    </div>
  );
}
