"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Shuffle,
  CalendarRange,
  History,
  Database,
  Settings,
  EyeOff,
  LogOut,
  Shield,
  Lightbulb,
  AlertTriangle,
} from "lucide-react";
import { invalidateCached } from "@/lib/clientCache";

const NAV_ITEMS = [
  { href: "/", label: "Practice", icon: Shuffle },
  { href: "/hints", label: "Hints", icon: Lightbulb },
  { href: "/weekly", label: "Weekly", icon: CalendarRange },
  { href: "/history", label: "History", icon: History },
  { href: "/pool", label: "Pool", icon: Database },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Navbar({
  username,
  isAdmin = false,
  isDemo = false,
}: {
  username: string | null;
  isAdmin?: boolean;
  isDemo?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    invalidateCached();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  if (pathname === "/login") {
    return null;
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight text-ink transition hover:opacity-90"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <EyeOff className="h-4 w-4" />
            </span>
            <span className="hidden xs:inline sm:inline">BlindDeck</span>
          </Link>

          <nav className="flex items-center gap-0.5 overflow-x-auto sm:gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:text-[13px] ${
                    isActive
                      ? "bg-elevated text-ink ring-1 ring-line"
                      : "text-ink-muted hover:bg-surface hover:text-ink"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isActive ? "text-amber-400" : ""}`} />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
            {isAdmin && !isDemo && (
              <Link
                href="/admin"
                prefetch={true}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:px-3 sm:text-[13px] ${
                  pathname.startsWith("/admin")
                    ? "bg-elevated text-ink ring-1 ring-line"
                    : "text-ink-muted hover:bg-surface hover:text-ink"
                }`}
                title="Admin users panel"
              >
                <Shield
                  className={`h-3.5 w-3.5 ${
                    pathname.startsWith("/admin") ? "text-amber-400" : ""
                  }`}
                />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}
          </nav>

          {username && (
            <div className="flex shrink-0 items-center gap-1.5">
              {isDemo ? (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300 ring-1 ring-amber-500/30">
                  Demo
                </span>
              ) : (
                <span className="hidden font-mono text-[11px] text-ink-dim md:inline">
                  @{username}
                </span>
              )}
              <button
                onClick={handleLogout}
                title={isDemo ? "Exit Demo Mode" : `Sign out (@${username})`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-dim transition hover:bg-surface hover:text-rose-300"
                aria-label={isDemo ? "Exit Demo Mode" : "Sign out"}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </header>

      {isDemo && (
        <div className="border-b border-amber-500/20 bg-amber-500/[0.06]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-amber-200/90 sm:px-6 lg:px-8">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                <strong>Demo Mode:</strong> Your progress is temporary and will not be saved permanently.
              </span>
            </span>
            <button
              onClick={handleLogout}
              className="rounded-md bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-300 ring-1 ring-amber-500/35 transition hover:bg-amber-500/30"
            >
              Create Free Account
            </button>
          </div>
        </div>
      )}
    </>
  );
}
