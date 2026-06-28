import type { SiteLayoutPayload } from '../cms/schemas/site-layout.schema';

export type PromoCodeEntry = {
  code: string;
  discountTnd?: number;
  discountPercent?: number;
  active?: boolean;
  targetSkus?: string[];
  targetMainCategories?: string[];
  targetSubCategories?: string[];
  targetCollections?: string[];
};

export type CheckoutLayoutConfig = {
  cartGoalEnabled: boolean;
  cartGoalType: 'free_shipping' | 'discount';
  cartGoalTargetTnd: number;
  cartGoalRewardValue: number;
  cartGoalRewardLabel: string;
  promoCodes: PromoCodeEntry[];
};

const DEFAULT: CheckoutLayoutConfig = {
  cartGoalEnabled: true,
  cartGoalType: 'free_shipping',
  cartGoalTargetTnd: 120,
  cartGoalRewardValue: 0,
  cartGoalRewardLabel: '',
  promoCodes: [],
};

function mergePromoCodes(raw: unknown): PromoCodeEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: PromoCodeEntry[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const code = typeof r.code === 'string' ? r.code.trim().toUpperCase() : '';
    if (!code) continue;
    const discountTnd =
      typeof r.discountTnd === 'number' && Number.isFinite(r.discountTnd)
        ? Math.max(0, r.discountTnd)
        : undefined;
    const discountPercent =
      typeof r.discountPercent === 'number' &&
      Number.isFinite(r.discountPercent)
        ? Math.min(100, Math.max(0, r.discountPercent))
        : undefined;
    const active = r.active !== false;
    const targetSkus = Array.isArray(r.targetSkus)
      ? r.targetSkus
          .map((x) =>
            String(x ?? '')
              .trim()
              .toUpperCase(),
          )
          .filter(Boolean)
      : [];
    const targetMainCategories = Array.isArray(r.targetMainCategories)
      ? r.targetMainCategories
          .map((x) => String(x ?? '').trim())
          .filter(Boolean)
      : [];
    const targetSubCategories = Array.isArray(r.targetSubCategories)
      ? r.targetSubCategories.map((x) => String(x ?? '').trim()).filter(Boolean)
      : [];
    const targetCollections = Array.isArray(r.targetCollections)
      ? r.targetCollections
          .map((x) =>
            String(x ?? '')
              .trim()
              .toLowerCase(),
          )
          .filter(Boolean)
      : [];
    out.push({
      code,
      discountTnd,
      discountPercent,
      active,
      targetSkus,
      targetMainCategories,
      targetSubCategories,
      targetCollections,
    });
  }
  return out;
}

function hasTargets(row: PromoCodeEntry): boolean {
  return (
    (row.targetSkus?.length ?? 0) > 0 ||
    (row.targetMainCategories?.length ?? 0) > 0 ||
    (row.targetSubCategories?.length ?? 0) > 0 ||
    (row.targetCollections?.length ?? 0) > 0
  );
}

/** Extrait objectif panier + codes promo depuis le payload Mongo `site_layout`. */
export function payloadToCheckoutConfig(
  payload: SiteLayoutPayload | Record<string, unknown> | undefined | null,
): CheckoutLayoutConfig {
  if (!payload || typeof payload !== 'object') return { ...DEFAULT };
  const p = payload as Record<string, unknown>;
  const cartGoalEnabled =
    typeof p.cartGoalEnabled === 'boolean'
      ? p.cartGoalEnabled
      : DEFAULT.cartGoalEnabled;
  const cartGoalType =
    p.cartGoalType === 'discount' || p.cartGoalType === 'free_shipping'
      ? p.cartGoalType
      : DEFAULT.cartGoalType;
  const cartGoalTargetTnd =
    typeof p.cartGoalTargetTnd === 'number' &&
    Number.isFinite(p.cartGoalTargetTnd)
      ? Math.max(0, p.cartGoalTargetTnd)
      : DEFAULT.cartGoalTargetTnd;
  const cartGoalRewardValue =
    typeof p.cartGoalRewardValue === 'number' &&
    Number.isFinite(p.cartGoalRewardValue)
      ? Math.max(0, p.cartGoalRewardValue)
      : DEFAULT.cartGoalRewardValue;
  const cartGoalRewardLabel =
    typeof p.cartGoalRewardLabel === 'string'
      ? p.cartGoalRewardLabel.trim()
      : '';
  return {
    cartGoalEnabled,
    cartGoalType,
    cartGoalTargetTnd,
    cartGoalRewardValue,
    cartGoalRewardLabel,
    promoCodes: mergePromoCodes(p.promoCodes),
  };
}

export function computeGoalDiscountTnd(
  merchandiseSubtotal: number,
  cfg: CheckoutLayoutConfig,
): { goalDiscountTnd: number; goalDiscountApplied: boolean } {
  const target = cfg.cartGoalTargetTnd;
  const unlocked =
    cfg.cartGoalEnabled === true &&
    cfg.cartGoalType === 'discount' &&
    target > 0 &&
    merchandiseSubtotal >= target;
  if (!unlocked || cfg.cartGoalRewardValue <= 0) {
    return { goalDiscountTnd: 0, goalDiscountApplied: false };
  }
  const goalDiscountTnd =
    Math.round(Math.min(merchandiseSubtotal, cfg.cartGoalRewardValue) * 100) /
    100;
  return { goalDiscountTnd, goalDiscountApplied: goalDiscountTnd > 0 };
}

export function resolveCouponDiscountTnd(
  merchandiseSubtotal: number,
  code: string | undefined,
  promoCodes: PromoCodeEntry[],
  targetedSubtotal?: number,
): { discountTnd: number; matchedCode?: string } {
  const c = code?.trim().toUpperCase();
  if (!c) return { discountTnd: 0 };
  const row = promoCodes.find((x) => x.active !== false && x.code === c);
  if (!row) return { discountTnd: 0 };
  if (!hasTargets(row)) return { discountTnd: 0 };
  const baseSubtotal = Math.max(0, Number(targetedSubtotal) || 0);
  if (baseSubtotal <= 0) return { discountTnd: 0 };
  let discount = 0;
  if (row.discountTnd != null && row.discountTnd > 0) {
    discount = Math.min(baseSubtotal, row.discountTnd);
  } else if (row.discountPercent != null && row.discountPercent > 0) {
    discount =
      Math.round(baseSubtotal * (row.discountPercent / 100) * 100) / 100;
  }
  discount = Math.round(Math.min(baseSubtotal, discount) * 100) / 100;
  return {
    discountTnd: discount,
    matchedCode: discount > 0 ? row.code : undefined,
  };
}

export function computeShippingFeeTnd(
  merchandiseAfterCoupon: number,
  cfg: CheckoutLayoutConfig,
  codFee: number,
): { shippingFeeTnd: number; freeShippingApplied: boolean } {
  const target = cfg.cartGoalTargetTnd;
  const unlocked =
    cfg.cartGoalEnabled === true &&
    cfg.cartGoalType === 'free_shipping' &&
    target > 0 &&
    merchandiseAfterCoupon >= target;
  if (unlocked) return { shippingFeeTnd: 0, freeShippingApplied: true };
  return { shippingFeeTnd: codFee, freeShippingApplied: false };
}
