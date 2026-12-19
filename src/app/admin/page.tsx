"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Shield,
  Users,
  CheckCircle2,
  Link2,
  Activity,
  ExternalLink,
  RefreshCw,
  Trash2,
  Search,
  AlertCircle,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/dates";
import { readJsonSafe, redirectIfUnauthorized } from "@/lib/safeFetch";

interface AdminUserRow {
  id: string;
  username: string;
  isSelf: boolean;
  createdAt: string;
  leetcodeUsername: string | null;
  lcTotalSolved: number | null;
  lcEasySolved: number | null;
  lcMediumSolved: number | null;
  lcHardSolved: number | null;
  lastSyncedAt: string | null;
  solvedCount: number;
  priorSolvedCount: number;
  weekCompleted: number;
  weekBonus: number;
  weekTarget: number;
  lastSolvedAt: string | null;
}

interface Summary {
  totalUsers: number;
  linkedLeetCode: number;
  totalSolvedHere: number;
  activeThisWeek: number;
}

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalUsers: 0,
    linkedLeetCode: 0,
    totalSolvedHere: 0,
    activeThisWeek: 0,
  });
  const [adminRule, setAdminRule] = useState<"env" | "first_user">("first_user");
  const [currentAdmin, setCurrentAdmin] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{
        users?: AdminUserRow[];
        summary?: Summary;
        adminRule?: "env" | "first_user";
        currentAdmin?: string;
        error?: string;
      }>(res);
      if (!res.ok || !data?.summary) {
        setError(data?.error ?? "Access denied.");
        return;
      }
      setUsers(data.users ?? []);
      setSummary(data.summary);
      if (data.adminRule) setAdminRule(data.adminRule);
      if (data.currentAdmin) setCurrentAdmin(data.currentAdmin);
    } catch {
      setError("Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleDelete = async (user: AdminUserRow) => {
    if (
      !window.confirm(
        `Delete @${user.username} and all their BlindDeck progress? This cannot be undone.`
      )
    ) {
      return;
    }
    setDeletingId(user.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
      });
      if (redirectIfUnauthorized(res)) return;
      const data = await readJsonSafe<{ error?: string }>(res);
      if (!res.ok) {
        setError(data?.error ?? "Could not delete user.");
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setSummary((prev) => ({
        ...prev,
        totalUsers: Math.max(0, prev.totalUsers - 1),
      }));
    } catch {
      setError("Network error while deleting user.");
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = query.trim()
    ? users.filter((u) => {
        const q = query.trim().toLowerCase();
        return (
          u.username.toLowerCase().includes(q) ||
          (u.leetcodeUsername?.toLowerCase().includes(q) ?? false)
        );
      })
    : users;

  if (error && users.length === 0) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
        <AlertCircle className="mx-auto h-6 w-6 text-rose-400" />
        <h1 className="mt-3 text-lg font-semibold text-ink">Admin Only</h1>
        <p className="mt-1 text-sm text-rose-200/80">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-500/25">
            <Shield className="h-3 w-3" />
            Private Admin View
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
            Users &amp; Activity
          </h1>
          <p className="mt-1 text-xs text-ink-dim">
            {adminRule === "env"
              ? `Locked via ADMIN_USERNAME (signed in as @${currentAdmin}).`
              : `Auto-locked to the first account (@${currentAdmin}). Set ADMIN_USERNAME in Vercel to customize.`}
          </p>
        </div>

        <button
          onClick={loadUsers}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-elevated disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-amber-400 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-dim">
            <Users className="h-3.5 w-3.5" />
            <span>Total Users</span>
          </div>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {summary.totalUsers}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-dim">
            <Link2 className="h-3.5 w-3.5" />
            <span>LC Linked</span>
          </div>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-300">
            {summary.linkedLeetCode}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-dim">
            <Activity className="h-3.5 w-3.5" />
            <span>Active Week</span>
          </div>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400">
            {summary.activeThisWeek}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-dim">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Solves Here</span>
          </div>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {summary.totalSolvedHere}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by username or LeetCode handle..."
          className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-dim focus:border-amber-500/50 focus:outline-none"
        />
      </div>

      {/* Users list */}
      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        {loading && users.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-dim">Loading users...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-dim">No matching users found.</div>
        ) : (
          <div className="divide-y divide-line">
            {filtered.map((user) => (
              <div
                key={user.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-ink">
                      @{user.username}
                    </span>
                    {user.isSelf && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300 ring-1 ring-amber-500/30">
                        You
                      </span>
                    )}
                    {user.leetcodeUsername ? (
                      <a
                        href={`https://leetcode.com/u/${encodeURIComponent(user.leetcodeUsername)}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-elevated px-2.5 py-0.5 font-mono text-[11px] text-ink-muted ring-1 ring-line transition hover:text-amber-300"
                      >
                        <span>LC: {user.leetcodeUsername}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-ink-dim">LC not linked</span>
                    )}
                  </div>

                  <p className="text-[11px] text-ink-dim">
                    Joined {new Date(user.createdAt).toLocaleDateString()} · Last solved:{" "}
                    {user.lastSolvedAt ? formatRelativeTime(user.lastSolvedAt) : "never"} · Last sync:{" "}
                    {formatRelativeTime(user.lastSyncedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-3 font-mono text-xs">
                    <div className="rounded-lg bg-canvas px-2.5 py-1 ring-1 ring-line">
                      <span className="text-ink-dim">Week </span>
                      <span className="font-semibold text-ink">
                        {user.weekCompleted}/{user.weekTarget}
                      </span>
                      {user.weekBonus > 0 && (
                        <span className="ml-1 text-indigo-300">+{user.weekBonus}</span>
                      )}
                    </div>

                    <div className="rounded-lg bg-canvas px-2.5 py-1 ring-1 ring-line">
                      <span className="text-emerald-400 font-semibold">{user.solvedCount}</span>
                      <span className="text-ink-dim"> new · </span>
                      <span className="text-sky-300">{user.priorSolvedCount}</span>
                      <span className="text-ink-dim"> prior</span>
                    </div>

                    {user.lcTotalSolved !== null && (
                      <div className="hidden rounded-lg bg-canvas px-2.5 py-1 ring-1 ring-line md:block">
                        <span className="text-ink-dim">LC </span>
                        <span className="text-ink font-semibold">{user.lcTotalSolved}</span>
                        <span className="ml-1 text-[10px] text-ink-dim">
                          ({user.lcEasySolved ?? 0}/{user.lcMediumSolved ?? 0}/{user.lcHardSolved ?? 0})
                        </span>
                      </div>
                    )}
                  </div>

                  {!user.isSelf && (
                    <button
                      onClick={() => handleDelete(user)}
                      disabled={deletingId === user.id}
                      title={`Delete @${user.username}`}
                      className="rounded-lg p-1.5 text-ink-dim transition hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
