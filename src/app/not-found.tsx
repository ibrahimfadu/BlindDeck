import Link from "next/link";
import { Home, EyeOff } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
        <EyeOff className="h-6 w-6" />
      </div>
      <h1 className="mt-4 font-mono text-3xl font-semibold text-ink">404</h1>
      <p className="mt-2 text-sm text-ink-muted">
        This page doesn&apos;t exist — let&apos;s get you back to your deck.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
      >
        <Home className="h-4 w-4" />
        Back to Practice
      </Link>
    </div>
  );
}
