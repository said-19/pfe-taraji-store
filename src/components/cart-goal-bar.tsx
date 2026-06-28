"use client";

import {
  cartGoalBarMessage,
  type CartGoalConfig,
} from "../lib/cart-goal";

type Props = {
  goal: CartGoalConfig;
  remainingForTarget: number;
  targetProgress: number;
  className?: string;
};

export function CartGoalBar({
  goal,
  remainingForTarget,
  targetProgress,
  className = "mt-6",
}: Props) {
  if (!goal.enabled || goal.target <= 0) return null;
  return (
    <div
      className={`rounded-2xl border border-[#d4af37]/30 bg-zinc-900 p-4 shadow-lg shadow-black/10 ${className}`}
    >
      <div className="flex items-center justify-between gap-3 text-sm">
        <p className="font-semibold text-zinc-100">
          {cartGoalBarMessage(goal, remainingForTarget)}
        </p>
        <span className="text-xs font-bold text-[#d4af37]">{targetProgress}%</span>
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#d4af37] to-[#facc15] transition-all"
          style={{ width: `${targetProgress}%` }}
        />
      </div>
    </div>
  );
}
