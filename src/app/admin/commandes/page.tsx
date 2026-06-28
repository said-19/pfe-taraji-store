"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminGet, adminPatch } from "../../../lib/admin-api";
import { AdminDeleteButton } from "../../../lib/admin-icons";
import { fetchProductsMenu, type ProductsMenuResponse } from "../../../lib/products-api";
import {
  adminBlockTitle,
  adminFieldLabel,
  adminInputClass,
  adminPageHeader,
  adminPageLead,
  adminPageTitle,
  adminPrimaryButtonClass,
  adminPrimaryButtonClassSm,
  adminSearchSection,
  adminSectionHint,
  adminSectionTitle,
} from "../../../lib/admin-ui";
import { orderStatusLabelFr, paymentMethodLabelFr } from "../../../lib/order-status-fr";

type OrderLine = {
  sku: string;
  title: string;
  qty: number;
  unitPrice: number;
  size?: string;
  color?: string;
  flocageName?: string;
  flocageNumber?: string;
  flocageMode?: string;
  flocageFeeTnd?: number;
};

type Order = {
  _id?: string;
  orderNumber?: string;
  totalTnd?: number;
  subtotalTnd?: number;
  couponDiscountTnd?: number;
  couponCode?: string;
  freeShippingApplied?: boolean;
  shippingFeeTnd?: number;
  status?: string;
  paymentMethod?: string;
  onlineCheckoutTnd?: number;
  courierCashDueTnd?: number;
  note?: string;
  createdAt?: string;
  email?: string;
  deliveryFullName?: string;
  deliveryPhone?: string;
  deliveryAddressLine?: string;
  deliveryCity?: string;
  items?: OrderLine[];
};

const TRACKING_STATUSES = [
  { value: "confirmed", label: "Confirmee" },
  { value: "preparing", label: "En preparation" },
  { value: "shipped", label: "Expediee" },
  { value: "out_for_delivery", label: "En cours de livraison" },
  { value: "delivered", label: "Livree" },
] as const;

const ORDER_STATUS_FILTERS = [
  { value: "", label: "Tous les statuts" },
  { value: "confirmed", label: "Confirmée" },
  { value: "preparing", label: "En préparation" },
  { value: "shipped", label: "Expédiée" },
  { value: "out_for_delivery", label: "En cours de livraison" },
  { value: "delivered", label: "Livrée" },
  { value: "pending", label: "En attente (livraison)" },
  { value: "awaiting_payment", label: "En attente paiement en ligne" },
  { value: "paid", label: "Payée" },
  { value: "cancelled", label: "Annulée" },
] as const;

type CheckoutSettings = {
  cartGoalEnabled: boolean;
  cartGoalType: "free_shipping" | "discount";
  cartGoalTargetTnd: number;
  cartGoalRewardValue: number;
  cartGoalRewardLabel: string;
  cartTitle: string;
  promoCodes: {
    code: string;
    discountTnd?: number;
    discountPercent?: number;
    active?: boolean;
    targetSkus?: string[];
    targetMainCategories?: string[];
    targetSubCategories?: string[];
    targetCollections?: string[];
  }[];
};

type PromoProductRef = { sku: string; title: string };

function toggleChoice(list: string[] | undefined, value: string): string[] {
  const base = Array.isArray(list) ? list : [];
  return base.includes(value) ? base.filter((x) => x !== value) : [...base, value];
}

/** Produits déjà sélectionnés + résultats de recherche (pas tout le catalogue d’un coup). */
function promoProductOptionsForRow(
  row: { targetSkus?: string[] },
  query: string,
  catalog: PromoProductRef[],
  maxMatches = 100,
): PromoProductRef[] {
  const needle = query.trim().toLowerCase();
  const bySku = new Map(catalog.map((p) => [p.sku, p]));
  const out: PromoProductRef[] = [];
  const seen = new Set<string>();
  for (const raw of row.targetSkus ?? []) {
    const sku = raw.trim().toUpperCase();
    if (!sku || seen.has(sku)) continue;
    seen.add(sku);
    const p = bySku.get(sku);
    out.push(p ?? { sku, title: `${sku} (réf. enregistrée)` });
  }
  if (!needle) return out;
  let n = 0;
  for (const p of catalog) {
    if (seen.has(p.sku)) continue;
    if (p.sku.toLowerCase().includes(needle) || p.title.toLowerCase().includes(needle)) {
      seen.add(p.sku);
      out.push(p);
      n += 1;
      if (n >= maxMatches) break;
    }
  }
  return out;
}

export default function AdminOrdersPage() {
  const [list, setList] = useState<Order[]>([]);
  const [detail, setDetail] = useState<Order | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [nextStatus, setNextStatus] =
    useState<(typeof TRACKING_STATUSES)[number]["value"]>("confirmed");
  const [notifyBySms, setNotifyBySms] = useState(true);
  const [checkout, setCheckout] = useState<CheckoutSettings | null>(null);
  const [cartBusy, setCartBusy] = useState(false);
  const [promoBusy, setPromoBusy] = useState(false);
  const [cartMsg, setCartMsg] = useState<string | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [promoMenu, setPromoMenu] = useState<ProductsMenuResponse | null>(null);
  const [promoCollections, setPromoCollections] = useState<{ slug: string; name: string }[]>([]);
  const [promoProducts, setPromoProducts] = useState<PromoProductRef[]>([]);
  /** Filtre recherche produits, un par ligne de code promo (même index que `checkout.promoCodes`). */
  const [promoSkuSearch, setPromoSkuSearch] = useState<string[]>([]);
  const [orderQuery, setOrderQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const load = () =>
    void adminGet<Order[]>("/admin/orders/recent")
      .then(setList)
      .catch(() => setList([]));

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    void adminGet<CheckoutSettings>("/admin/orders/checkout-settings")
      .then((raw) => {
        if (!raw) {
          setCheckout(null);
          setPromoSkuSearch([]);
          return;
        }
        const normalized: CheckoutSettings = {
          ...raw,
          cartTitle: typeof raw.cartTitle === "string" && raw.cartTitle.trim() ? raw.cartTitle.trim() : "Panier",
          promoCodes: (raw.promoCodes ?? []).map((r) => ({
            ...r,
            targetSkus: r.targetSkus ?? [],
            targetMainCategories: r.targetMainCategories ?? [],
                  targetSubCategories: r.targetSubCategories ?? [],
            targetCollections: r.targetCollections ?? [],
          })),
        };
        setCheckout(normalized);
        setPromoSkuSearch(Array.from({ length: normalized.promoCodes.length }, () => ""));
      })
      .catch(() => {
        setCheckout(null);
        setPromoSkuSearch([]);
      });
  }, []);

  const loadPromoCatalog = useCallback(() => {
    void fetchProductsMenu()
      .then(setPromoMenu)
      .catch(() => setPromoMenu(null));
    void adminGet<{ slug: string; name: string }[]>("/admin/collections")
      .then((rows) => {
        if (!Array.isArray(rows)) {
          setPromoCollections([]);
          return;
        }
        setPromoCollections(
          rows
            .filter((r) => r && typeof r.slug === "string")
            .map((r) => ({ slug: r.slug.trim().toLowerCase(), name: String(r.name ?? r.slug) }))
            .sort((a, b) => a.name.localeCompare(b.name, "fr")),
        );
      })
      .catch(() => setPromoCollections([]));
    void adminGet<{ sku: string; title: string }[]>("/admin/products/search")
      .then((rows) => {
        if (!Array.isArray(rows)) {
          setPromoProducts([]);
          return;
        }
        setPromoProducts(
          rows
            .filter((r) => r && typeof r.sku === "string")
            .map((r) => ({ sku: r.sku.trim().toUpperCase(), title: String(r.title ?? r.sku) }))
            .sort((a, b) => a.title.localeCompare(b.title, "fr")),
        );
      })
      .catch(() => setPromoProducts([]));
  }, []);

  useEffect(() => {
    loadPromoCatalog();
    const onFocus = () => loadPromoCatalog();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadPromoCatalog]);

  const promoMainCategoryOptions = useMemo(() => {
    const cats = promoMenu?.categories ?? [];
    return [...cats].sort((a, b) => a.label.localeCompare(b.label, "fr"));
  }, [promoMenu]);
  const promoSubCategoryOptions = useMemo(() => {
    const out: { key: string; label: string; mainLabel: string; uniqueKey: string }[] = [];
    for (const cat of promoMenu?.categories ?? []) {
      for (const sub of cat.subcategories ?? []) {
        out.push({ key: sub.key, label: sub.label, mainLabel: cat.label, uniqueKey: `${cat.key}-${sub.key}` });
      }
    }
    return out.sort((a, b) => a.label.localeCompare(b.label, "fr"));
  }, [promoMenu]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return list.filter((o) => {
      if (statusFilter && (o.status ?? "") !== statusFilter) return false;
      if (!q) return true;
      const ref = String(o.orderNumber ?? o._id ?? "").toLowerCase();
      const name = String(o.deliveryFullName ?? "").toLowerCase();
      const email = String(o.email ?? "").toLowerCase();
      return ref.includes(q) || name.includes(q) || email.includes(q);
    });
  }, [list, orderQuery, statusFilter]);

  async function saveCartSettings() {
    if (!checkout) return;
    setCartBusy(true);
    setCartMsg(null);
    setErr(null);
    try {
      await adminPatch<CheckoutSettings>("/admin/orders/checkout-settings", {
        cartGoalEnabled: checkout.cartGoalEnabled,
        cartGoalType: checkout.cartGoalType,
        cartGoalTargetTnd: checkout.cartGoalTargetTnd,
        cartGoalRewardValue: checkout.cartGoalRewardValue,
        cartGoalRewardLabel: checkout.cartGoalRewardLabel.trim(),
        cartTitle: checkout.cartTitle.trim() || "Panier",
      });
      setCartMsg("Paramètres panier enregistrés.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setCartBusy(false);
    }
  }

  async function savePromoCodesSettings() {
    if (!checkout) return;
    setPromoBusy(true);
    setPromoMsg(null);
    setErr(null);
    try {
      const promoCodes = checkout.promoCodes
        .map((r) => ({
          code: r.code.trim().toUpperCase(),
          discountTnd:
            r.discountTnd != null && r.discountTnd > 0 ? Math.round(Number(r.discountTnd) * 100) / 100 : undefined,
          discountPercent:
            r.discountPercent != null && r.discountPercent > 0
              ? Math.min(100, Math.max(0, Number(r.discountPercent)))
              : undefined,
          active: r.active !== false,
          targetSkus: (r.targetSkus ?? []).map((x) => x.trim().toUpperCase()).filter(Boolean),
          targetMainCategories: (r.targetMainCategories ?? []).map((x) => x.trim()).filter(Boolean),
          targetSubCategories: (r.targetSubCategories ?? []).map((x) => x.trim()).filter(Boolean),
          targetCollections: (r.targetCollections ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean),
        }))
        .filter((r) => r.code.length > 0);
      for (const row of promoCodes) {
        const hasTargets =
          row.targetSkus.length > 0 ||
          row.targetMainCategories.length > 0 ||
          row.targetSubCategories.length > 0 ||
          row.targetCollections.length > 0;
        if (!hasTargets) {
          throw new Error(`Le code ${row.code} doit cibler au moins un produit, une catégorie ou une collection.`);
        }
      }
      await adminPatch<CheckoutSettings>("/admin/orders/checkout-settings", { promoCodes });
      setPromoMsg("Codes promo enregistrés.");
      loadPromoCatalog();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setPromoBusy(false);
    }
  }

  useEffect(() => {
    const current = detail?.status;
    if (!current) return;
    if (TRACKING_STATUSES.some((s) => s.value === current)) {
      setNextStatus(current as (typeof TRACKING_STATUSES)[number]["value"]);
    }
  }, [detail?.status]);

  async function openDetail(orderIdentifier: string) {
    setErr(null);
    try {
      const o = await adminGet<Order>(
        `/admin/orders/${encodeURIComponent(orderIdentifier)}`,
      );
      setDetail(o);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Détail indisponible.");
    }
  }

  async function onUpdateStatus() {
    if (!detail) return;
    const orderIdentifier = detail.orderNumber ?? detail._id;
    if (!orderIdentifier) {
      setErr("Identifiant de commande introuvable.");
      return;
    }
    setStatusBusy(true);
    setErr(null);
    try {
      const updated = await adminPatch<Order>(
        `/admin/orders/${encodeURIComponent(orderIdentifier)}/status`,
        { status: nextStatus, notifyBySms },
      );
      setDetail(updated);
      load();
    } catch (e) {
      setErr(
        e instanceof Error ? e.message : "Mise a jour du statut impossible.",
      );
    } finally {
      setStatusBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Commandes</h1>
        <p className={adminPageLead}>
          Liste des commandes clients. Cliquez sur une ligne pour ouvrir le détail, mettre à jour le
          statut de livraison et envoyer un SMS d’information si vous cochez l’option prévue.
        </p>
      </header>
      {err ? <p className="text-sm text-red-700">{err}</p> : null}

      <section>
        <h2 className={`mb-3 ${adminSectionTitle}`}>Commandes enregistrées</h2>
        <div className="mb-4 grid gap-3 md:grid-cols-[1fr_min(14rem,100%)]">
          <div className={adminSearchSection}>
            <label className="block">
              <span className={adminFieldLabel}>Rechercher une commande</span>
              <input
                className={adminInputClass}
                placeholder="Nom client, e-mail ou référence…"
                value={orderQuery}
                onChange={(e) => setOrderQuery(e.target.value)}
              />
            </label>
          </div>
          <div className={adminSearchSection}>
            <label className="block">
              <span className={adminFieldLabel}>Statut</span>
              <select
                className={adminInputClass}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {ORDER_STATUS_FILTERS.map((opt) => (
                  <option key={opt.value || "_all"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <ul className="max-h-[min(70vh,28rem)] min-h-0 space-y-2 overflow-y-auto overscroll-contain rounded-xl border border-zinc-200 bg-zinc-50/50 p-2 pr-1 text-sm [scrollbar-gutter:stable] dark:border-zinc-700 dark:bg-zinc-900/20">
          {filteredOrders.length === 0 ? (
            <li className="rounded-xl border border-zinc-200 bg-white p-4 text-center text-zinc-500">
              {list.length === 0
                ? "Aucune commande pour le moment."
                : "Aucun résultat pour cette recherche ou ce filtre."}
            </li>
          ) : (
            filteredOrders.map((o) => (
              <li
                key={o.orderNumber ?? o._id}
                className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm"
              >
                <button
                  type="button"
                  className="text-left text-[#8b5e00] hover:underline"
                  onClick={() => void openDetail(o.orderNumber ?? o._id ?? "")}
                >
                  <span className="font-mono">{o.orderNumber ?? o._id}</span>
                </button>
                {o.deliveryFullName?.trim() ? (
                  <>
                    {" — "}
                    <span className="font-medium text-zinc-800">{o.deliveryFullName}</span>
                  </>
                ) : null}
                {" — "}
                {o.totalTnd?.toFixed(2)} TND — {orderStatusLabelFr(o.status ?? "", o.paymentMethod)} —{" "}
                {paymentMethodLabelFr(o.paymentMethod)}
              </li>
            ))
          )}
        </ul>
      </section>

      {checkout ? (
        <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40">
          <h2 className={adminSectionTitle}>Panier &amp; codes promo</h2>
          <p className={adminBlockTitle}>Panier</p>
          <p className={adminSectionHint}>
            Barre d&apos;objectif et seuil affichés sur le panier et la page de commande côté client.
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              <input
                type="checkbox"
                checked={checkout.cartGoalEnabled}
                onChange={(e) =>
                  setCheckout((c) => (c ? { ...c, cartGoalEnabled: e.target.checked } : c))
                }
              />
              Activer la barre d&apos;objectif
            </label>
            <label className="block text-sm">
              <span className="text-xs font-semibold uppercase text-zinc-500">Type</span>
              <select
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-600 dark:bg-zinc-950"
                value={checkout.cartGoalType}
                onChange={(e) =>
                  setCheckout((c) =>
                    c
                      ? {
                          ...c,
                          cartGoalType: e.target.value === "discount" ? "discount" : "free_shipping",
                        }
                      : c,
                  )
                }
              >
                <option value="free_shipping">Livraison gratuite au seuil</option>
                <option value="discount">Remise (affichage)</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-xs font-semibold uppercase text-zinc-500">Seuil (TND)</span>
              <input
                type="number"
                min={0}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-600 dark:bg-zinc-950"
                value={checkout.cartGoalTargetTnd}
                onChange={(e) =>
                  setCheckout((c) =>
                    c ? { ...c, cartGoalTargetTnd: Math.max(0, Number(e.target.value) || 0) } : c,
                  )
                }
              />
            </label>
            {checkout.cartGoalType === "discount" ? (
              <label className="block text-sm">
                <span className="text-xs font-semibold uppercase text-zinc-500">Valeur récompense (TND ou %)</span>
                <input
                  type="number"
                  min={0}
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-600 dark:bg-zinc-950"
                  value={checkout.cartGoalRewardValue}
                  onChange={(e) =>
                    setCheckout((c) =>
                      c ? { ...c, cartGoalRewardValue: Math.max(0, Number(e.target.value) || 0) } : c,
                    )
                  }
                />
              </label>
            ) : null}
            <label className="block text-sm md:col-span-2">
              <span className="text-xs font-semibold uppercase text-zinc-500">Libellé (optionnel)</span>
              <input
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-600 dark:bg-zinc-950"
                value={checkout.cartGoalRewardLabel}
                onChange={(e) =>
                  setCheckout((c) => (c ? { ...c, cartGoalRewardLabel: e.target.value } : c))
                }
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={cartBusy}
              onClick={() => void saveCartSettings()}
              className={`${adminPrimaryButtonClass} disabled:opacity-60`}
            >
              {cartBusy ? "Enregistrement…" : "Enregistrer"}
            </button>
            {cartMsg ? <span className="text-sm text-emerald-700">{cartMsg}</span> : null}
          </div>
          <div className="border-t border-zinc-200 pt-4 dark:border-zinc-700">
            <p className={adminBlockTitle}>Codes promo</p>
            <p className={adminSectionHint}>
              Renseignez le code (sans espaces). Remise en TND <strong>ou</strong> en % (laisser l&apos;autre à 0).
              Les codes s&apos;appliquent aux clients uniquement sur les articles ciblés.
            </p>
            <ul className="mt-3 space-y-2">
              {checkout.promoCodes.map((row, i) => (
                <li
                  key={i}
                  className="grid gap-2 rounded-lg border border-zinc-200 p-3 md:grid-cols-[1fr_6rem_6rem_auto] dark:border-zinc-600"
                >
                  <input
                    placeholder="CODE"
                    className="rounded border border-zinc-300 px-2 py-1 font-mono text-sm uppercase dark:border-zinc-600 dark:bg-zinc-950"
                    value={row.code}
                    onChange={(e) =>
                      setCheckout((c) => {
                        if (!c) return c;
                        const next = [...c.promoCodes];
                        next[i] = { ...next[i], code: e.target.value };
                        return { ...c, promoCodes: next };
                      })
                    }
                  />
                  <input
                    type="number"
                    placeholder="TND"
                    className="rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={row.discountTnd ?? ""}
                    onChange={(e) =>
                      setCheckout((c) => {
                        if (!c) return c;
                        const next = [...c.promoCodes];
                        const v = e.target.value === "" ? undefined : Number(e.target.value);
                        next[i] = { ...next[i], discountTnd: v };
                        return { ...c, promoCodes: next };
                      })
                    }
                  />
                  <input
                    type="number"
                    placeholder="%"
                    className="rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={row.discountPercent ?? ""}
                    onChange={(e) =>
                      setCheckout((c) => {
                        if (!c) return c;
                        const next = [...c.promoCodes];
                        const v = e.target.value === "" ? undefined : Number(e.target.value);
                        next[i] = { ...next[i], discountPercent: v };
                        return { ...c, promoCodes: next };
                      })
                    }
                  />
                  <div className="flex items-center gap-2 justify-self-end">
                    <label className="flex items-center gap-1 text-xs text-zinc-600">
                      <input
                        type="checkbox"
                        checked={row.active !== false}
                        onChange={(e) =>
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = { ...next[i], active: e.target.checked };
                            return { ...c, promoCodes: next };
                          })
                        }
                      />
                      Actif
                    </label>
                    <AdminDeleteButton
                      title="Retirer ce code"
                      onClick={() => {
                        setCheckout((c) =>
                          c ? { ...c, promoCodes: c.promoCodes.filter((_, j) => j !== i) } : c,
                        );
                        setPromoSkuSearch((prev) => prev.filter((_, j) => j !== i));
                      }}
                    />
                  </div>
                  <div className="grid gap-3 md:col-span-4 md:grid-cols-4">
                    <div className="text-[11px] text-zinc-600">
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">Produits ciblés</span>
                      <input
                        type="search"
                        enterKeyHint="search"
                        placeholder="Rechercher par titre ou SKU…"
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                        value={promoSkuSearch[i] ?? ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPromoSkuSearch((prev) => {
                            const next = [...prev];
                            while (next.length <= i) next.push("");
                            next[i] = v;
                            return next;
                          });
                        }}
                      />
                      <select
                        multiple
                        size={6}
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-1 py-1 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                        value={row.targetSkus ?? []}
                        onMouseDown={(e) => {
                          const target = e.target as HTMLOptionElement;
                          if (target.tagName !== "OPTION" || !target.value) return;
                          e.preventDefault();
                          const value = target.value.toUpperCase();
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = { ...next[i], targetSkus: toggleChoice(next[i].targetSkus, value) };
                            return { ...c, promoCodes: next };
                          });
                        }}
                        onChange={(e) => {
                          const selected = [...e.target.selectedOptions].map((o) => o.value);
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = { ...next[i], targetSkus: selected };
                            return { ...c, promoCodes: next };
                          });
                        }}
                      >
                        {promoProducts.length === 0 ? (
                          <option value="" disabled>
                            Chargement du catalogue…
                          </option>
                        ) : (
                          (() => {
                            const opts = promoProductOptionsForRow(
                              row,
                              promoSkuSearch[i] ?? "",
                              promoProducts,
                            );
                            if (opts.length === 0) {
                              const q = (promoSkuSearch[i] ?? "").trim();
                              return (
                                <option value="" disabled>
                                  {q ? "Aucun résultat — modifiez la recherche" : "Tapez pour chercher, ou gardez des SKU déjà sélectionnés"}
                                </option>
                              );
                            }
                            return opts.map((p) => (
                              <option key={p.sku} value={p.sku}>
                                {p.title} — {p.sku}
                              </option>
                            ));
                          })()
                        )}
                      </select>
                    </div>
                    <label className="text-[11px] text-zinc-600">
                      Catégories principales ciblées
                      <select
                        multiple
                        size={6}
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-1 py-1 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                        value={row.targetMainCategories ?? []}
                        onMouseDown={(e) => {
                          const target = e.target as HTMLOptionElement;
                          if (target.tagName !== "OPTION" || !target.value) return;
                          e.preventDefault();
                          const value = target.value;
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = {
                              ...next[i],
                              targetMainCategories: toggleChoice(next[i].targetMainCategories, value),
                            };
                            return { ...c, promoCodes: next };
                          });
                        }}
                        onChange={(e) => {
                          const selected = [...e.target.selectedOptions].map((o) => o.value);
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = { ...next[i], targetMainCategories: selected };
                            return { ...c, promoCodes: next };
                          });
                        }}
                      >
                        {promoMainCategoryOptions.length === 0 ? (
                          <option value="" disabled>
                            Chargement du menu…
                          </option>
                        ) : (
                          promoMainCategoryOptions.map((cat) => (
                            <option key={cat.key} value={cat.key}>
                              {cat.label}
                            </option>
                          ))
                        )}
                      </select>
                    </label>
                    <label className="text-[11px] text-zinc-600">
                      Sous-catégories ciblées
                      <select
                        multiple
                        size={6}
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-1 py-1 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                        value={row.targetSubCategories ?? []}
                        onMouseDown={(e) => {
                          const target = e.target as HTMLOptionElement;
                          if (target.tagName !== "OPTION" || !target.value) return;
                          e.preventDefault();
                          const value = target.value;
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = {
                              ...next[i],
                              targetSubCategories: toggleChoice(next[i].targetSubCategories, value),
                            };
                            return { ...c, promoCodes: next };
                          });
                        }}
                        onChange={(e) => {
                          const selected = [...e.target.selectedOptions].map((o) => o.value);
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = { ...next[i], targetSubCategories: selected };
                            return { ...c, promoCodes: next };
                          });
                        }}
                      >
                        {promoSubCategoryOptions.length === 0 ? (
                          <option value="" disabled>
                            Chargement du menu…
                          </option>
                        ) : (
                          promoSubCategoryOptions.map((sub) => (
                            <option key={sub.uniqueKey} value={sub.key}>
                              {sub.label} — {sub.mainLabel}
                            </option>
                          ))
                        )}
                      </select>
                    </label>
                    <label className="text-[11px] text-zinc-600">
                      Collections ciblées
                      <select
                        multiple
                        size={6}
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-1 py-1 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                        value={row.targetCollections ?? []}
                        onMouseDown={(e) => {
                          const target = e.target as HTMLOptionElement;
                          if (target.tagName !== "OPTION" || !target.value) return;
                          e.preventDefault();
                          const value = target.value.toLowerCase();
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = {
                              ...next[i],
                              targetCollections: toggleChoice(next[i].targetCollections, value),
                            };
                            return { ...c, promoCodes: next };
                          });
                        }}
                        onChange={(e) => {
                          const selected = [...e.target.selectedOptions].map((o) => o.value.toLowerCase());
                          setCheckout((c) => {
                            if (!c) return c;
                            const next = [...c.promoCodes];
                            next[i] = { ...next[i], targetCollections: selected };
                            return { ...c, promoCodes: next };
                          });
                        }}
                      >
                        {promoCollections.length === 0 ? (
                          <option value="" disabled>
                            Aucune collection ou chargement…
                          </option>
                        ) : (
                          promoCollections.map((col) => (
                            <option key={col.slug} value={col.slug}>
                              {col.name}
                            </option>
                          ))
                        )}
                      </select>
                    </label>
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-2 text-sm font-semibold text-[#8b5e00] underline"
              onClick={() => {
                setCheckout((c) =>
                  c
                    ? {
                        ...c,
                        promoCodes: [
                          ...c.promoCodes,
                          {
                            code: "",
                            discountTnd: undefined,
                            discountPercent: undefined,
                            active: true,
                            targetSkus: [],
                            targetMainCategories: [],
                            targetSubCategories: [],
                            targetCollections: [],
                          },
                        ],
                      }
                    : c,
                );
                setPromoSkuSearch((prev) => [...prev, ""]);
              }}
            >
              + Ajouter un code
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={promoBusy}
              onClick={() => void savePromoCodesSettings()}
              className={`${adminPrimaryButtonClass} disabled:opacity-60`}
            >
              {promoBusy ? "Enregistrement…" : "Enregistrer les codes promo"}
            </button>
            {promoMsg ? <span className="text-sm text-emerald-700">{promoMsg}</span> : null}
          </div>
        </div>
      ) : null}

      {detail ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-4 sm:items-center">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-800 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-mono text-lg text-[#8b5e00]">
                {detail.orderNumber ?? detail._id}
              </h2>
              <button
                type="button"
                className="rounded-lg border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50"
                onClick={() => setDetail(null)}
              >
                Fermer
              </button>
            </div>
            <p className="mt-2 text-zinc-500">
              {detail.createdAt ? new Date(detail.createdAt).toLocaleString("fr-FR") : "—"}
            </p>
            <p className="mt-2">
              <strong>Statut :</strong> {detail.status} — <strong>Paiement :</strong>{" "}
              {paymentMethodLabelFr(detail.paymentMethod)}
            </p>
            <p className="mt-2">
              <strong>E-mail :</strong> {detail.email ?? "—"}
            </p>
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Mise a jour du statut
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(
                      e.target.value as (typeof TRACKING_STATUSES)[number]["value"],
                    )
                  }
                  className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm"
                >
                  {TRACKING_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
                  <input
                    type="checkbox"
                    checked={notifyBySms}
                    onChange={(e) => setNotifyBySms(e.target.checked)}
                  />
                  Envoyer un SMS client
                </label>
                <button
                  type="button"
                  disabled={statusBusy}
                  onClick={() => void onUpdateStatus()}
                  className={`${adminPrimaryButtonClassSm} disabled:opacity-60`}
                >
                  {statusBusy ? "Mise a jour…" : "Enregistrer"}
                </button>
              </div>
            </div>
            <p className="mt-4 font-semibold text-zinc-900">Livraison</p>
            <p>{detail.deliveryFullName}</p>
            <p>{detail.deliveryPhone}</p>
            <p>{detail.deliveryAddressLine}</p>
            <p>{detail.deliveryCity}</p>
            {detail.paymentMethod === "online_products_cod_8" ? (
              <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs">
                <p className="font-semibold text-[#8b5e00]">Répartition paiement client</p>
                <p className="mt-2">
                  Montant à régler en ligne (articles) :{" "}
                  <strong>{detail.onlineCheckoutTnd?.toFixed(2) ?? "—"} TND</strong>
                </p>
                <p>
                  Espèces au livreur à la livraison :{" "}
                  <strong>{detail.courierCashDueTnd?.toFixed(2) ?? "—"} TND</strong>
                </p>
                <p className="mt-1 text-zinc-500">
                  Total théorique (articles + livraison) : {detail.totalTnd?.toFixed(2)} TND
                </p>
              </div>
            ) : detail.paymentMethod === "cash_on_delivery" ? (
              <p className="mt-4 text-xs text-zinc-500">
                Le client paie au livreur : sous-total + frais de livraison (total ci-dessous).
              </p>
            ) : null}
            {detail.note?.trim() ? (
              <p className="mt-3 rounded border border-zinc-200 bg-zinc-50 p-2 text-xs">
                <strong className="text-zinc-700">Note interne :</strong> {detail.note.trim()}
              </p>
            ) : null}
            <p className="mt-4 font-semibold text-zinc-900">Articles</p>
            <table className="mt-2 w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-1">SKU</th>
                  <th>Produit</th>
                  <th>Qté</th>
                  <th>Prix u.</th>
                  <th>Taille</th>
                  <th>Couleur</th>
                  <th>Flocage</th>
                </tr>
              </thead>
              <tbody>
                {(detail.items ?? []).map((it, i) => (
                  <tr key={`${it.sku}-${i}`} className="border-b border-zinc-100">
                    <td className="py-2 font-mono">{it.sku}</td>
                    <td>{it.title}</td>
                    <td>{it.qty}</td>
                    <td>{it.unitPrice?.toFixed(2)} TND</td>
                    <td>{it.size ?? "—"}</td>
                    <td>{it.color ?? "—"}</td>
                    <td className="max-w-[10rem]">
                      {it.flocageName && it.flocageNumber ? (
                        <span>
                          {it.flocageName} n°{it.flocageNumber}
                          <span className="block text-[10px] text-zinc-500">
                            {it.flocageMode === "player" ? "Joueur" : "Perso"}
                            {it.flocageFeeTnd != null
                              ? ` · +${it.flocageFeeTnd} TND/u`
                              : ""}
                          </span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {detail.couponCode ? (
              <p className="mt-3 text-xs text-zinc-600">
                Code promo <strong>{detail.couponCode}</strong>
                {detail.couponDiscountTnd != null && detail.couponDiscountTnd > 0
                  ? ` — réduction ${detail.couponDiscountTnd.toFixed(2)} TND`
                  : ""}
              </p>
            ) : null}
            {detail.freeShippingApplied ? (
              <p className="mt-1 text-xs font-medium text-emerald-700">Livraison offerte (objectif atteint)</p>
            ) : null}
            <p className="mt-4 text-zinc-700">
              Montant articles : {detail.subtotalTnd?.toFixed(2) ?? "—"} TND — Frais livraison :{" "}
              {detail.shippingFeeTnd?.toFixed(2) ?? "—"} TND — <strong className="text-zinc-900">Total :</strong>{" "}
              {detail.totalTnd?.toFixed(2)} TND
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
