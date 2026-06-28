import type { SitePublicLayout } from "./site-api";

export type CartGoalConfig = {
  enabled: boolean;
  type: "free_shipping" | "discount";
  target: number;
  rewardValue: number;
  rewardLabel: string;
};

export function parseCartGoalFromLayout(
  layout: Pick<
    SitePublicLayout,
    | "cartGoalEnabled"
    | "cartGoalType"
    | "cartGoalTargetTnd"
    | "cartGoalRewardValue"
    | "cartGoalRewardLabel"
  >,
): CartGoalConfig {
  return {
    enabled: layout.cartGoalEnabled === true,
    type: layout.cartGoalType === "discount" ? "discount" : "free_shipping",
    target:
      typeof layout.cartGoalTargetTnd === "number" && Number.isFinite(layout.cartGoalTargetTnd)
        ? Math.max(0, layout.cartGoalTargetTnd)
        : 120,
    rewardValue:
      typeof layout.cartGoalRewardValue === "number" && Number.isFinite(layout.cartGoalRewardValue)
        ? Math.max(0, layout.cartGoalRewardValue)
        : 0,
    rewardLabel: layout.cartGoalRewardLabel?.trim() || "",
  };
}

export function computeCartGoalClientTotals(
  goal: CartGoalConfig,
  merchandiseSubtotal: number,
): {
  goalDiscountTnd: number;
  merchandiseAfterGoal: number;
  freeShippingUnlocked: boolean;
  remainingForTarget: number;
  targetProgress: number;
} {
  const base = Math.max(0, merchandiseSubtotal);
  const goalDiscountUnlocked =
    goal.enabled &&
    goal.type === "discount" &&
    goal.target > 0 &&
    base >= goal.target &&
    goal.rewardValue > 0;
  const goalDiscountTnd = goalDiscountUnlocked
    ? Math.round(Math.min(base, goal.rewardValue) * 100) / 100
    : 0;
  const merchandiseAfterGoal = Math.round((base - goalDiscountTnd) * 100) / 100;
  const freeShippingUnlocked =
    goal.enabled &&
    goal.type === "free_shipping" &&
    goal.target > 0 &&
    merchandiseAfterGoal >= goal.target;
  const progressBase =
    goal.type === "free_shipping" ? merchandiseAfterGoal : base;
  const remainingForTarget = Math.max(0, goal.target - progressBase);
  const targetProgress = Math.min(
    100,
    goal.target > 0 ? Math.round((progressBase / goal.target) * 100) : 0,
  );
  return {
    goalDiscountTnd,
    merchandiseAfterGoal,
    freeShippingUnlocked,
    remainingForTarget,
    targetProgress,
  };
}

export function cartGoalBarMessage(
  goal: CartGoalConfig,
  remainingForTarget: number,
): string {
  if (remainingForTarget > 0) {
    if (goal.rewardLabel) {
      return `Ajoutez ${remainingForTarget.toFixed(2)} TND pour ${goal.rewardLabel}`;
    }
    if (goal.type === "discount") {
      return `Ajoutez ${remainingForTarget.toFixed(2)} TND pour débloquer une remise${
        goal.rewardValue > 0 ? ` (${goal.rewardValue.toFixed(2)} TND)` : ""
      }`;
    }
    return `Ajoutez ${remainingForTarget.toFixed(2)} TND pour obtenir la livraison gratuite`;
  }
  if (goal.rewardLabel) {
    return `Objectif atteint : ${goal.rewardLabel}`;
  }
  if (goal.type === "discount") {
    return `Objectif atteint : remise active${
      goal.rewardValue > 0 ? ` (${goal.rewardValue.toFixed(2)} TND)` : ""
    }`;
  }
  return "Objectif atteint : livraison gratuite débloquée";
}
