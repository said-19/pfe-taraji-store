"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ClientAccountPageShell,
  clientAccountFullScreenLoadingClass,
  clientEmptyStateClass,
  clientListCardClass,
  clientPrimaryButtonClass,
  clientSecondaryLinkClass,
} from "../../components/client-account-page-shell";
import { useAuth } from "../../contexts/auth-context";
import { cartLineKey, useCart } from "../../contexts/cart-context";
import { cartHasStockBlockers, cartLinesStockInfo } from "../../lib/cart-stock";
import { formatColorLabel } from "../../lib/color-map";
import { COD_DELIVERY_FEE_TND } from "../../lib/order-status-fr";
import {
  fetchProducts,
  fetchStockSnapshot,
  productImageSrc,
  type ProductStockSnapshot,
  type PublicProduct,
} from "../../lib/products-api";
import { CartGoalBar } from "../../components/cart-goal-bar";
import {
  computeCartGoalClientTotals,
  parseCartGoalFromLayout,
  type CartGoalConfig,
} from "../../lib/cart-goal";
import { fetchSiteLayoutPublic } from "../../lib/site-api";
import { tarajiCtaClass } from "../../lib/taraji-cta";

export default function PanierPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { lines, ready, addLine, setQty, removeLine, subtotal } = useCart();
  const [stockFromDb, setStockFromDb] = useState<ProductStockSnapshot[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);
  const [recommended, setRecommended] = useState<PublicProduct[]>([]);
  const [quickAddToast, setQuickAddToast] = useState<string | null>(null);
  const [cartTitle, setCartTitle] = useState("Panier");
  const [goal, setGoal] = useState<CartGoalConfig>({
    enabled: false,
    type: "free_shipping",
    target: 120,
    rewardValue: 0,
    rewardLabel: "",
  });
  const skuKey = useMemo(
    () =>
      [...new Set(lines.map((l) => l.sku))]
        .sort()
        .join("|"),
    [lines],
  );

  useEffect(() => {
    if (!ready || lines.length === 0) {
      const id = window.setTimeout(() => {
        setStockFromDb([]);
        setCatalogReady(true);
      }, 0);
      return () => window.clearTimeout(id);
    }
    const skus = [...new Set(lines.map((l) => l.sku))];
    const reqKey = skus.sort().join("|");
    if (!reqKey) {
      return;
    }
    const loadingTimer = window.setTimeout(() => setCatalogReady(false), 0);
    void fetchStockSnapshot(skus)
      .then((rows) => {
        setStockFromDb(rows);
        setCatalogReady(true);
      })
      .catch(() => {
        setStockFromDb([]);
        setCatalogReady(true);
      });
    return () => window.clearTimeout(loadingTimer);
  }, [ready, lines, skuKey]);

  useEffect(() => {
    if (!authLoading && user?.role === "ADMIN") {
      router.replace("/admin");
    }
  }, [authLoading, user, router]);

  const stockInfos = useMemo(
    () => (catalogReady ? cartLinesStockInfo(lines, stockFromDb) : []),
    [catalogReady, lines, stockFromDb],
  );
  const infoByKey = useMemo(
    () => new Map(stockInfos.map((i) => [i.key, i] as const)),
    [stockInfos],
  );
  const stockBlocked = catalogReady && cartHasStockBlockers(stockInfos);

  const {
    goalDiscountTnd,
    merchandiseAfterGoal: subtotalAfterGoal,
    freeShippingUnlocked,
    remainingForTarget,
    targetProgress,
  } = computeCartGoalClientTotals(goal, subtotal);
  const shippingDisplay = freeShippingUnlocked ? 0 : COD_DELIVERY_FEE_TND;
  const estimatedTotal = Math.round((subtotalAfterGoal + shippingDisplay) * 100) / 100;

  useEffect(() => {
    void (async () => {
      try {
        const all = await fetchProducts();
        const cartSkus = new Set(lines.map((l) => l.sku));
        const picks = all
          .filter((p) => p.stock > 0 && !cartSkus.has(p.sku))
          .sort((a, b) => Number(b.isFeatured || b.isNew) - Number(a.isFeatured || a.isNew))
          .slice(0, 4);
        setRecommended(picks);
      } catch {
        setRecommended([]);
      }
    })();
  }, [lines]);

  useEffect(() => {
    void (async () => {
      try {
        const layout = await fetchSiteLayoutPublic();
        setCartTitle(layout.cartTitle?.trim() || "Panier");
        setGoal(parseCartGoalFromLayout(layout));
      } catch {
        /* défauts */
      }
    })();
  }, []);

  if (authLoading || user?.role === "ADMIN") {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement…</div>;
  }

  if (!ready) {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement du panier…</div>;
  }

  if (lines.length === 0) {
    return (
      <ClientAccountPageShell
        title={cartTitle}
        subtitle="Votre panier est vide pour le moment."
      >
        <div className={clientEmptyStateClass}>
          <Link href="/catalogue" className={clientPrimaryButtonClass}>
            Continuer les achats
          </Link>
        </div>
      </ClientAccountPageShell>
    );
  }

  return (
    <ClientAccountPageShell
      title={cartTitle}
      subtitle={
        <>
          {lines.length} article{lines.length > 1 ? "s" : ""} ·{" "}
          <span className="font-semibold text-zinc-900 dark:text-white">
            {estimatedTotal.toFixed(2)} TND
          </span>{" "}
          estimé (articles + livraison)
        </>
      }
    >
        <div className="flex flex-wrap justify-end">
          <Link href="/catalogue" className={clientSecondaryLinkClass}>
            Continuer les achats
          </Link>
        </div>

        <CartGoalBar
          goal={goal}
          remainingForTarget={remainingForTarget}
          targetProgress={targetProgress}
        />

        <ul className="mt-8 space-y-4">
          {lines.map((line) => {
            const img = line.imageUrl ? productImageSrc(line.imageUrl) : "";
            const href = `/p/${encodeURIComponent(line.pathSlug)}`;
            const st = infoByKey.get(cartLineKey(line));
            return (
              <li key={cartLineKey(line)} className={`${clientListCardClass} flex flex-wrap gap-4`}>
                <Link href={href} className="shrink-0">
                  {img ? (
                    <img
                      src={img}
                      alt=""
                      className="h-24 w-20 rounded-xl border border-zinc-200 object-contain dark:border-zinc-600"
                    />
                  ) : null}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={href} className="font-semibold text-zinc-900 dark:text-white">
                    {line.title}
                  </Link>
                  <p className="mt-1 font-mono text-xs text-zinc-500">{line.sku}</p>
                  {line.size || line.color ? (
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {line.size ? `Taille ${line.size}` : ""}
                      {line.size && line.color ? " · " : ""}
                      {line.color ? formatColorLabel(line.color) : ""}
                    </p>
                  ) : null}
                  {line.flocage ? (
                    <p className="mt-1 text-xs font-semibold text-[#b45309] dark:text-[#d4af37]">
                      Flocage : {line.flocage.name} n°{line.flocage.number}
                      {line.flocage.mode === "player" ? " (joueur)" : ""}
                    </p>
                  ) : null}
                  {st?.isRupture ? (
                    <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
                      {st.missingProduct
                        ? "Article indisponible — retirez-le pour continuer."
                        : "Rupture de stock — cette taille n’est plus disponible."}
                    </p>
                  ) : null}
                  {st?.isInsufficient ? (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
                      Quantité demandée indisponible pour le moment. Réduisez la quantité pour continuer.
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm font-bold text-zinc-900 dark:text-white">
                    {(line.unitPrice * line.qty).toFixed(2)} TND
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                    Qté
                    <input
                      type="number"
                      min={1}
                      max={st ? Math.max(1, st.available) : 999}
                      disabled={Boolean(st?.isRupture)}
                      value={line.qty}
                      onChange={(e) =>
                        setQty(
                          line.sku,
                          line.size,
                          line.color,
                          st
                            ? Math.min(Math.max(1, Number(e.target.value)), Math.max(1, st.available))
                            : Number(e.target.value),
                          line.flocage,
                        )
                      }
                      className="w-16 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-zinc-900 disabled:cursor-not-allowed disabled:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-950 dark:disabled:bg-zinc-800"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeLine(line.sku, line.size, line.color, line.flocage)}
                    className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                  >
                    Retirer
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {recommended.length > 0 ? (
          <section className="mt-8 rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900 to-black p-5 shadow-xl md:mt-10">
            <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#d4af37]">
              67 % des clients ajoutent aussi
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {recommended.map((p) => {
                const price = p.promoPrice ?? p.price;
                const img = productImageSrc(p.imageUrl);
                return (
                  <div
                    key={p.sku}
                    className="flex items-center gap-3 rounded-xl border border-zinc-700/80 bg-zinc-950/80 p-3"
                  >
                    <Link href={`/p/${encodeURIComponent(p.pathSlug)}`} className="shrink-0">
                      {img ? (
                        <img
                          src={img}
                          alt=""
                          className="h-16 w-14 rounded-lg border border-zinc-700 object-cover"
                        />
                      ) : null}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold text-zinc-100">{p.title}</p>
                      <p className="mt-1 text-sm font-bold text-[#d4af37]">{price.toFixed(2)} TND</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addLine({
                          sku: p.sku,
                          title: p.title,
                          unitPrice: price,
                          pathSlug: p.pathSlug,
                          imageUrl: p.imageUrl,
                        });
                        setQuickAddToast(`${p.title} ajouté au panier`);
                        window.setTimeout(() => setQuickAddToast(null), 2200);
                      }}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d4af37]/40 bg-[#d4af37]/15 text-lg font-bold text-[#d4af37] transition hover:bg-[#d4af37]/25"
                      aria-label={`Ajouter ${p.title}`}
                    >
                      +
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        <div className="mt-8 rounded-2xl border border-zinc-200/90 bg-gradient-to-br from-white to-zinc-50 p-6 shadow-sm dark:border-zinc-700 dark:from-zinc-900/60 dark:to-zinc-950/40 sm:p-8 md:mt-10">
          <div className="flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <div className="flex justify-between">
              <span>Sous-total</span>
              <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
                {subtotal.toFixed(2)} TND
              </span>
            </div>
            {goalDiscountTnd > 0 ? (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>Remise objectif</span>
                <span className="font-semibold tabular-nums">−{goalDiscountTnd.toFixed(2)} TND</span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span>Montant articles</span>
              <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
                {subtotalAfterGoal.toFixed(2)} TND
              </span>
            </div>
            <div className="flex justify-between">
              <span>Livraison</span>
              <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
                {freeShippingUnlocked ? "Offerte" : `${shippingDisplay.toFixed(2)} TND`}
              </span>
            </div>
            <div className="mt-2 flex justify-between border-t border-zinc-200 pt-3 text-base font-bold dark:border-zinc-600">
              <span className="text-zinc-900 dark:text-white">Total estimé</span>
              <span className="tabular-nums text-zinc-900 dark:text-white">{estimatedTotal.toFixed(2)} TND</span>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            {!catalogReady ? (
              <p className="text-sm text-zinc-500">Vérification des stocks (base de données)…</p>
            ) : stockBlocked ? (
              <p className="max-w-md text-sm text-red-700 dark:text-red-300">
                Impossible de commander : corrigez ou retirez les lignes en rupture de stock ou en quantité
                trop élevée.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
              {!catalogReady ? (
                <span className="inline-flex justify-center rounded-full bg-zinc-200 px-8 py-3 text-sm font-bold text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400">
                  Passer au paiement
                </span>
              ) : stockBlocked ? (
                <span className="inline-flex cursor-not-allowed justify-center rounded-full bg-zinc-300 px-8 py-3 text-sm font-bold text-zinc-600 dark:bg-zinc-700 dark:text-zinc-400">
                  Passer au paiement
                </span>
              ) : (
                <Link href="/commande" className={tarajiCtaClass("md")}>
                  Passer au paiement sécurisé
                </Link>
              )}
            </div>
          </div>
        </div>

      {quickAddToast ? (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-[96] -translate-x-1/2">
          <p className="rounded-xl border border-emerald-300/60 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 shadow-xl shadow-black/30">
            {quickAddToast}
          </p>
        </div>
      ) : null}
    </ClientAccountPageShell>
  );
}
