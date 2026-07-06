"use client";

import { useCallback, useEffect, useState } from "react";
import { adminDelete, adminGet, adminPost } from "../../../lib/admin-api";
import { AdminDeleteButton } from "../../../lib/admin-icons";
import { AdminConfirmDialog } from "../../../components/admin-confirm-dialog";
import {
  adminCard,
  adminFieldLabel,
  adminInputClass,
  adminInputClassPlain,
  adminPageHeader,
  adminPageLead,
  adminPageTitle,
  adminPrimaryButtonClass,
  adminSearchSection,
  adminSectionTitle,
} from "../../../lib/admin-ui";

type Row = {
  _id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: "CLIENT" | "ADMIN";
  emailVerified?: boolean;
};

export default function AdminUsersPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [newAdmin, setNewAdmin] = useState({ email: "", password: "", firstName: "", lastName: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteUser, setDeleteUser] = useState<{
    id: string;
    kind: "admin" | "client";
  } | null>(null);

  const load = useCallback(() => {
    void adminGet<Row[]>("/admin/users")
      .then(setRows)
      .catch(() => setErr("Chargement impossible."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const visibleAdmins = rows.filter((u) => {
    if (u.role !== "ADMIN") return false;
    if (!q) return true;
    const full = `${u.email} ${u.firstName ?? ""} ${u.lastName ?? ""}`.toLowerCase();
    return full.includes(q);
  });
  const visibleClients = rows.filter((u) => {
    if (u.role !== "CLIENT") return false;
    if (!q) return true;
    const full = `${u.email} ${u.firstName ?? ""} ${u.lastName ?? ""}`.toLowerCase();
    return full.includes(q);
  });

  return (
    <div className="space-y-8">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Utilisateurs</h1>
        <p className={adminPageLead}>
          Gérez les comptes administrateurs et les comptes clients. La suppression est définitive.
        </p>
      </header>
      {err ? <p className="text-sm text-red-700">{err}</p> : null}

      <section className={adminCard}>
        <h2 className={adminSectionTitle}>Ajouter un administrateur</h2>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            setBusy("new");
            void adminPost<{ id: string }>("/admin/users/admin", {
              email: newAdmin.email.trim(),
              password: newAdmin.password,
              firstName: newAdmin.firstName.trim() || undefined,
              lastName: newAdmin.lastName.trim() || undefined,
            })
              .then(() => {
                setNewAdmin({ email: "", password: "", firstName: "", lastName: "" });
                load();
              })
              .catch((e2) => setErr(e2 instanceof Error ? e2.message : "Échec"))
              .finally(() => setBusy(null));
          }}
        >
          <input
            required
            type="email"
            placeholder="E-mail"
            className={adminInputClassPlain}
            value={newAdmin.email}
            onChange={(e) => setNewAdmin((s) => ({ ...s, email: e.target.value }))}
          />
          <input
            required
            type="password"
            placeholder="Mot de passe provisoire"
            className={adminInputClassPlain}
            value={newAdmin.password}
            onChange={(e) => setNewAdmin((s) => ({ ...s, password: e.target.value }))}
          />
          <input
            placeholder="Prénom"
            className={adminInputClassPlain}
            value={newAdmin.firstName}
            onChange={(e) => setNewAdmin((s) => ({ ...s, firstName: e.target.value }))}
          />
          <input
            placeholder="Nom"
            className={adminInputClassPlain}
            value={newAdmin.lastName}
            onChange={(e) => setNewAdmin((s) => ({ ...s, lastName: e.target.value }))}
          />
          <div className="sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              disabled={busy === "new"}
              className={`${adminPrimaryButtonClass} disabled:opacity-50`}
            >
              Créer l&apos;admin
            </button>
          </div>
        </form>
      </section>

      <section className={adminSearchSection}>
        <label className="block">
          <span className={adminFieldLabel}>Recherche utilisateur</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="E-mail, prénom, nom…"
            className={adminInputClass}
          />
        </label>
      </section>

      <section>
        <h2 className={`mb-3 ${adminSectionTitle}`}>Administrateurs</h2>
        <ul className="max-h-[min(40vh,16rem)] min-h-0 space-y-2 overflow-y-auto overscroll-contain rounded-lg border border-zinc-100 bg-zinc-50/50 p-2 pr-1 [scrollbar-gutter:stable]">
          {visibleAdmins.map((u) => (
              <li
                key={u._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
              >
                <span className="text-zinc-800">
                  {u.email} — {u.firstName} {u.lastName}
                </span>
                <span className="flex gap-1">
                  <AdminDeleteButton
                    disabled={busy === u._id}
                    title="Supprimer définitivement"
                    onClick={() => setDeleteUser({ id: u._id, kind: "admin" })}
                  />
                </span>
              </li>
            ))}
        </ul>
      </section>

      <section>
        <h2 className={`mb-3 ${adminSectionTitle}`}>Clients</h2>
        <ul className="max-h-[min(55vh,24rem)] min-h-0 space-y-2 overflow-y-auto overscroll-contain rounded-lg border border-zinc-100 bg-zinc-50/50 p-2 pr-1 [scrollbar-gutter:stable]">
          {visibleClients.map((u) => (
              <li
                key={u._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
              >
                <span className="text-zinc-800">
                  {u.email} — {u.firstName} {u.lastName}{" "}
                  {u.emailVerified ? (
                    <span className="text-emerald-500">(vérifié)</span>
                  ) : (
                    <span className="text-amber-600">(non vérifié)</span>
                  )}
                </span>
                <span className="flex gap-1">
                  <AdminDeleteButton
                    disabled={busy === u._id}
                    title="Supprimer le compte client"
                    onClick={() => setDeleteUser({ id: u._id, kind: "client" })}
                  />
                </span>
              </li>
            ))}
        </ul>
      </section>

      <AdminConfirmDialog
        open={Boolean(deleteUser)}
        title={
          deleteUser?.kind === "admin"
            ? "Supprimer ce compte administrateur ?"
            : "Supprimer ce compte client ?"
        }
        description="Cette action est définitive. Le compte et ses données associées seront supprimés."
        busy={Boolean(deleteUser && busy === deleteUser.id)}
        onCancel={() => setDeleteUser(null)}
        onConfirm={() => {
          if (!deleteUser) return;
          setBusy(deleteUser.id);
          void adminDelete(`/admin/users/${encodeURIComponent(deleteUser.id)}`)
            .then(() => {
              setDeleteUser(null);
              load();
            })
            .catch((e2) => setErr(e2 instanceof Error ? e2.message : "Erreur"))
            .finally(() => setBusy(null));
        }}
      />
    </div>
  );
}
