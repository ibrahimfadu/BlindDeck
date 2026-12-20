"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  EyeOff,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  X,
} from "lucide-react";
import { readJsonSafe } from "@/lib/safeFetch";

const DEMO_NOTICE_KEY = "blinddeck_demo_notice_seen";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await readJsonSafe<{ error?: string }>(res);
      if (!res.ok) {
        setError(data?.error ?? "Something went wrong.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(false);
    }
  };

  const enterDemo = async () => {
    setDemoLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await readJsonSafe<{ error?: string }>(res);
      if (!res.ok) {
        setError(data?.error ?? "Could not launch demo mode.");
        setShowDemoModal(false);
        return;
      }
      try {
        window.localStorage.setItem(DEMO_NOTICE_KEY, "1");
      } catch {
        // Ignore storage errors in strict privacy browsers
      }
      setShowDemoModal(false);
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while launching demo mode.");
      setShowDemoModal(false);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleDemoClick = () => {
    setError(null);
    let alreadySeen = false;
    try {
      alreadySeen = window.localStorage.getItem(DEMO_NOTICE_KEY) === "1";
    } catch {
      alreadySeen = false;
    }

    if (alreadySeen) {
      enterDemo();
    } else {
      setShowDemoModal(true);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center">
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
            <EyeOff className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink">
            BlindDeck
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Your private, pattern-balanced NeetCode 150 &amp; Striver SDE deck — synced across laptop and mobile.
          </p>
        </div>

        {/* Mode toggle */}
        <div className="mt-6 grid grid-cols-2 rounded-xl border border-line bg-canvas p-1">
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded-lg py-2 text-xs font-medium transition ${
              mode === "register"
                ? "bg-elevated text-ink ring-1 ring-line"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-lg py-2 text-xs font-medium transition ${
              mode === "login"
                ? "bg-elevated text-ink ring-1 ring-line"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted">
              Username
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. alex"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted">
              Password
            </label>
            <input
              type="password"
              required
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "At least 6 characters" : "Your password"}
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || demoLoading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
          >
            <span>
              {loading
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Divider + Instant Demo Mode */}
        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-ink-dim">
          <span className="h-px flex-1 bg-line" />
          <span>or</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <button
          type="button"
          onClick={handleDemoClick}
          disabled={loading || demoLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-elevated px-4 py-2.5 text-sm font-medium text-ink transition hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-200 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4 text-amber-400" />
          <span>{demoLoading ? "Launching Demo..." : "Try Live Demo (no signup)"}</span>
        </button>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-ink-dim">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/80" />
          <span>Each account gets its own isolated deck &amp; LeetCode sync.</span>
        </p>
      </div>

      {/* First-Time Demo Warning Popup */}
      {showDemoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl animate-pop">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="demo-modal-title"
                    className="text-base font-semibold text-ink"
                  >
                    You&apos;re entering Demo Mode
                  </h2>
                  <p className="text-xs text-ink-dim">
                    No signup needed — instant preview
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="rounded-lg p-1 text-ink-dim hover:bg-elevated hover:text-ink"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-ink-muted">
              <p>
                Feel free to draw blind cards, switch between{" "}
                <span className="text-ink font-medium">NeetCode 150</span>,{" "}
                <span className="text-ink font-medium">Striver SDE</span>,{" "}
                <span className="text-ink font-medium">Blind 75</span> &amp;{" "}
                <span className="text-ink font-medium">Grind 75</span>, drill patterns, and reveal answers.
              </p>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-amber-200/90">
                <strong>Heads up:</strong> Your demo progress is temporary and{" "}
                <strong>will not be saved permanently</strong>. It stays only in your browser session for up to 24 hours. LeetCode sync and AI Hints require a free account.
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowDemoModal(false);
                  setMode("register");
                }}
                className="rounded-xl border border-line bg-canvas px-4 py-2 text-xs font-medium text-ink-muted transition hover:text-ink"
              >
                Create Free Account
              </button>
              <button
                type="button"
                onClick={enterDemo}
                disabled={demoLoading}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{demoLoading ? "Starting..." : "I Understand — Start Demo"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
