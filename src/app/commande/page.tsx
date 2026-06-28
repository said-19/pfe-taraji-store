"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../contexts/auth-context";
import { cartLineKey, useCart } from "../../contexts/cart-context";
import { cartHasStockBlockers, cartLinesStockInfo } from "../../lib/cart-stock";
import {
  checkoutGuestOrder,
  checkoutOrder,
  submitCartAbandonmentFeedback,
} from "../../lib/orders-api";
import { COD_DELIVERY_FEE_TND } from "../../lib/order-status-fr";
import { fetchStockSnapshot, type ProductStockSnapshot } from "../../lib/products-api";
import { CartGoalBar } from "../../components/cart-goal-bar";
import {
  computeCartGoalClientTotals,
  parseCartGoalFromLayout,
  type CartGoalConfig,
} from "../../lib/cart-goal";
import { fetchSiteLayoutPublic, validateCouponCode } from "../../lib/site-api";
import { tarajiCtaClass } from "../../lib/taraji-cta";

/** Délai sans validation avant proposition d’indiquer pourquoi la commande est en pause. */
const CHECKOUT_ABANDON_PROMPT_MS = 3 * 60 * 1000;
const CHECKOUT_ABANDON_SESSION_KEY = "taraji_checkout_abandon_prompt_closed";

const ABANDON_REASON_OPTIONS: { id: string; label: string }[] = [
  { id: "price", label: "Prix ou budget" },
  { id: "shipping", label: "Livraison (frais, délai, zone)" },
  { id: "payment", label: "Paiement ou étape de paiement" },
  { id: "need_time", label: "Je dois réfléchir ou comparer" },
  { id: "technical", label: "Problème technique sur le site" },
  { id: "other", label: "Autre (champ libre ci-dessous)" },
];

export default function CommandePage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { lines, ready, subtotal, clear } = useCart();
  const [checkoutCoupon, setCheckoutCoupon] = useState<{
    code: string;
    discountTnd: number;
  } | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponErr, setCouponErr] = useState<string | null>(null);
  const couponDiscountTnd = checkoutCoupon?.discountTnd ?? 0;
  const merchandiseSubtotal = useMemo(
    () => Math.round(Math.max(0, subtotal - couponDiscountTnd) * 100) / 100,
    [subtotal, couponDiscountTnd],
  );
  const [stockFromDb, setStockFromDb] = useState<ProductStockSnapshot[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);
  const skuKey = useMemo(
    () =>
      [...new Set(lines.map((l) => l.sku))]
        .sort()
        .join("|"),
    [lines],
  );

  useEffect(() => {
    if (!ready || lines.length === 0) {
      setStockFromDb([]);
      setCatalogReady(true);
      return;
    }
    setCatalogReady(false);
    const skus = [...new Set(lines.map((l) => l.sku))];
    void fetchStockSnapshot(skus)
      .then((rows) => {
        setStockFromDb(rows);
        setCatalogReady(true);
      })
      .catch(() => {
        setStockFromDb([]);
        setCatalogReady(true);
      });
  }, [ready, lines.length, skuKey]);

  const stockInfos = useMemo(
    () => (catalogReady ? cartLinesStockInfo(lines, stockFromDb) : []),
    [catalogReady, lines, stockFromDb],
  );
  const stockBlocked = catalogReady && cartHasStockBlockers(stockInfos);
  const hasPersonalizedJersey = useMemo(
    () => lines.some((l) => Boolean(l.flocage)),
    [lines],
  );
  const [paymentMethod, setPaymentMethod] = useState<
    "online_products_cod_8" | "cash_on_delivery"
  >("online_products_cod_8");
  const [fullName, setFullName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** Obligation explicite avant envoi (livraison + mode de paiement). */
  const [confirmCommande, setConfirmCommande] = useState(false);
  const [showAbandonModal, setShowAbandonModal] = useState(false);
  const [abandonReasons, setAbandonReasons] = useState<string[]>([]);
  const [abandonOther, setAbandonOther] = useState("");
  const [abandonSubmitting, setAbandonSubmitting] = useState(false);
  const [abandonError, setAbandonError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    orderNumber: string;
    status: string;
    paymentMethod: string;
  } | null>(null);
  const [goal, setGoal] = useState<CartGoalConfig>({
    enabled: false,
    type: "free_shipping",
    target: 120,
    rewardValue: 0,
    rewardLabel: "",
  });
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");
  const orderCompletedRef = useRef(false);

  useEffect(() => {
    if (!loading && user?.role === "ADMIN") {
      router.replace("/admin");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
      if (name) setFullName((prev) => (prev ? prev : name));
    }
  }, [user]);

  useEffect(() => {
    if (hasPersonalizedJersey) {
      setPaymentMethod("online_products_cod_8");
    }
  }, [hasPersonalizedJersey]);

  useEffect(() => {
    setConfirmCommande(false);
  }, [paymentMethod]);

  useEffect(() => {
    void (async () => {
      try {
        const layout = await fetchSiteLayoutPublic();
        setGoal(parseCartGoalFromLayout(layout));
      } catch {
        /* défauts */
      }
    })();
  }, []);

  /** Recalcule la remise si le panier change (ex. % ) et retire le code s’il devient invalide. */
  useEffect(() => {
    if (!checkoutCoupon?.code) return;
    const code = checkoutCoupon.code;
    let cancelled = false;
    void (async () => {
      try {
        const r = await validateCouponCode(
          code,
          subtotal,
          lines.map((l) => ({ sku: l.sku, qty: l.qty, unitPrice: l.unitPrice })),
        );
        if (cancelled) return;
        if (!r.valid || r.discountTnd <= 0) {
          setCheckoutCoupon(null);
          return;
        }
        const discountTnd = Math.round(Math.min(r.discountTnd, subtotal) * 100) / 100;
        setCheckoutCoupon((prev) => {
          if (!prev || prev.code !== code) return prev;
          if (Math.abs(prev.discountTnd - discountTnd) < 0.005) return prev;
          return { ...prev, discountTnd };
        });
      } catch {
        if (!cancelled) setCheckoutCoupon(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [subtotal, checkoutCoupon?.code]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!ready || lines.length === 0 || orderCompletedRef.current) return;
    if (window.sessionStorage.getItem(CHECKOUT_ABANDON_SESSION_KEY)) return;
    const t = window.setTimeout(() => {
      if (orderCompletedRef.current) return;
      if (window.sessionStorage.getItem(CHECKOUT_ABANDON_SESSION_KEY)) return;
      setShowAbandonModal(true);
    }, CHECKOUT_ABANDON_PROMPT_MS);
    return () => window.clearTimeout(t);
  }, [ready, lines.length, skuKey]);

  function closeAbandonModal(markHandled: boolean) {
    setShowAbandonModal(false);
    setAbandonError(null);
    if (markHandled && typeof window !== "undefined") {
      window.sessionStorage.setItem(CHECKOUT_ABANDON_SESSION_KEY, "1");
    }
  }

  function toggleAbandonReason(id: string) {
    setAbandonReasons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function applyCheckoutCoupon() {
    setCouponErr(null);
    const raw = couponInput.trim();
    if (!raw) {
      setCouponErr("Saisissez un code.");
      return;
    }
    const upper = raw.toUpperCase();
    if (checkoutCoupon) {
      if (upper === checkoutCoupon.code) {
        setCouponErr("Ce code est déjà appliqué (un seul code par commande).");
        return;
      }
      setCouponErr("Un seul code promo par commande. Retirez le code actuel pour en utiliser un autre.");
      return;
    }
    setCouponBusy(true);
    try {
      const r = await validateCouponCode(
        raw,
        subtotal,
        lines.map((l) => ({ sku: l.sku, qty: l.qty, unitPrice: l.unitPrice })),
      );
      if (!r.valid) {
        setCouponErr(r.message ?? "Code non valide.");
        return;
      }
      const discountTnd = Math.min(r.discountTnd, subtotal);
      setCheckoutCoupon({ code: upper, discountTnd });
      setCouponOpen(false);
      setCouponInput("");
    } catch (e) {
      setCouponErr(e instanceof Error ? e.message : "Vérification impossible.");
    } finally {
      setCouponBusy(false);
    }
  }

  async function submitAbandonFeedback() {
    setAbandonError(null);
    if (abandonReasons.length === 0) {
      setAbandonError("Cochez au moins une suggestion ou « Autre ».");
      return;
    }
    if (abandonReasons.includes("other") && !abandonOther.trim()) {
      setAbandonError("Précisez votre motif pour « Autre ».");
      return;
    }
    setAbandonSubmitting(true);
    try {
      await submitCartAbandonmentFeedback({
        email: (user?.email ?? guestEmail.trim()) || undefined,
        phone: phone.trim() || undefined,
        reasons: abandonReasons,
        otherText: abandonOther.trim() || undefined,
        step: "checkout",
        subtotalTnd: merchandiseAfterGoal,
        itemTitles: lines.map((l) => l.title).filter(Boolean),
      });
      closeAbandonModal(true);
    } catch (e) {
      setAbandonError(e instanceof Error ? e.message : "Envoi impossible.");
    } finally {
      setAbandonSubmitting(false);
    }
  }

  if (loading || user?.role === "ADMIN") {
    return <div className="p-8 text-center text-zinc-500">Chargement…</div>;
  }

  if (successInfo) {
    const confirmed = successInfo.status === "confirmed";
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
          {confirmed ? "Commande confirmée" : "Commande enregistrée"}
        </h1>
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          Référence : <span className="font-mono font-semibold">{successInfo.orderNumber}</span>
        </p>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {confirmed
            ? successInfo.paymentMethod === "online_products_cod_8"
              ? "Paiement en ligne enregistré. Conservez la référence ; notre équipe vous contactera pour la livraison."
              : "Conservez cette référence. Notre équipe vous contactera pour le suivi de la livraison."
            : "Votre commande est en attente de paiement en ligne des articles. Finalisez depuis votre compte (« Mes commandes ») ou contactez-nous avec cette référence."}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className={tarajiCtaClass("md")}
          >
            Continuer les achats
          </Link>
        </div>
      </div>
    );
  }

  const {
    goalDiscountTnd,
    merchandiseAfterGoal,
    freeShippingUnlocked,
    remainingForTarget,
    targetProgress,
  } = computeCartGoalClientTotals(goal, merchandiseSubtotal);
  const shipping = freeShippingUnlocked ? 0 : COD_DELIVERY_FEE_TND;
  const totalOrder = Math.round((merchandiseAfterGoal + shipping) * 100) / 100;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!ready || lines.length === 0) {
      setError("Votre panier est vide.");
      return;
    }
    if (!catalogReady) {
      setError("Vérification du stock en cours, veuillez patienter.");
      return;
    }
    if (stockBlocked) {
      setError(
        "Rupture de stock ou quantité non disponible : modifiez votre panier avant de commander.",
      );
      return;
    }
    if (!fullName.trim() || !phone.trim() || !address.trim() || !city.trim()) {
      setError("Renseignez toutes les informations de livraison.");
      return;
    }
    if (!user && !guestEmail.trim()) {
      setError("Renseignez votre email pour recevoir la confirmation.");
      return;
    }
    if (hasPersonalizedJersey && paymentMethod !== "online_products_cod_8") {
      setError("Pour un maillot personnalisé, le paiement des articles en ligne est obligatoire.");
      return;
    }
    let simulateOnlineCard = false;
    if (paymentMethod === "online_products_cod_8") {
      const pan = cardNumber.replace(/\D/g, "");
      const exp = cardExpiry.trim();
      const cvc = cardCvc.replace(/\D/g, "");
      const expOk = /^\d{2}\s*\/\s*\d{2}$/.test(exp);
      if (pan.length < 16 || !expOk || cvc.length < 3) {
        setError(
          "Paiement en ligne : complétez les informations carte (16 chiffres minimum, expiration MM/AA, cryptogramme).",
        );
        return;
      }
      simulateOnlineCard = true;
    }
    setSubmitting(true);
    orderCompletedRef.current = true;
    setShowAbandonModal(false);
    try {
      const body = {
        items: lines.map((l) => ({
          sku: l.sku,
          qty: l.qty,
          size: l.size,
          color: l.color,
          flocage: l.flocage,
        })),
        paymentMethod,
        deliveryFullName: fullName.trim(),
        deliveryPhone: phone.trim(),
        deliveryAddressLine: address.trim(),
        deliveryCity: city.trim(),
        email: user?.email ?? guestEmail.trim(),
        simulateOnlineCard,
        ...(checkoutCoupon ? { couponCode: checkoutCoupon.code } : {}),
      };
      const order = user ? await checkoutOrder(body) : await checkoutGuestOrder(body);
      clear();
      const orderRef =
        (typeof order.orderNumber === "string" && order.orderNumber.trim()) ||
        (order._id != null ? String(order._id).trim() : "");
      if (!orderRef.trim()) {
        setError("La commande a été créée mais la référence est manquante. Consultez « Mes commandes ».");
        return;
      }
      setSuccessInfo({
        orderNumber: orderRef.trim(),
        status: order.status ?? "",
        paymentMethod: order.paymentMethod ?? paymentMethod,
      });
    } catch (err) {
      orderCompletedRef.current = false;
      setError(err instanceof Error ? err.message : "Échec de la commande.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready) {
    return <div className="p-8 text-center text-zinc-500">Chargement du panier…</div>;
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-zinc-600">Panier vide.</p>
        <Link href="/panier" className="mt-4 inline-block text-red-700 underline">
          Retour au panier
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-100 via-white to-zinc-100 px-4 py-10 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white md:text-3xl">
              Finaliser la commande
            </h1>
            <p className="mt-1 max-w-xl text-sm text-zinc-600 dark:text-zinc-400">
              {paymentMethod === "online_products_cod_8" ? (
                <>
                  Articles <strong>{merchandiseAfterGoal.toFixed(2)} TND</strong> (en ligne) +{" "}
                  <strong>{shipping.toFixed(2)} TND</strong> au livreur — total{" "}
                  <strong>{totalOrder.toFixed(2)} TND</strong>
                </>
              ) : (
                <>
                  Total à remettre au livreur : <strong>{totalOrder.toFixed(2)} TND</strong> (articles +{" "}
                  livraison)
                </>
              )}
            </p>
          </div>
          <Link
            href="/panier"
            className="text-sm font-semibold text-[#1e3a5f] underline-offset-2 hover:underline dark:text-[#93c5fd]"
          >
            Retour au panier
          </Link>
        </div>

        <CartGoalBar
          goal={goal}
          remainingForTarget={remainingForTarget}
          targetProgress={targetProgress}
        />

        {hasPersonalizedJersey ? (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
            Article personnalisé dans le panier : le montant de livraison reste à régler au livreur.
          </p>
        ) : null}

        {!catalogReady ? (
          <p className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-600 dark:border-zinc-600 dark:bg-zinc-900/50 dark:text-zinc-300">
            Vérification des stocks sur la base de données…
          </p>
        ) : stockBlocked ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-100">
            <p className="font-semibold">Impossible de valider la commande</p>
            <ul className="mt-2 list-inside list-disc space-y-1">
              {stockInfos
                .filter((i) => i.isRupture || i.isInsufficient)
                .map((i) => (
                  <li key={i.key}>
                    <span className="font-medium">{i.title}</span>
                    {i.isRupture ? (
                      <span className="ml-1">
                        —{" "}
                        {i.missingProduct
                          ? "article indisponible"
                          : "rupture de stock pour cette référence / taille"}
                      </span>
                    ) : null}
                    {i.isInsufficient ? (
                      <span className="ml-1">
                        — stock insuffisant ({i.available} disponible(s), vous en demandez {i.requested})
                      </span>
                    ) : null}
                  </li>
                ))}
            </ul>
            <Link
              href="/panier"
              className="mt-3 inline-block font-semibold text-red-800 underline underline-offset-2 dark:text-red-200"
            >
              Retour au panier
            </Link>
          </div>
        ) : null}

        <form
          onSubmit={(e) => void onSubmit(e)}
          className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,400px)]"
        >
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white/90 p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/60">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Détails de facturation</h2>
              {!user ? (
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  Client de retour ?{" "}
                  <Link
                    href="/login?redirect=%2Fcommande"
                    className="font-semibold text-[#b91c1c] underline-offset-2 hover:underline"
                  >
                    Cliquez ici pour vous connecter
                  </Link>
                </p>
              ) : null}
              <div className="mt-5 space-y-4">
                {!user ? (
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                      Email <span className="text-red-600">*</span>
                    </label>
                    <input
                      required
                      type="email"
                      placeholder="vous@exemple.com"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    />
                  </div>
                ) : null}
                <div>
                  <label className="text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                    Nom complet <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    placeholder="Prénom et nom"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                    Téléphone <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    type="tel"
                    placeholder="Ex. 20 123 456"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                    Adresse <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    placeholder="Numéro et rue"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                    Ville <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    placeholder="Ville"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  />
                </div>
              </div>
            </div>

            {error ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-100">
                {error}
              </p>
            ) : null}

            <label className="flex cursor-pointer gap-3 rounded-2xl border border-zinc-200 bg-white/80 p-4 text-sm dark:border-zinc-700 dark:bg-zinc-900/40">
              <input
                type="checkbox"
                checked={confirmCommande}
                onChange={(e) => setConfirmCommande(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-400"
              />
              <span className="text-zinc-800 dark:text-zinc-200">
                Je confirme ma commande, les informations de livraison et le mode de paiement sélectionné
                {paymentMethod === "online_products_cod_8"
                  ? " (articles payés en ligne, solde au livreur pour la livraison)."
                  : " (total à régler au livreur à la livraison)."}
              </span>
            </label>

            <div className="flex flex-wrap gap-3 pb-8 lg:pb-0">
              <button
                type="submit"
                disabled={submitting || !catalogReady || stockBlocked || !confirmCommande}
                className={tarajiCtaClass("lg", { className: "w-full max-w-md sm:w-auto" })}
              >
                {submitting
                  ? "Envoi…"
                  : !catalogReady
                    ? "Vérification du stock…"
                    : stockBlocked
                      ? "Rupture de stock"
                      : "Commander"}
              </button>
            </div>
          </div>

          <aside className="space-y-5 lg:pt-1">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/70">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">Votre commande</h2>
              <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
                {lines.map((line) => {
                  const unit = line.unitPrice;
                  const lineTotal = Math.round(unit * line.qty * 100) / 100;
                  const opts = [line.size, line.color].filter(Boolean).join(" · ");
                  return (
                    <li
                      key={cartLineKey(line)}
                      className="flex gap-3 py-3 first:pt-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-zinc-900 dark:text-white">{line.title}</p>
                        {opts ? <p className="mt-0.5 text-xs text-zinc-500">{opts}</p> : null}
                        <p className="mt-1 text-xs text-zinc-500">× {line.qty}</p>
                      </div>
                      <p className="shrink-0 text-sm font-bold tabular-nums text-zinc-900 dark:text-white">
                        {lineTotal.toFixed(2)} TND
                      </p>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4 space-y-2 border-t border-zinc-200 pt-4 text-sm dark:border-zinc-700">
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Sous-total catalogue</span>
                  <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
                    {subtotal.toFixed(2)} TND
                  </span>
                </div>
                {couponDiscountTnd > 0 && checkoutCoupon ? (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Code {checkoutCoupon.code}</span>
                    <span className="font-semibold tabular-nums">
                      −{couponDiscountTnd.toFixed(2)} TND
                    </span>
                  </div>
                ) : null}
                {goalDiscountTnd > 0 ? (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Remise objectif</span>
                    <span className="font-semibold tabular-nums">−{goalDiscountTnd.toFixed(2)} TND</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Montant articles</span>
                  <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
                    {merchandiseAfterGoal.toFixed(2)} TND
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Livraison</span>
                  <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
                    {freeShippingUnlocked ? "Offerte" : `${shipping.toFixed(2)} TND`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-bold dark:border-zinc-700">
                  <span className="text-zinc-900 dark:text-white">Total</span>
                  <span className="tabular-nums text-zinc-900 dark:text-white">{totalOrder.toFixed(2)} TND</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white/90 p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/60">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Un seul code promo par commande — la remise est appliquée une fois sur le sous-total.
              </p>
              {!checkoutCoupon ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCouponOpen((o) => !o);
                      setCouponErr(null);
                    }}
                    className="mt-2 text-left text-sm text-zinc-600 dark:text-zinc-400"
                  >
                    Vous avez un coupon ?{" "}
                    <span className="font-bold text-zinc-900 dark:text-white">
                      Cliquez ici pour entrer votre code
                    </span>
                  </button>
                  {couponOpen ? (
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1">
                        <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                          Code promo
                        </label>
                        <input
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Ex. ETE2026"
                          className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={couponBusy}
                        onClick={() => void applyCheckoutCoupon()}
                        className={tarajiCtaClass("sm")}
                      >
                        {couponBusy ? "Vérification…" : "Appliquer"}
                      </button>
                    </div>
                  ) : null}
                  {couponErr && couponOpen ? <p className="mt-2 text-sm text-red-600">{couponErr}</p> : null}
                </>
              ) : (
                <div className="mt-3">
                  <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                    Code <strong>{checkoutCoupon.code}</strong> appliqué (−{couponDiscountTnd.toFixed(2)} TND).{" "}
                    <button
                      type="button"
                      className="ml-2 font-semibold underline"
                      onClick={() => {
                        setCheckoutCoupon(null);
                        setCouponInput("");
                        setCouponErr(null);
                        setCouponOpen(false);
                      }}
                    >
                      Retirer
                    </button>
                  </p>
                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    Pour utiliser un autre code, retirez d’abord celui-ci.
                  </p>
                </div>
              )}
            </div>

            <fieldset className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900/60">
              <legend className="px-1 text-sm font-bold text-zinc-900 dark:text-white">Paiement</legend>
              <label className="flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-600">
                <input
                  type="radio"
                  name="pay"
                  checked={paymentMethod === "online_products_cod_8"}
                  onChange={() => setPaymentMethod("online_products_cod_8")}
                />
                <span>
                  Carte bancaire — articles en ligne, puis {COD_DELIVERY_FEE_TND} TND au livreur
                </span>
              </label>
              <label className="flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-600">
                <input
                  type="radio"
                  name="pay"
                  checked={paymentMethod === "cash_on_delivery"}
                  disabled={hasPersonalizedJersey}
                  onChange={() => setPaymentMethod("cash_on_delivery")}
                />
                <span>
                  Paiement à la livraison (total {totalOrder.toFixed(2)} TND au livreur)
                  {hasPersonalizedJersey ? " — indisponible avec maillot personnalisé" : ""}
                </span>
              </label>
            </fieldset>

            {paymentMethod === "online_products_cod_8" ? (
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-600 dark:bg-zinc-950/80">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Paiement carte bancaire</h3>
                <div className="mt-4 space-y-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Numéro de carte"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-900"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="MM / AA"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-900"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="CVC"
                      value={cardCvc}
                      onChange={(e) => setCardCvc(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-900"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Vos données personnelles sont utilisées pour traiter votre commande. Consultez notre politique
              de confidentialité pour plus d&apos;informations.
            </p>
          </aside>
        </form>

      {showAbandonModal ? (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/55"
            aria-label="Fermer"
            onClick={() => closeAbandonModal(true)}
          />
          <div
            className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-600 dark:bg-zinc-900"
            role="dialog"
            aria-modal="true"
            aria-labelledby="abandon-title"
          >
            <h2 id="abandon-title" className="text-lg font-bold text-zinc-900 dark:text-white">
              Vous hésitez encore ?
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Aidez-nous à comprendre ce qui bloque. Vous pouvez cocher plusieurs motifs et préciser en
              texte libre.
            </p>
            <ul className="mt-4 space-y-2">
              {ABANDON_REASON_OPTIONS.map((opt) => (
                <li key={opt.id}>
                  <label className="flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-600">
                    <input
                      type="checkbox"
                      checked={abandonReasons.includes(opt.id)}
                      onChange={() => toggleAbandonReason(opt.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-400"
                    />
                    <span className="text-zinc-800 dark:text-zinc-200">{opt.label}</span>
                  </label>
                </li>
              ))}
            </ul>
            <textarea
              value={abandonOther}
              onChange={(e) => setAbandonOther(e.target.value)}
              placeholder="Précisions (obligatoire si « Autre » est coché)"
              rows={3}
              className="mt-3 w-full resize-y rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
            {abandonError ? (
              <p className="mt-2 text-sm text-red-700 dark:text-red-300">{abandonError}</p>
            ) : null}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => closeAbandonModal(true)}
                className="rounded-full border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-600"
              >
                Plus tard
              </button>
              <button
                type="button"
                disabled={abandonSubmitting}
                onClick={() => void submitAbandonFeedback()}
                className={tarajiCtaClass("md")}
              >
                {abandonSubmitting ? "Envoi…" : "Envoyer"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      </div>
    </div>
  );
}
