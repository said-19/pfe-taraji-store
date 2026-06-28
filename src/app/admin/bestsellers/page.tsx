"use client";

import { useCallback, useEffect, useState } from "react";
import { adminGet, adminPut } from "../../../lib/admin-api";
import { adminPageHeader, adminPageLead, adminPageTitle, adminPrimaryButtonClass } from "../../../lib/admin-ui";

export default function AdminBestsellersPage() {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    void adminGet<{ skus: string[] }>("/admin/site/bestsellers")
      .then((r) => setText((r.skus ?? []).join("\n")))
      .catch(() => setErr("Chargement impossible."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const skus = text
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await adminPut<{ skus: string[] }>("/admin/site/bestsellers", { skus });
      setMsg("Liste enregistrée. L’ordre des lignes = l’ordre d’affichage sur l’accueil.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur");
    }
  }

  if (loading) {
    return <p className="text-zinc-500">Chargement…</p>;
  }

  return (
    <div className="w-full space-y-6">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Plus vendus (accueil)</h1>
        <p className={adminPageLead}>
          Indiquez les <strong className="font-semibold text-zinc-800">SKU</strong> exacts des produits, un par ligne (ou
          séparés par des virgules). Seuls les produits existants dans le catalogue seront affichés, dans cet
          ordre.
        </p>
      </header>
      {msg ? <p className="text-sm text-emerald-400">{msg}</p> : null}
      {err ? <p className="text-sm text-red-400">{err}</p> : null}
      <form onSubmit={(e) => void save(e)} className="space-y-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={14}
          className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 font-mono text-sm text-white"
          placeholder={"SKU-001\nSKU-002"}
        />
        <button
          type="submit"
          className={adminPrimaryButtonClass}
        >
          Enregistrer
        </button>
      </form>
    </div>
  );
}
