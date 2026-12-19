"use client";

import type { MaskedSlot } from "@/lib/types";
import { Check, Sparkles } from "lucide-react";

export function WeeklySlotsStrip({ slots }: { slots: MaskedSlot[] }) {
  const regular = slots.filter((s) => !s.isBonus);
  const bonus = slots.filter((s) => s.isBonus);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {regular.map((slot, idx) => {
        const isDone = slot.status === "completed";
        const isActive = slot.status === "active";

        return (
          <div
            key={slot.slotIndex}
            title={
              isDone
                ? `Slot #${idx + 1} — Pattern covered`
                : isActive
                ? `Slot #${idx + 1} — In progress (pattern hidden)`
                : `Slot #${idx + 1} — Hidden pattern`
            }
            className={`flex h-6 w-6 items-center justify-center rounded-md border text-[10px] font-mono transition ${
              isDone
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                : isActive
                ? "border-amber-400/70 bg-amber-500/15 text-amber-300 shadow-[0_0_0_2px_rgba(245,158,11,0.18)]"
                : "border-line bg-canvas text-ink-dim"
            }`}
          >
            {isDone ? (
              <Check className="h-3 w-3 stroke-[2.5]" />
            ) : isActive ? (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
            ) : (
              <span>?</span>
            )}
          </div>
        );
      })}

      {bonus.length > 0 && (
        <div className="ml-1 flex items-center gap-1.5 border-l border-line pl-2.5">
          {bonus.map((slot, idx) => {
            const isDone = slot.status === "completed";
            return (
              <div
                key={slot.slotIndex}
                title={`Bonus #${idx + 1} — Extra balanced problem`}
                className={`flex h-6 w-6 items-center justify-center rounded-md border transition ${
                  isDone
                    ? "border-indigo-400/40 bg-indigo-500/20 text-indigo-300"
                    : "border-indigo-400/60 bg-indigo-500/10 text-indigo-300"
                }`}
              >
                <Sparkles className="h-3 w-3" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
