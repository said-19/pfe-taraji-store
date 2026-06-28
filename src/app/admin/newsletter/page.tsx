"use client";

import { useEffect, useState } from "react";
import { adminGet } from "../../../lib/admin-api";
import { adminPageHeader, adminPageLead, adminPageTitle } from "../../../lib/admin-ui";

type Row = {
  _id: string;
  email: string;
  consent?: boolean;
  createdAt?: string;
};

export default function AdminNewsletterPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void adminGet<Row[]>("/admin/newsletter/subscribers")
      .then((data) => {
        setRows(data);
        setErr(null);
      })
      .catch(() => {
        setRows([]);
        setErr("Impossible de charger les inscriptions.");
      });
  }, []);

  if (!rows) {
    return <p className="text-zinc-500">Chargement…</p>;
  }

  return (
    <div className="w-full space-y-4">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Newsletter</h1>
        <p className={adminPageLead}>
          Adresses collectées depuis le formulaire du pied de page du site.
        </p>
      </header>
      {err ? <p className="text-sm text-red-700">{err}</p> : null}
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500">Aucun abonné pour le moment.</p>
      ) : (
        <ul className="max-h-[min(65vh,26rem)] min-h-0 divide-y divide-zinc-200 overflow-y-auto overscroll-contain rounded-xl border border-zinc-200 bg-zinc-50/80 pr-1 [scrollbar-gutter:stable] dark:divide-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/30">
          {rows.map((r) => (
            <li key={r._id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-zinc-900 dark:text-zinc-100">{r.email}</span>
              <span className="text-xs text-zinc-500">
                {r.createdAt ? new Date(r.createdAt).toLocaleString("fr-FR") : "—"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
