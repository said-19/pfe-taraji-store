"use client";

import { useEffect, useMemo, useState } from "react";
import { adminGet, adminPost } from "../../lib/admin-api";
import { adminPageHeader, adminPageTitle, adminSectionTitle } from "../../lib/admin-ui";

type OrderLine = { sku?: string; title?: string; qty?: number };
type RecentOrder = {
  orderNumber?: string;
  totalTnd?: number;
  status?: string;
  paymentMethod?: string;
  items?: OrderLine[];
};

type BestRow = { sku: string; qty: number; title: string };
type RevenueDay = { day: string; amountTnd: number };
type StatusCount = { status: string; count: number };
type WishlistRow = {
  id: string;
  createdAt: string;
  sku: string;
  productTitle: string;
  userEmail: string;
  userName: string;
};

type CartAbandonmentRow = {
  id: string;
  email: string;
  phone?: string;
  reasons: string[];
  otherText?: string;
  step?: string;
  subtotalTnd?: number;
  lineCount?: number;
  itemTitles?: string[];
  createdAt?: string;
};

type Summary = {
  revenue30: number;
  revenuePeriods?: {
    p7?: number;
    p30?: number;
    p90?: number;
  };
  recentOrders: RecentOrder[];
  bestSkus: BestRow[];
  revenueDaily: RevenueDay[];
  statusCounts: StatusCount[];
  wishlists: WishlistRow[];
  wishlistStats?: {
    total: number;
    uniqueUsers: number;
    uniqueProducts: number;
    topSkus: { sku: string; title: string; count: number }[];
  };
  cartAbandonments: CartAbandonmentRow[];
};

function abandonReasonLabelFr(id: string): string {
  const m: Record<string, string> = {
    price: "Prix / budget",
    shipping: "Livraison",
    payment: "Paiement",
    need_time: "Réflexion / comparaison",
    technical: "Problème technique",
    other: "Autre",
  };
  return m[id] ?? id;
}

function statusLabelFr(s: string): string {
  const m: Record<string, string> = {
    pending: "En attente (livreur)",
    awaiting_payment: "Attente paiement en ligne",
    paid: "Payée (articles)",
    confirmed: "Confirmée",
    preparing: "Préparation",
    shipped: "Expédiée",
    out_for_delivery: "En livraison",
    delivered: "Livrée",
    cancelled: "Annulée",
    manual: "Manuelle",
  };
  return m[s] ?? s;
}

function MiniRevenueBars({ data, days }: { data: RevenueDay[]; days: number }) {
  const visible = useMemo(() => {
    const since = Date.now() - days * 86400000;
    return data.filter((d) => {
      const t = new Date(`${d.day}T00:00:00`).getTime();
      return Number.isFinite(t) && t >= since;
    });
  }, [data, days]);
  const max = useMemo(
    () => Math.max(...visible.map((d) => d.amountTnd), 1e-6),
    [visible],
  );
  if (!visible.length) {
    return <p className="mt-2 text-xs text-zinc-500">Aucune donnée sur la période.</p>;
  }
  return (
    <div className="mt-3 flex h-36 items-end gap-0.5 border-b border-zinc-200 pb-0.5 dark:border-zinc-600">
      {visible.map((d) => {
        const px = Math.max(4, (d.amountTnd / max) * 120);
        return (
          <div
            key={d.day}
            className="flex min-w-0 flex-1 flex-col items-center justify-end"
            title={`${d.day} — ${d.amountTnd.toFixed(2)} TND (articles)`}
          >
            <div
              className="w-[55%] max-w-[18px] rounded-t bg-gradient-to-t from-amber-900 to-amber-500"
              style={{ height: `${px}px` }}
            />
            <span className="mt-1 truncate text-[8px] font-mono text-zinc-500">{d.day.slice(5)}</span>
          </div>
        );
      })}
    </div>
  );
}

function StatusBars({ rows }: { rows: StatusCount[] }) {
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <ul className="mt-2 space-y-2">
      {rows.map((r) => (
        <li key={r.status} className="text-xs">
          <div className="mb-0.5 flex justify-between gap-2 text-zinc-600 dark:text-zinc-400">
            <span>{statusLabelFr(r.status)}</span>
            <span className="shrink-0 font-mono font-semibold text-zinc-800 dark:text-zinc-200">
              {r.count}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
            <div
              className="h-full rounded-full bg-emerald-600"
              style={{ width: `${(r.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function BestSalesBars({ rows }: { rows: BestRow[] }) {
  const max = Math.max(...rows.map((r) => r.qty), 1);
  if (!rows.length) {
    return <p className="mt-2 text-xs text-zinc-500">Aucune vente sur la période.</p>;
  }
  return (
    <ul className="mt-2 space-y-2">
      {rows.map((r) => (
        <li key={r.sku} className="text-xs">
          <div className="mb-0.5 flex justify-between gap-2 text-zinc-700 dark:text-zinc-300">
            <span className="truncate">{r.title}</span>
            <span className="shrink-0 font-mono font-semibold">{r.qty} u.</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
            <div
              className="h-full rounded-full bg-amber-600"
              style={{ width: `${(r.qty / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AdminHomePage() {
  const [data, setData] = useState<Summary | null>(null);
  const [revenuePeriod, setRevenuePeriod] = useState<"p7" | "p30" | "p90">("p30");
  const [mailTarget, setMailTarget] = useState<CartAbandonmentRow | null>(null);
  const [mailSubject, setMailSubject] = useState("");
  const [mailMessage, setMailMessage] = useState("");
  const [mailSending, setMailSending] = useState(false);
  const [mailErr, setMailErr] = useState<string | null>(null);

  useEffect(() => {
    void adminGet<Summary>("/admin/dashboard/summary")
      .then((s) =>
        setData({
          ...s,
          cartAbandonments: Array.isArray(s.cartAbandonments) ? s.cartAbandonments : [],
        }),
      )
      .catch(() => setData(null));
  }, []);

  function openMailModal(row: CartAbandonmentRow) {
    setMailTarget(row);
    setMailSubject("Taraji Store — votre panier");
    setMailMessage(
      `Bonjour,\n\nNous avons bien reçu votre retour concernant votre commande en cours.\n\nN’hésitez pas à répondre à ce message ou à finaliser votre commande sur la boutique.\n\nCordialement,\nL’équipe Taraji Store`,
    );
    setMailErr(null);
  }

  async function sendMailToClient() {
    if (!mailTarget) return;
    setMailErr(null);
    if (!mailSubject.trim() || !mailMessage.trim()) {
      setMailErr("Renseignez l’objet et le message.");
      return;
    }
    setMailSending(true);
    try {
      await adminPost<{ ok: true }>(
        `/admin/cart-abandonment/${encodeURIComponent(mailTarget.id)}/send-mail`,
        { subject: mailSubject.trim(), message: mailMessage.trim() },
      );
      setMailTarget(null);
    } catch (e) {
      setMailErr(e instanceof Error ? e.message : "Échec d’envoi.");
    } finally {
      setMailSending(false);
    }
  }

  const stats = useMemo(() => {
    if (!data) return null;
    const awaitingCount = data.recentOrders.filter((o) => o.paymentMethod === "online_products_cod_8").length;
    const confirmedCount = data.recentOrders.filter((o) => o.paymentMethod === "cash_on_delivery").length;
    const totalRecent = data.recentOrders.length;
    const totalWishlists = data.wishlists.length;
    const abandonRows = data.cartAbandonments ?? [];
    const revenueByPeriod = {
      p7: data.revenuePeriods?.p7 ?? 0,
      p30: data.revenuePeriods?.p30 ?? data.revenue30 ?? 0,
      p90: data.revenuePeriods?.p90 ?? 0,
    };
    return { awaitingCount, confirmedCount, totalRecent, totalWishlists, abandonRows, revenueByPeriod };
  }, [data]);

  if (!data) {
    return <p className="text-zinc-500">Chargement du tableau de bord…</p>;
  }

  const { awaitingCount, confirmedCount, totalRecent, totalWishlists, abandonRows, revenueByPeriod } = stats!;
  const revenuePeriodLabel =
    revenuePeriod === "p7" ? "7 jours" : revenuePeriod === "p30" ? "30 jours" : "90 jours";

  return (
    <div className="space-y-8">
      {mailTarget ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Fermer"
            onClick={() => !mailSending && setMailTarget(null)}
          />
          <div className="relative w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-600 dark:bg-zinc-900">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">E-mail au client</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Destinataire : <span className="font-mono text-zinc-700 dark:text-zinc-300">{mailTarget.email}</span>
            </p>
            <label className="mt-4 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Objet
              <input
                value={mailSubject}
                onChange={(e) => setMailSubject(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Message
              <textarea
                value={mailMessage}
                onChange={(e) => setMailMessage(e.target.value)}
                rows={8}
                className="mt-1 w-full resize-y rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
              />
            </label>
            {mailErr ? <p className="mt-2 text-sm text-red-600">{mailErr}</p> : null}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={mailSending}
                onClick={() => setMailTarget(null)}
                className="rounded-full border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-600"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={mailSending}
                onClick={() => void sendMailToClient()}
                className="rounded-full bg-[#b91c1c] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {mailSending ? "Envoi…" : "Envoyer l’e-mail"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Tableau de bord</h1>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">CA (articles)</p>
            <select
              value={revenuePeriod}
              onChange={(e) => setRevenuePeriod(e.target.value as "p7" | "p30" | "p90")}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700"
            >
              <option value="p7">7 jours</option>
              <option value="p30">30 jours</option>
              <option value="p90">90 jours</option>
            </select>
          </div>
          <p className="mt-2 text-2xl font-bold text-[#8b5e00]">{revenueByPeriod[revenuePeriod].toFixed(2)} TND</p>
          <p className="mt-1 text-[10px] text-zinc-500">Hors frais de livraison</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Commandes récentes</p>
          <p className="mt-2 text-2xl font-bold text-zinc-900 dark:text-white">{totalRecent}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Paiement en ligne</p>
          <p className="mt-2 text-2xl font-bold text-amber-700">{awaitingCount}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Paiement à la livraison</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{confirmedCount}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/30">
          <h2 className={adminSectionTitle}>CA articles par jour ({revenuePeriodLabel})</h2>
          <p className="mt-1 text-[11px] text-zinc-500">
            Vue période: {revenueByPeriod[revenuePeriod].toFixed(2)} TND (cumul)
          </p>
          <MiniRevenueBars
            data={data.revenueDaily}
            days={revenuePeriod === "p7" ? 7 : revenuePeriod === "p30" ? 30 : 90}
          />
        </div>
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/30">
          <h2 className={adminSectionTitle}>Commandes par statut (30 j.)</h2>
          <StatusBars rows={data.statusCounts} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/30">
          <h2 className={adminSectionTitle}>Dernières commandes</h2>
          <ul className="mt-2 max-h-[min(55vh,22rem)] min-h-0 space-y-2 overflow-y-auto overscroll-contain pr-1 text-xs text-zinc-600 dark:text-zinc-400 [scrollbar-gutter:stable]">
            {data.recentOrders.map((o, idx) => {
              const titles = (o.items ?? [])
                .map((i) => i.title?.trim())
                .filter(Boolean)
                .slice(0, 3)
                .join(" · ");
              return (
                <li
                  key={o.orderNumber ?? `o-${idx}`}
                  className="rounded-lg border border-zinc-200/80 bg-white px-2 py-1.5 dark:border-zinc-600 dark:bg-zinc-900/50"
                >
                  <span className="font-mono text-[10px] text-amber-800 dark:text-amber-400">
                    {o.orderNumber}
                  </span>
                  <span className="mx-1 text-zinc-400">—</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {o.totalTnd?.toFixed(2)} TND
                  </span>
                  <span className="mx-1 text-zinc-400">—</span>
                  <span>{statusLabelFr(String(o.status))}</span>
                  {titles ? (
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {titles}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/30">
          <h2 className={adminSectionTitle}>Top ventes (90 j.)</h2>
          <BestSalesBars rows={data.bestSkus} />
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={adminSectionTitle}>Abandons de panier (retours clients)</h2>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-600">
            {abandonRows.length} entrées
          </span>
        </div>
        <p className="mt-1 text-[11px] text-zinc-500">
          Motifs saisis après un délai sur la page commande sans validation. Vous pouvez relancer le client
          par e-mail.
        </p>
        <div className="mt-2 max-h-[min(55vh,22rem)] min-h-0 overflow-y-auto overflow-x-auto overscroll-contain rounded-lg border border-zinc-200 bg-white [scrollbar-gutter:stable] dark:border-zinc-600 dark:bg-zinc-950/40">
          <table className="w-full min-w-[640px] border-collapse text-left text-[11px]">
            <thead className="sticky top-0 bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <tr>
                <th className="px-2 py-1.5 font-semibold">Date</th>
                <th className="px-2 py-1.5 font-semibold">E-mail</th>
                <th className="px-2 py-1.5 font-semibold">Téléphone</th>
                <th className="px-2 py-1.5 font-semibold">Motifs</th>
                <th className="px-2 py-1.5 font-semibold">Détail</th>
                <th className="px-2 py-1.5 font-semibold">Panier</th>
                <th className="px-2 py-1.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="text-zinc-700 dark:text-zinc-300">
              {abandonRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-zinc-500">
                    Aucun retour pour l’instant.
                  </td>
                </tr>
              ) : (
                abandonRows.map((r) => {
                  const reasonsFr = (r.reasons ?? []).map(abandonReasonLabelFr).join(", ");
                  const titles = (r.itemTitles ?? []).slice(0, 2).join(" · ");
                  return (
                    <tr key={r.id} className="border-t border-zinc-100 dark:border-zinc-800">
                      <td className="whitespace-nowrap px-2 py-1.5 font-mono text-[10px] text-zinc-500">
                        {r.createdAt
                          ? new Date(r.createdAt).toLocaleString("fr-FR", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </td>
                      <td className="max-w-[140px] truncate px-2 py-1.5">{r.email}</td>
                      <td className="max-w-[130px] truncate px-2 py-1.5 font-mono text-[10px]">
                        {r.phone?.trim() || "—"}
                      </td>
                      <td className="max-w-[180px] px-2 py-1.5 text-zinc-600">{reasonsFr || "—"}</td>
                      <td className="max-w-[200px] truncate px-2 py-1.5 text-zinc-500">
                        {r.otherText?.trim() || "—"}
                      </td>
                      <td className="max-w-[160px] px-2 py-1.5">
                        <span className="font-mono text-[10px]">
                          {r.subtotalTnd != null ? `${r.subtotalTnd.toFixed(2)} TND` : "—"}
                        </span>
                        {titles ? (
                          <p className="mt-0.5 line-clamp-2 text-[10px] text-zinc-500">{titles}</p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() => openMailModal(r)}
                          className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100"
                        >
                          E-mail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={adminSectionTitle}>Listes de souhaits clients</h2>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-600">
            {totalWishlists} lignes
          </span>
        </div>
        <div className="mt-2 max-h-[min(55vh,22rem)] min-h-0 overflow-y-auto overflow-x-auto overscroll-contain rounded-lg border border-zinc-200 bg-white [scrollbar-gutter:stable] dark:border-zinc-600 dark:bg-zinc-950/40">
          <table className="w-full min-w-[520px] border-collapse text-left text-[11px]">
            <thead className="sticky top-0 bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <tr>
                <th className="px-2 py-1.5 font-semibold">Date</th>
                <th className="px-2 py-1.5 font-semibold">Client</th>
                <th className="px-2 py-1.5 font-semibold">E-mail</th>
                <th className="px-2 py-1.5 font-semibold">Produit</th>
                <th className="px-2 py-1.5 font-mono font-semibold">SKU</th>
              </tr>
            </thead>
            <tbody className="text-zinc-700 dark:text-zinc-300">
              {data.wishlists.map((w) => (
                <tr key={w.id} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="whitespace-nowrap px-2 py-1 font-mono text-[10px] text-zinc-500">
                    {new Date(w.createdAt).toLocaleString("fr-FR", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="max-w-[120px] truncate px-2 py-1">{w.userName}</td>
                  <td className="max-w-[160px] truncate px-2 py-1 text-zinc-500">{w.userEmail}</td>
                  <td className="max-w-[200px] truncate px-2 py-1 font-medium">{w.productTitle}</td>
                  <td className="whitespace-nowrap px-2 py-1 font-mono text-[10px]">{w.sku}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
