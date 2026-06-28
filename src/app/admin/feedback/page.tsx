"use client";

import { useEffect, useState } from "react";
import { adminGet } from "../../../lib/admin-api";
import { adminPageHeader, adminPageLead, adminPageTitle } from "../../../lib/admin-ui";

type Row = {
  _id: string;
  fullName?: string;
  phone?: string;
  email?: string;
  message: string;
  createdAt?: string;
};

export default function AdminFeedbackPage() {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    void adminGet<Row[]>("/admin/feedback")
      .then(setRows)
      .catch(() => setRows([]));
  }, []);

  if (!rows) {
    return <p className="text-zinc-500">Chargement…</p>;
  }

  return (
    <div className="w-full space-y-6">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Avis clients</h1>
        <p className={adminPageLead}>
          Messages reçus depuis le bloc « Votre avis compte » sur la page d’accueil : coordonnées et texte
          saisis par le visiteur.
        </p>
      </header>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500">Aucun message pour le moment.</p>
      ) : (
        <ul className="max-h-[min(70vh,30rem)] min-h-0 space-y-4 overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable]">
          {rows.map((r) => (
            <li
              key={r._id}
              className="rounded-xl border border-zinc-200 bg-zinc-50/90 p-4 text-sm text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/40 dark:text-zinc-300"
            >
              <p className="text-xs text-zinc-500">
                {r.createdAt ? new Date(r.createdAt).toLocaleString("fr-FR") : "—"}
              </p>
              <p className="mt-2 font-semibold text-zinc-900 dark:text-white">
                {r.fullName ?? "—"} — {r.phone ?? "—"} — {r.email ?? "—"}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">{r.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
