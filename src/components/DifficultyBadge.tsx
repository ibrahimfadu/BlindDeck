import { Lock } from "lucide-react";

export function DifficultyBadge({
  difficulty,
  hidden = false,
}: {
  difficulty: string | null;
  hidden?: boolean;
}) {
  if (hidden || !difficulty) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2.5 py-0.5 text-[11px] font-medium text-ink-dim ring-1 ring-line">
        <Lock className="h-2.5 w-2.5" />
        Difficulty hidden
      </span>
    );
  }

  const styles =
    difficulty === "Easy"
      ? "bg-emerald-500/10 text-emerald-400 ring-emerald-500/25"
      : difficulty === "Medium"
      ? "bg-amber-500/10 text-amber-400 ring-amber-500/25"
      : "bg-rose-500/10 text-rose-400 ring-rose-500/25";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ${styles}`}
    >
      {difficulty}
    </span>
  );
}
