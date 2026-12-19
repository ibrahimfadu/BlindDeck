export default function Loading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="space-y-2">
        <div className="h-3 w-36 rounded bg-surface" />
        <div className="h-7 w-56 rounded-lg bg-surface" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="h-20 rounded-xl border border-line bg-surface" />
        <div className="h-20 rounded-xl border border-line bg-surface" />
        <div className="h-20 rounded-xl border border-line bg-surface" />
        <div className="h-20 rounded-xl border border-line bg-surface" />
      </div>
      <div className="h-56 rounded-2xl border border-line bg-surface" />
    </div>
  );
}
