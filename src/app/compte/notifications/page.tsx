"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ClientAccountPageShell,
  clientAccountFullScreenLoadingClass,
  clientAccountGuestCardClass,
  clientAccountGuestLeadClass,
  clientAccountGuestTitleClass,
  clientAccountPageOuterClass,
  clientEmptyStateClass,
  clientPrimaryButtonClass,
} from "../../../components/client-account-page-shell";
import { useAuth } from "../../../contexts/auth-context";
import { apiFetch } from "../../../lib/api";

type Notif = {
  _id: string;
  title: string;
  body: string;
  read?: boolean;
  createdAt?: string;
};

export default function CompteNotificationsPage() {
  const { user, loading: authLoading } = useAuth();
  const [list, setList] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    setLoading(true);
    setErr(null);
    void apiFetch<Notif[]>("/me/notifications")
      .then((rows) => setList(Array.isArray(rows) ? rows : []))
      .catch(() => setErr("Impossible de charger vos notifications."))
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  const unreadCount = useMemo(() => list.filter((n) => !n.read).length, [list]);

  if (authLoading) {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement…</div>;
  }

  if (!user) {
    return (
      <div className={clientAccountPageOuterClass}>
        <div className={clientAccountGuestCardClass}>
          <h1 className={clientAccountGuestTitleClass}>Mes notifications</h1>
          <p className={clientAccountGuestLeadClass}>Connectez-vous pour voir vos notifications.</p>
          <Link href="/login?redirect=%2Fcompte%2Fnotifications" className={`mt-6 ${clientPrimaryButtonClass}`}>
            Connexion
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ClientAccountPageShell
      title="Mes notifications"
      subtitle={
        loading
          ? undefined
          : err
            ? undefined
            : unreadCount > 0
              ? `${unreadCount} message${unreadCount > 1 ? "s" : ""} non lu${unreadCount > 1 ? "s" : ""}`
              : "Toutes vos notifications ont été lues."
      }
      showQuickLinks
      currentPath="/compte/notifications"
    >
      {err ? (
        <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {err}
        </p>
      ) : null}

      {loading ? (
        <p className="py-12 text-center text-sm text-zinc-500">Chargement…</p>
      ) : err ? null : list.length === 0 ? (
        <div className={clientEmptyStateClass}>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Aucune notification pour le moment.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((n) => (
            <li key={n._id}>
              <Link
                href={`/compte/notifications/${encodeURIComponent(n._id)}`}
                className={`block rounded-2xl border px-5 py-4 transition hover:shadow-md ${
                  n.read
                    ? "border-zinc-200/90 bg-white dark:border-zinc-700 dark:bg-zinc-900/40"
                    : "border-[#d4af37]/40 bg-[#fffdf5] shadow-sm dark:border-[#d4af37]/30 dark:bg-[#d4af37]/5"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p
                    className={`text-sm font-bold ${n.read ? "text-zinc-700 dark:text-zinc-300" : "text-zinc-900 dark:text-white"}`}
                  >
                    {n.title}
                  </p>
                  {!n.read ? (
                    <span className="shrink-0 rounded-full bg-[#d4af37] px-2 py-0.5 text-[10px] font-bold uppercase text-black">
                      Nouveau
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {n.body}
                </p>
                {n.createdAt ? (
                  <p className="mt-2 text-xs text-zinc-400">
                    {new Date(n.createdAt).toLocaleString("fr-FR")}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ClientAccountPageShell>
  );
}
