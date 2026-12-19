/**
 * Formats a Date as YYYY-MM-DD in local server time.
 */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns the Monday–Sunday range for the week containing `refDate`.
 */
export function getWeekRange(refDate: Date = new Date()): {
  weekStart: string;
  weekEnd: string;
  startDate: Date;
  endDate: Date;
  label: string;
  daysRemaining: number;
  isCurrentWeek: boolean;
} {
  const d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const startDate = new Date(d);
  startDate.setDate(d.getDate() + diffToMonday);
  startDate.setHours(0, 0, 0, 0);

  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 6);
  endDate.setHours(23, 59, 59, 999);

  const weekStart = toDateKey(startDate);
  const weekEnd = toDateKey(endDate);

  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
  const label = `${fmt.format(startDate)} – ${fmt.format(endDate)}`;

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endMidnight = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  const diffDays = Math.ceil((endMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.max(0, diffDays + 1); // inclusive of today

  const currentRange = toDateKey(
    (() => {
      const n = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const nd = n.getDay();
      n.setDate(n.getDate() + (nd === 0 ? -6 : 1 - nd));
      return n;
    })()
  );

  return {
    weekStart,
    weekEnd,
    startDate,
    endDate,
    label,
    daysRemaining,
    isCurrentWeek: weekStart === currentRange,
  };
}

export function formatWeekLabel(weekStart: string, weekEnd: string): string {
  const [sy, sm, sd] = weekStart.split("-").map(Number);
  const [ey, em, ed] = weekEnd.split("-").map(Number);
  const s = new Date(sy, sm - 1, sd);
  const e = new Date(ey, em - 1, ed);
  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
  return `${fmt.format(s)} – ${fmt.format(e)}`;
}

export function isWeekPast(weekEnd: string): boolean {
  const [ey, em, ed] = weekEnd.split("-").map(Number);
  const end = new Date(ey, em - 1, ed, 23, 59, 59, 999);
  return new Date() > end;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, "0")}s`;
  return `${secs}s`;
}

export function formatRelativeTime(iso: string | Date | null | undefined): string {
  if (!iso) return "Never";
  const date = typeof iso === "string" ? new Date(iso) : iso;
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  return days === 1 ? "yesterday" : `${days}d ago`;
}
