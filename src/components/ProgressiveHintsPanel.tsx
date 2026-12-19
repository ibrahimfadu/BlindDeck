"use client";

import { useEffect, useState } from "react";
import {
  Lightbulb,
  Sparkles,
  AlertCircle,
  Loader2,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

import { readJsonSafe, redirectIfUnauthorized } from "@/lib/safeFetch";

interface HintEntry {
  level: 1 | 2 | 3 | 4;
  label: string;
  hint: string;
  provider: string;
  cached?: boolean;
}

const STEP_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: "Nudge",
  2: "Mental Model",
  3: "Strategy & Pattern",
  4: "Pseudocode & Edge Cases",
};

const STEP_STYLES: Record<1 | 2 | 3 | 4, string> = {
  1: "border-emerald-500/25 bg-emerald-500/[0.05]",
  2: "border-sky-500/25 bg-sky-500/[0.05]",
  3: "border-amber-500/25 bg-amber-500/[0.05]",
  4: "border-indigo-500/25 bg-indigo-500/[0.05]",
};

export function ProgressiveHintsPanel({
  leetcodeId,
  title,
  compact = false,
}: {
  leetcodeId: number;
  title: string;
  compact?: boolean;
}) {
  const [hints, setHints] = useState<HintEntry[]>([]);
  const [loadingLevel, setLoadingLevel] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);

  useEffect(() => {
    setHints([]);
    setError(null);
    setNotConfigured(false);
    setLoadingLevel(null);
  }, [leetcodeId, title]);

  const nextLevel = (hints.length + 1) as 1 | 2 | 3 | 4;
  const hasMore = hints.length < 4;

  const requestHint = async (level: 1 | 2 | 3 | 4) => {
    setLoadingLevel(level);
    setError(null);
    try {
      const res = await fetch("/api/hints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leetcodeId,
          title,
          level,
          previousHints: hints.map((h) => h.hint),
        }),
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{
        level?: 1 | 2 | 3 | 4;
        label?: string;
        hint?: string;
        provider?: string;
        cached?: boolean;
        notConfigured?: boolean;
        error?: string;
      }>(res);
      if (!res.ok || !data?.hint || !data?.level) {
        if (data?.notConfigured) setNotConfigured(true);
        setError(data?.error ?? "Failed to fetch hint.");
        return;
      }
      setHints((prev) => [
        ...prev,
        {
          level: data.level!,
          label: data.label ?? STEP_LABELS[level],
          hint: data.hint!,
          provider: data.provider ?? "ai",
          cached: data.cached,
        },
      ]);
    } catch {
      setError("Network error while loading hint.");
    } finally {
      setLoadingLevel(null);
    }
  };

  return (
    <div
      className={`space-y-4 ${
        compact ? "rounded-xl border border-line bg-canvas p-4 animate-pop" : ""
      }`}
    >
      {/* Header & progress dots */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-semibold text-ink">
            Progressive Hints · #{leetcodeId}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {([1, 2, 3, 4] as const).map((lvl) => {
            const done = hints.some((h) => h.level === lvl);
            return (
              <span
                key={lvl}
                title={`Hint ${lvl}: ${STEP_LABELS[lvl]}`}
                className={`h-2 w-6 rounded-full transition ${
                  done ? "bg-amber-400" : "bg-elevated ring-1 ring-line"
                }`}
              />
            );
          })}
          {hints.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setHints([]);
                setError(null);
              }}
              className="ml-1.5 rounded p-1 text-ink-dim hover:bg-elevated hover:text-ink"
              title="Clear hints"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Revealed hints */}
      {hints.length > 0 && (
        <div className="space-y-2.5">
          {hints.map((entry) => (
            <div
              key={entry.level}
              className={`rounded-xl border p-3.5 animate-pop ${STEP_STYLES[entry.level]}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Hint {entry.level} · {entry.label}
                </span>
                <span className="font-mono text-[10px] text-ink-dim">
                  {entry.provider}
                  {entry.cached ? " · cached" : ""}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink/95">
                {entry.hint}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Setup notice when no AI API key is configured */}
      {notConfigured && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4 text-xs leading-relaxed text-amber-200/90 space-y-2">
          <p className="font-semibold text-amber-300">
            Enable Free AI Hints (1-minute setup)
          </p>
          <p>
            Add <strong>one</strong> free API key in Vercel → Settings → Environment Variables, then redeploy:
          </p>
          <ul className="list-disc space-y-1 pl-4 text-amber-100/80">
            <li>
              <code className="font-mono">GROQ_API_KEY</code> — free at{" "}
              <a
                href="https://console.groq.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono underline hover:text-amber-200"
              >
                console.groq.com
              </a>{" "}
              <em>(fastest, Llama 3.3 70B)</em>
            </li>
            <li>
              <code className="font-mono">GEMINI_API_KEY</code> — free at{" "}
              <a
                href="https://aistudio.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono underline hover:text-amber-200"
              >
                aistudio.google.com
              </a>{" "}
              <em>(Gemini 2.5 / 2.0 Flash)</em>
            </li>
          </ul>
          <p className="text-[11px] text-amber-200/70">
            Tip: Make sure the variable is enabled for <strong>Production</strong> in Vercel and click <strong>Redeploy</strong> after saving (env vars don&apos;t apply to old deployments).
          </p>
        </div>
      )}

      {error && !notConfigured && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Next hint action */}
      {hasMore ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-ink-dim">
            {nextLevel === 1
              ? "Hint 1 won't reveal the pattern or code."
              : nextLevel === 2
              ? "Hint 2 shares the mental model & invariant."
              : nextLevel === 3
              ? "Hint 3 reveals the pattern, steps & complexity."
              : "Hint 4 shows concise pseudocode & edge cases."}
          </p>
          <button
            type="button"
            disabled={loadingLevel !== null}
            onClick={() => requestHint(nextLevel)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
          >
            {loadingLevel !== null ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Thinking...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {hints.length === 0
                    ? "Get Hint 1 (Nudge)"
                    : `Next: Hint ${nextLevel} (${STEP_LABELS[nextLevel]})`}
                </span>
                <ChevronRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-ink-dim">
          All 4 progressive hints revealed — now try coding it yourself!
        </p>
      )}
    </div>
  );
}
