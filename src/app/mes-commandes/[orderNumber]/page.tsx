"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ClientAccountPageShell,
  clientAccountFullScreenLoadingClass,
  clientAccountSectionClass,
} from "../../../components/client-account-page-shell";
import { useAuth } from "../../../contexts/auth-context";
import {
  completeOnlinePayment,
  fetchOrder,
  type ClientOrder,
} from "../../../lib/orders-api";
import {
  COD_DELIVERY_FEE_TND,
  orderStatusLabelFr,
  paymentMethodLabelFr,
} from "../../../lib/order-status-fr";
import { formatColorLabel } from "../../../lib/color-map";

export default function CommandeDetailPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const raw = params.orderNumber;
  const orderNumber = useMemo(() => {
    const s = (typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "").trim();
    if (!s) return "";
    try {
      return decodeURIComponent(s).trim();
    } catch {
      return s;
    }
  }, [raw]);
  const isNew = searchParams.get("new") === "1";

  const { user, loading } = useAuth();
  const [order, setOrder] = useState<ClientOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!loading && user?.role === "ADMIN") {
      router.replace("/admin");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || user.role === "ADMIN" || !orderNumber) return;
    void (async () => {
      try {
        setOrder(await fetchOrder(orderNumber));
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur");
        setOrder(null);
      }
    })();
  }, [user, orderNumber]);

  async function handlePay() {
    if (!orderNumber) return;
    setPaying(true);
    setError(null);
    try {
      setOrder(await completeOnlinePayment(orderNumber));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setPaying(false);
    }
  }

  if (loading || !user || user.role === "ADMIN") {
    return <div className="p-8 text-center">Chargement…</div>;
  }

  if (error && !order) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-600">{error}</p>
        <Link href="/mes-commandes" className="mt-4 inline-block underline">
          Retour
        </Link>
      </div>
    );
  }

  if (!order) {
    return <div className="p-8 text-center">Chargement…</div>;
  }

  const showPay =
    order.status === "awaiting_payment" &&
    (order.paymentMethod === "online_products_cod_8" ||
      order.paymentMethod === "clic_to_pay");

  return (
    <ClientAccountPageShell
      title={`Commande ${order.orderNumber}`}
      subtitle={
        <>
          <span className="font-medium text-zinc-800 dark:text-zinc-200">
            {orderStatusLabelFr(order.status, order.paymentMethod)}
          </span>
          <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">
            Mode : {paymentMethodLabelFr(order.paymentMethod)}
          </span>
        </>
      }
    >
      <section className={`${clientAccountSectionClass} space-y-6`}>
        {isNew ? (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-100">
            Commande confirmée.
            {showPay ? " Finalisez le paiement en ligne des articles ci-dessous." : ""}
          </p>
        ) : null}

        <ul className="space-y-2 border-t border-zinc-200 pt-6 dark:border-zinc-700">
          {(order.items ?? []).map((i, idx) => (
            <li
              key={`${i.sku}-${i.size}-${i.color}-${idx}-${i.flocageName ?? ""}`}
              className="flex justify-between text-sm"
            >
              <span>
                {i.title} × {i.qty}
                {i.color ? (
                  <span className="block text-xs text-zinc-500">
                    {formatColorLabel(i.color)}
                  </span>
                ) : null}
                {i.flocageName && i.flocageNumber ? (
                  <span className="block text-xs font-medium text-[#b45309] dark:text-[#d4af37]">
                    Flocage : {i.flocageName} n°{i.flocageNumber}
                    {i.flocageMode === "player" ? " (joueur)" : " (perso)"}
                    {i.flocageFeeTnd != null
                      ? ` — +${i.flocageFeeTnd} TND / unité`
                      : ""}
                  </span>
                ) : null}
              </span>
              <span>{(i.unitPrice * i.qty).toFixed(2)} TND</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t border-zinc-200 pt-4 text-sm dark:border-zinc-700">
        {order.paymentMethod === "online_products_cod_8" ? (
          <>
            <p className="flex justify-between">
              <span>Articles (en ligne)</span>
              <span>{(order.onlineCheckoutTnd ?? order.subtotalTnd ?? 0).toFixed(2)} TND</span>
            </p>
            <p className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>Au livreur à la livraison</span>
              <span>
                {(order.courierCashDueTnd ?? COD_DELIVERY_FEE_TND).toFixed(2)} TND
              </span>
            </p>
            <p className="flex justify-between font-bold">
              <span>Total commande</span>
              <span>{order.totalTnd?.toFixed(2)} TND</span>
            </p>
          </>
        ) : order.paymentMethod === "clic_to_pay" ? (
          <p className="text-right font-bold">
            Total réglé en ligne {order.totalTnd?.toFixed(2)} TND
          </p>
        ) : (
          <p className="text-right font-bold">
            Total au livreur {order.totalTnd?.toFixed(2)} TND
          </p>
        )}
        </div>

        {showPay ? (
          <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 dark:bg-violet-950/20">
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button
              type="button"
              disabled={paying}
              onClick={() => void handlePay()}
              className="mt-3 rounded-full bg-violet-700 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {paying ? "…" : "Finaliser le paiement en ligne"}
            </button>
          </div>
        ) : null}
      </section>

      <Link
        href="/mes-commandes"
        className="mt-8 inline-block text-sm font-semibold text-[#b45309] underline-offset-4 hover:underline dark:text-[#d4af37] md:mt-10"
      >
        ← Toutes mes commandes
      </Link>
    </ClientAccountPageShell>
  );
}
