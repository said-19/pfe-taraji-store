"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminImageUpload } from "../../../components/admin-image-upload";
import {
  adminDelete,
  adminGet,
  adminPatch,
  adminPost,
} from "../../../lib/admin-api";
import {
  AdminDeleteButton,
  AdminEditButton,
  IconEye,
  IconTrash,
} from "../../../lib/admin-icons";
import {
  adminCard,
  adminFieldLabel,
  adminIconButtonView,
  adminInputClass,
  adminPageHeader,
  adminPageLead,
  adminPageTitle,
  adminPrimaryButtonClass,
  adminPrimaryButtonClassSm,
  adminSearchSection,
  adminSectionTitle,
  adminTextareaClass,
} from "../../../lib/admin-ui";

type Row = {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  skus?: string[];
  visible?: boolean;
};

type ProductIndexRow = { sku: string; title: string };

function productHitsForQuery(q: string, products: ProductIndexRow[]): ProductIndexRow[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return products
    .filter(
      (p) =>
        p.title.toLowerCase().includes(t) || p.sku.toLowerCase().includes(t),
    )
    .slice(0, 12);
}

function ProductSkuPicker({
  products,
  titleBySku,
  skus,
  onChange,
}: {
  products: ProductIndexRow[];
  titleBySku: Map<string, string>;
  skus: string[];
  onChange: (next: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const hits = productHitsForQuery(query, products).filter((p) => !skus.includes(p.sku));

  return (
    <div className="space-y-2">
      <label className="block">
        <span className={adminFieldLabel}>Ajouter des produits (recherche par nom)</span>
        <input
          className={adminInputClass}
          placeholder="Tapez le nom ou le SKU…"
          value={query}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {query.trim() && hits.length > 0 ? (
        <ul
          className="max-h-40 overflow-y-auto rounded-lg border border-zinc-200 bg-white py-1 dark:border-zinc-600 dark:bg-zinc-900"
          role="listbox"
        >
          {hits.map((p) => (
            <li key={p.sku}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
                onClick={() => {
                  onChange([...skus, p.sku]);
                  setQuery("");
                }}
              >
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{p.title}</span>
                <span className="ml-2 font-mono text-[10px] text-zinc-500">{p.sku}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-2 text-xs dark:border-zinc-700 dark:bg-zinc-900/50">
        {skus.length === 0 ? (
          <li className="text-zinc-500">Aucun produit pour l&apos;instant.</li>
        ) : (
          skus.map((sku) => (
            <li
              key={sku}
              className="flex items-center justify-between gap-2 rounded-md bg-white px-2 py-1 dark:bg-zinc-900"
            >
              <span className="min-w-0 truncate">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {titleBySku.get(sku) ?? sku}
                </span>
                <span className="ml-1.5 font-mono text-[10px] text-zinc-500">{sku}</span>
              </span>
              <button
                type="button"
                title="Retirer"
                className="shrink-0 rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                onClick={() => onChange(skus.filter((s) => s !== sku))}
              >
                <IconTrash className="h-3.5 w-3.5" />
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

function CollectionCreateSection({
  products,
  titleBySku,
  onCreated,
  onError,
}: {
  products: ProductIndexRow[];
  titleBySku: Map<string, string>;
  onCreated: () => void;
  onError: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [visible, setVisible] = useState(true);
  const [skus, setSkus] = useState<string[]>([]);

  const reset = () => {
    setName("");
    setDescription("");
    setImageUrl("");
    setVisible(true);
    setSkus([]);
  };

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40">
      <h2 className={adminSectionTitle}>Nouvelle collection</h2>
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) {
            onError("Le nom est obligatoire.");
            return;
          }
          setBusy(true);
          onError("");
          void adminPost<Row>("/admin/collections", {
            name: name.trim(),
            description: description.trim(),
            imageUrl: imageUrl.trim(),
            visible,
            skus,
          })
            .then(() => {
              reset();
              onCreated();
            })
            .catch((err) => onError(err instanceof Error ? err.message : "Création impossible"))
            .finally(() => setBusy(false));
        }}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block md:col-span-2">
            <span className={adminFieldLabel}>Nom</span>
            <input
              required
              className={adminInputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="block md:col-span-2">
            <span className={adminFieldLabel}>Description</span>
            <textarea
              rows={2}
              className={adminTextareaClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </div>

        <div>
          <AdminImageUpload
            folder="collections"
            value={imageUrl}
            onUploaded={(url) => setImageUrl(url)}
          />
          <label className="mt-2 block">
            <span className={adminFieldLabel}>Ou URL / chemin</span>
            <input
              className={`${adminInputClass} font-mono text-xs`}
              placeholder="/assets/uploads/collections/..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
          </label>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          Visible côté client
        </label>

        <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-700 dark:bg-zinc-950/40">
          <h3 className={adminSectionTitle}>Produits de la collection</h3>
          <ProductSkuPicker
            products={products}
            titleBySku={titleBySku}
            skus={skus}
            onChange={setSkus}
          />
        </div>

        <button type="submit" disabled={busy} className={`${adminPrimaryButtonClass} disabled:opacity-50`}>
          {busy ? "Création…" : "Créer la collection"}
        </button>
      </form>
    </section>
  );
}

function CollectionModal({
  id,
  products,
  titleBySku,
  onClose,
  onSaved,
}: {
  id: string | null;
  products: ProductIndexRow[];
  titleBySku: Map<string, string>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [visible, setVisible] = useState(true);
  const [skus, setSkus] = useState<string[]>([]);
  const [slug, setSlug] = useState("");

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setErr(null);
    void adminGet<Row>(`/admin/collections/${encodeURIComponent(id)}`)
      .then((row) => {
        setName(row.name ?? "");
        setDescription(row.description ?? "");
        setImageUrl(row.imageUrl ?? "");
        setVisible(row.visible !== false);
        setSkus(row.skus ?? []);
        setSlug(row.slug ?? "");
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Chargement impossible"))
      .finally(() => setLoading(false));
  }, [id]);

  if (!id) return null;

  const save = async () => {
    if (!name.trim()) {
      setErr("Le nom est obligatoire.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const body = {
        name: name.trim(),
        description: description.trim(),
        imageUrl: imageUrl.trim(),
        visible,
        skus,
      };
      await adminPatch<Row>(`/admin/collections/${encodeURIComponent(id)}`, body);
      onSaved();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Fermer" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-600 dark:bg-zinc-900">
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
          <h2 className="truncate text-sm font-bold text-zinc-900 dark:text-white">
            Modifier · {name || "Collection"}
          </h2>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={onClose}
          >
            Fermer
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {loading ? (
            <p className="text-sm text-zinc-500">Chargement…</p>
          ) : (
            <div className="space-y-4">
              {err ? <p className="text-sm text-red-700">{err}</p> : null}

              <label className="block">
                <span className={adminFieldLabel}>Nom</span>
                <input
                  required
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              {!slug ? null : (
                <p className="text-xs text-zinc-500">
                  Page client : <span className="font-mono">/collection/{slug}</span>
                </p>
              )}

              <label className="block">
                <span className={adminFieldLabel}>Description</span>
                <textarea
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              <div>
                <AdminImageUpload
                  folder="collections"
                  value={imageUrl}
                  onUploaded={(url) => setImageUrl(url)}
                />
                <label className="mt-2 block">
                  <span className={adminFieldLabel}>Ou URL / chemin</span>
                  <input
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                    placeholder="/assets/uploads/collections/..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                  />
                </label>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                />
                Visible côté client
              </label>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-700 dark:bg-zinc-950/40">
                <h3 className={adminSectionTitle}>Produits de la collection</h3>
                <ProductSkuPicker
                  products={products}
                  titleBySku={titleBySku}
                  skus={skus}
                  onChange={setSkus}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-700">
          <button
            type="button"
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm text-zinc-700 dark:border-zinc-600 dark:text-zinc-300"
            onClick={onClose}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={busy || loading}
            className={`${adminPrimaryButtonClassSm} disabled:opacity-50`}
            onClick={() => void save()}
          >
            {busy ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminCollectionsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductIndexRow[]>([]);

  const titleBySku = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of products) m.set(p.sku, p.title);
    return m;
  }, [products]);

  const load = useCallback(() => {
    void adminGet<Row[]>("/admin/collections")
      .then(setRows)
      .catch(() => setErr("Chargement impossible."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    void adminGet<unknown[]>("/admin/products/index")
      .then((raw) => {
        const list = (Array.isArray(raw) ? raw : []).map((x) => {
          const o = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
          return { sku: String(o.sku ?? ""), title: String(o.title ?? "") };
        });
        setProducts(list.filter((r) => r.sku));
      })
      .catch(() => setProducts([]));
  }, []);

  const filtered = rows.filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      r.slug.toLowerCase().includes(q)
    );
  });

  const confirmDelete = async () => {
    if (!deleteId) return;
    setBusy(deleteId);
    try {
      await adminDelete(`/admin/collections/${encodeURIComponent(deleteId)}`);
      setDeleteId(null);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Suppression impossible.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Collections</h1>
        <p className={adminPageLead}>
          Regroupez des produits sur une page dédiée du site. Créez une collection, ajoutez les articles
          dès la création ou via la modification, puis gérez texte et visuel comme pour les produits.
        </p>
      </header>

      {err ? <p className="text-sm text-red-700">{err}</p> : null}

      <CollectionCreateSection
        products={products}
        titleBySku={titleBySku}
        onCreated={() => {
          setErr(null);
          load();
        }}
        onError={setErr}
      />

      <section>
        <h2 className={`mb-3 ${adminSectionTitle}`}>Collections enregistrées</h2>
        <div className={`mb-4 ${adminSearchSection}`}>
          <label className="block">
            <span className={adminFieldLabel}>Rechercher une collection</span>
            <input
              className={adminInputClass}
              placeholder="Nom ou URL…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
      <div className="max-h-[min(65vh,28rem)] min-h-0 overflow-y-auto overflow-x-auto overscroll-contain rounded-xl border border-zinc-200 bg-white [scrollbar-gutter:stable] dark:border-zinc-700 dark:bg-zinc-900/40">
        <table className="w-full min-w-[640px] border-collapse text-left text-[12px]">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-bold uppercase tracking-wide text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/80">
            <tr>
              <th className="px-3 py-2">Collection</th>
              <th className="px-3 py-2">URL</th>
              <th className="px-3 py-2 text-right">Produits</th>
              <th className="px-3 py-2 text-center">Visible</th>
              <th className="w-28 px-2 py-2 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-zinc-500">
                  Aucune collection.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr
                  key={r._id}
                  className="border-t border-zinc-100 hover:bg-zinc-50/80 dark:border-zinc-800 dark:hover:bg-zinc-800/40"
                >
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-zinc-100 dark:border-zinc-600">
                        {r.imageUrl?.trim() ? (
                          <img src={r.imageUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-400">
                            —
                          </div>
                        )}
                      </div>
                      <span className="font-medium text-zinc-900 dark:text-white">{r.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 font-mono text-[10px] text-zinc-500">/collection/{r.slug}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{(r.skus ?? []).length}</td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      disabled={busy === r._id}
                      onClick={() => {
                        setBusy(r._id);
                        void adminPatch(`/admin/collections/${encodeURIComponent(r._id)}`, {
                          visible: r.visible === false,
                        })
                          .then(() => load())
                          .catch((e) => setErr(e instanceof Error ? e.message : "Erreur"))
                          .finally(() => setBusy(null));
                      }}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        r.visible !== false
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      {r.visible !== false ? "Oui" : "Non"}
                    </button>
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex items-center justify-center gap-0.5">
                      <Link
                        href={`/collection/${encodeURIComponent(r.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Voir sur le site"
                        className={adminIconButtonView}
                      >
                        <IconEye />
                      </Link>
                      <AdminEditButton onClick={() => setEditId(r._id)} />
                      <AdminDeleteButton onClick={() => setDeleteId(r._id)} />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      </section>

      <CollectionModal
        id={editId}
        products={products}
        titleBySku={titleBySku}
        onClose={() => setEditId(null)}
        onSaved={() => load()}
      />

      {deleteId ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Annuler"
            onClick={() => setDeleteId(null)}
          />
          <div className={`relative ${adminCard} max-w-sm p-5`}>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Supprimer cette collection ?</h2>
            <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
              La page collection disparaîtra du site. Les produits ne sont pas supprimés.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs dark:border-zinc-600"
                onClick={() => setDeleteId(null)}
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={busy === deleteId}
                className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                onClick={() => void confirmDelete()}
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
