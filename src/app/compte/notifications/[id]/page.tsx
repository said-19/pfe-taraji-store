"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ClientAccountPageShell,
  clientAccountFullScreenLoadingClass,
  clientAccountGuestCardClass,
  clientAccountGuestLeadClass,
  clientAccountGuestTitleClass,
  clientAccountPageOuterClass,
  clientAccountSectionClass,
  clientPrimaryButtonClass,
} from "../../../../components/client-account-page-shell";
import { useAuth } from "../../../../contexts/auth-context";
import { apiFetch } from "../../../../lib/api";
import { normalizeClientNotificationId } from "../../../../lib/notification-id";

type Notif = {
  _id: string;
  title: string;
  body: string;
  read?: boolean;
  createdAt?: string;
};

export default function NotificationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const rawParam = typeof params.id === "string" ? params.id : Array.isArray(params.id) ? params.id[0] : "";
  const id = rawParam ? normalizeClientNotificationId(rawParam) : "";
  const [notif, setNotif] = useState<Notif | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) {
      setErr("Notification introuvable.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const list = await apiFetch<Notif[]>("/me/notifications");
      const rows = Array.isArray(list) ? list : [];
      const found =
        rows.find((n) => normalizeClientNotificationId(n._id) === id) ?? null;
      setNotif(found);
      if (!found) {
        setErr("Cette notification n’existe pas ou a été retirée.");
      } else {
        const readId = normalizeClientNotificationId(found._id);
        await apiFetch<{ ok: boolean }>(`/me/notifications/${encodeURIComponent(readId)}/read`, {
          method: "PATCH",
        }).catch(() => {});
        setNotif((prev) => (prev ? { ...prev, read: true } : prev));
      }
    } catch {
      setErr("Impossible de charger la notification.");
      setNotif(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!authLoading && user) void load();
  }, [load, authLoading, user]);

  if (authLoading) {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement…</div>;
  }

  if (!user) {
    return (
      <div className={clientAccountPageOuterClass}>
        <div className={clientAccountGuestCardClass}>
          <h1 className={clientAccountGuestTitleClass}>Notification</h1>
          <p className={clientAccountGuestLeadClass}>Connectez-vous pour voir cette notification.</p>
          <Link
            href="/login?redirect=%2Fcompte%2Fnotifications"
            className={`mt-6 ${clientPrimaryButtonClass}`}
          >
            Connexion
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement…</div>;
  }

  if (err || !notif) {
    return (
      <div className={clientAccountPageOuterClass}>
        <div className={clientAccountGuestCardClass}>
          <h1 className={clientAccountGuestTitleClass}>Notification</h1>
          <p className={clientAccountGuestLeadClass}>{err ?? "Introuvable."}</p>
          <Link
            href="/compte/notifications"
            className={`mt-6 ${clientPrimaryButtonClass}`}
          >
            Retour aux notifications
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ClientAccountPageShell
      title={notif.title}
      subtitle={
        notif.createdAt
          ? new Date(notif.createdAt).toLocaleString("fr-FR")
          : undefined
      }
    >
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => router.back()}
          className="text-xs font-semibold uppercase tracking-wider text-zinc-500 transition hover:text-[#d4af37] dark:text-zinc-400"
        >
          ← Retour
        </button>
        <article className={clientAccountSectionClass}>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 md:text-[15px] md:leading-relaxed">
            {notif.body}
          </p>
        </article>
        <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
          Marquée comme lue.
        </p>
        <div className="text-center">
          <Link
            href="/compte/notifications"
            className="text-sm font-semibold text-[#b45309] underline-offset-4 hover:underline dark:text-[#d4af37]"
          >
            Retour aux notifications
          </Link>
        </div>
      </div>
    </ClientAccountPageShell>
  );
}
