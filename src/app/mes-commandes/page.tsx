"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ClientAccountPageShell,
  clientAccountFullScreenLoadingClass,
  clientAccountGuestCardClass,
  clientAccountGuestLeadClass,
  clientAccountGuestTitleClass,
  clientAccountPageOuterClass,
  clientEmptyStateClass,
  clientListCardClass,
  clientPrimaryButtonClass,
} from "../../components/client-account-page-shell";
import { useAuth } from "../../contexts/auth-context";
import { fetchMyOrders, type ClientOrder } from "../../lib/orders-api";
import { orderStatusLabelFr } from "../../lib/order-status-fr";

function statusTone(status: string): string {
  if (["delivered", "shipped", "confirmed", "paid"].includes(status)) {
    return "bg-emerald-50 text-emerald-800 ring-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900/50";
  }
  if (["cancelled", "refunded"].includes(status)) {
    return "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700";
  }
  return "bg-amber-50 text-amber-900 ring-amber-200/80 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900/50";
}

export default function MesCommandesPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [list, setList] = useState<ClientOrder[] | null>(null);

  useEffect(() => {
    if (!loading && user?.role === "ADMIN") {
      router.replace("/admin");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || user.role === "ADMIN") return;
    void (async () => {
      try {
        setList(await fetchMyOrders());
      } catch {
        setList([]);
      }
    })();
  }, [user]);

  if (loading) {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement…</div>;
  }

  if (!user) {
    return (
      <div className={clientAccountPageOuterClass}>
        <div className={clientAccountGuestCardClass}>
          <h1 className={clientAccountGuestTitleClass}>Mes commandes</h1>
          <p className={clientAccountGuestLeadClass}>
            Connectez-vous pour consulter l&apos;historique de vos commandes.
          </p>
          <Link href="/login?redirect=/mes-commandes" className={`mt-6 ${clientPrimaryButtonClass}`}>
            Connexion
          </Link>
        </div>
      </div>
    );
  }

  if (user.role === "ADMIN" || list === null) {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement…</div>;
  }

  return (
    <ClientAccountPageShell
      title="Mes commandes"
      subtitle={
        list.length > 0
          ? `${list.length} commande${list.length > 1 ? "s" : ""} enregistrée${list.length > 1 ? "s" : ""}`
          : "Retrouvez ici le suivi de vos achats Taraji Store."
      }
      showQuickLinks
      currentPath="/mes-commandes"
    >
      {list.length === 0 ? (
        <div className={clientEmptyStateClass}>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Vous n&apos;avez pas encore passé commande.</p>
          <Link href="/catalogue" className={`mt-6 ${clientPrimaryButtonClass}`}>
            Découvrir le catalogue
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {list.map((o) => (
            <li key={o.orderNumber} className={clientListCardClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#9a7328] dark:text-[#d4af37]">
                    {o.orderNumber}
                  </p>
                  {o.createdAt ? (
                    <p className="mt-1 text-xs text-zinc-500">
                      {new Date(o.createdAt).toLocaleDateString("fr-FR", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ring-inset ${statusTone(o.status)}`}
                >
                  {orderStatusLabelFr(o.status, o.paymentMethod)}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <p className="text-2xl font-bold tabular-nums text-zinc-900 dark:text-white">
                  {o.totalTnd?.toFixed(2)} <span className="text-sm font-semibold text-zinc-500">TND</span>
                </p>
                <Link
                  href={`/mes-commandes/${encodeURIComponent(o.orderNumber)}`}
                  className={clientPrimaryButtonClass}
                >
                  Voir le détail
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </ClientAccountPageShell>
  );
}
