"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminDelete, adminGet, adminPatch, adminPost } from "../../../lib/admin-api";
import { fetchProductsMenu, type MenuCategory } from "../../../lib/products-api";
import { AdminDeleteButton, AdminEditButton } from "../../../lib/admin-icons";
import { AdminConfirmDialog } from "../../../components/admin-confirm-dialog";
import {
  adminCard,
  adminFieldLabel,
  adminInputClass,
  adminPageHeader,
  adminPageLead,
  adminPageTitle,
  adminPrimaryButtonClass,
  adminSearchSection,
  adminSectionHint,
  adminSectionTitle,
} from "../../../lib/admin-ui";

type ProductIndexRow = { sku: string; title: string };

type PromoScope = "product" | "subcategory" | "collection";

type PromoRow = {
  _id: string;
  scope?: PromoScope;
  sku?: string;
  subCategoryKey?: string;
  collectionSlug?: string;
  label?: string;
  active?: boolean;
  percentOff?: number;
  fixedOff?: number;
};

type FormOptions = {
  subCategories: { key: string; label: string }[];
  collections: { slug: string; name: string }[];
};

export default function AdminPromosPage() {
  const [list, setList] = useState<PromoRow[]>([]);
  const [formOptions, setFormOptions] = useState<FormOptions | null>(null);
  const [products, setProducts] = useState<ProductIndexRow[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deletePromoId, setDeletePromoId] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [scope, setScope] = useState<PromoScope>("product");
  const [productQuery, setProductQuery] = useState("");
  const [selectedSku, setSelectedSku] = useState<string | null>(null);
  const [subCategoryKey, setSubCategoryKey] = useState("");
  const [collectionSlug, setCollectionSlug] = useState("");
  const [label, setLabel] = useState("");
  const [percentOff, setPercentOff] = useState("");
  const [fixedOff, setFixedOff] = useState("");
  const [active, setActive] = useState(true);
  const [editId, setEditId] = useState<string | null>(null);
  const [listQuery, setListQuery] = useState("");
  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>([]);

  const load = useCallback(() => {
    void adminGet<PromoRow[]>("/admin/promos")
      .then(setList)
      .catch(() => setList([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const loadOptions = () => {
      void adminGet<FormOptions>("/admin/promos/form-options")
        .then(setFormOptions)
        .catch(() => setFormOptions({ subCategories: [], collections: [] }));
      void fetchProductsMenu()
        .then((data) => setMenuCategories(data.categories ?? []))
        .catch(() => setMenuCategories([]));
    };
    loadOptions();
    window.addEventListener("focus", loadOptions);
    return () => window.removeEventListener("focus", loadOptions);
  }, []);

  const subCategoryOptions = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const cat of menuCategories) {
      for (const sub of cat.subcategories ?? []) {
        if (!sub.key) continue;
        byKey.set(sub.key, cat.label ? `${sub.label} — ${cat.label}` : sub.label);
      }
    }
    for (const row of formOptions?.subCategories ?? []) {
      if (!byKey.has(row.key)) byKey.set(row.key, row.label);
    }
    return [...byKey.entries()]
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "fr"));
  }, [menuCategories, formOptions]);

  const subCategoryGroups = useMemo(() => {
    if (menuCategories.length > 0) {
      return menuCategories
        .map((cat) => ({
          key: cat.key,
          label: cat.label,
          subs: (cat.subcategories ?? []).filter((s) => s.key),
        }))
        .filter((g) => g.subs.length > 0);
    }
    return [
      {
        key: "_all",
        label: "Sous-catégories",
        subs: subCategoryOptions.map((s) => ({ key: s.key, label: s.label })),
      },
    ].filter((g) => g.subs.length > 0);
  }, [menuCategories, subCategoryOptions]);

  useEffect(() => {
    void adminGet<unknown[]>("/admin/products/index")
      .then((raw) => {
        const rows = (Array.isArray(raw) ? raw : []).map((x) => {
          const o = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
          return {
            sku: String(o.sku ?? ""),
            title: String(o.title ?? ""),
          };
        });
        setProducts(rows.filter((r) => r.sku));
      })
      .catch(() => setProducts([]));
  }, []);

  const titleBySku = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of products) m.set(p.sku, p.title);
    return m;
  }, [products]);

  const productHits = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [productQuery, products]);

  function describePromo(p: PromoRow): string {
    const sc = p.scope ?? (p.sku ? "product" : "product");
    if (sc === "subcategory" && p.subCategoryKey) {
      const lab =
        subCategoryOptions.find((x) => x.key === p.subCategoryKey)?.label ??
        formOptions?.subCategories.find((x) => x.key === p.subCategoryKey)?.label ??
        p.subCategoryKey;
      return `Sous-catégorie « ${lab} »`;
    }
    if (sc === "collection" && p.collectionSlug) {
      const name =
        formOptions?.collections.find((x) => x.slug === p.collectionSlug)
          ?.name ?? p.collectionSlug;
      return `Collection « ${name} »`;
    }
    if (p.sku) {
      const t = titleBySku.get(p.sku);
      return t ? `Produit : ${t}` : `Produit (SKU ${p.sku})`;
    }
    return "Promo";
  }

  const filteredList = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => {
      const blob = [
        describePromo(p),
        p.label ?? "",
        p.sku ?? "",
        p.subCategoryKey ?? "",
        p.collectionSlug ?? "",
        p.percentOff != null ? `${p.percentOff} %` : "",
        p.fixedOff != null ? `${p.fixedOff} tnd` : "",
        p.active !== false ? "actif" : "inactif",
      ]
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
  }, [list, listQuery, subCategoryOptions, formOptions, titleBySku]);

  function resetForm() {
    setEditId(null);
    setScope("product");
    setProductQuery("");
    setSelectedSku(null);
    setSubCategoryKey("");
    setCollectionSlug("");
    setLabel("");
    setPercentOff("");
    setFixedOff("");
    setActive(true);
    setErr(null);
  }

  function startEdit(p: PromoRow) {
    const sc: PromoScope =
      p.scope === "subcategory" || p.scope === "collection" ? p.scope : "product";
    setEditId(p._id);
    setScope(sc);
    if (sc === "product" && p.sku) {
      setSelectedSku(p.sku);
      setProductQuery(titleBySku.get(p.sku) ?? p.sku);
    } else {
      setSelectedSku(null);
      setProductQuery("");
    }
    setSubCategoryKey(p.subCategoryKey ?? "");
    setCollectionSlug(p.collectionSlug ?? "");
    setLabel(p.label ?? "");
    setPercentOff(p.percentOff != null ? String(p.percentOff) : "");
    setFixedOff(p.fixedOff != null ? String(p.fixedOff) : "");
    setActive(p.active !== false);
    setErr(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="space-y-8">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Promotions</h1>
        <p className={adminPageLead}>
          Réduisez les prix affichés aux clients (catalogue, fiche article, panier). Une seule réduction
          par cible : pourcentage ou montant en TND.
        </p>
      </header>

      <form
        className={adminCard}
        onSubmit={(e) => {
            e.preventDefault();
            const pct = percentOff.trim() ? Number(percentOff) : undefined;
            const fix = fixedOff.trim() ? Number(fixedOff) : undefined;
            if (
              (pct == null || Number.isNaN(pct) || pct <= 0) &&
              (fix == null || Number.isNaN(fix) || fix <= 0)
            ) {
              setErr("Indiquez une réduction en % ou un montant TND à déduire.");
              return;
            }
            setErr(null);
            setBusy(true);
            const body: Record<string, unknown> = {
              scope,
              label: label.trim() || undefined,
              active,
              ...(pct != null && !Number.isNaN(pct) && pct > 0
                ? { percentOff: pct }
                : {}),
              ...(fix != null && !Number.isNaN(fix) && fix > 0
                ? { fixedOff: fix }
                : {}),
            };
            if (scope === "product") {
              if (!selectedSku?.trim()) {
                setErr("Recherchez un produit par nom et sélectionnez-le dans la liste.");
                setBusy(false);
                return;
              }
              body.sku = selectedSku.trim();
            } else if (scope === "subcategory") {
              if (!subCategoryKey.trim()) {
                setErr("Choisissez une sous-catégorie.");
                setBusy(false);
                return;
              }
              body.subCategoryKey = subCategoryKey.trim();
            } else {
              if (!collectionSlug.trim()) {
                setErr("Choisissez une collection.");
                setBusy(false);
                return;
              }
              body.collectionSlug = collectionSlug.trim();
            }
            const save = editId
              ? adminPatch(`/admin/promos/${encodeURIComponent(editId)}`, body)
              : adminPost("/admin/promos", body);
            void save
              .then(() => {
                resetForm();
                load();
              })
              .catch((e2) => setErr(e2 instanceof Error ? e2.message : "Échec"))
              .finally(() => setBusy(false));
          }}
        >
          <h2 className={adminSectionTitle}>
            {editId ? "Modifier la promotion" : "Nouvelle promotion"}
          </h2>
          <p className={adminSectionHint}>
            Étape 1 : choisissez ce qui est concerné. Étape 2 : indiquez la réduction (un seul mode :
            % ou TND).
          </p>
          {err ? <p className="mt-3 text-sm text-red-700">{err}</p> : null}

          <fieldset className="mt-4 space-y-2">
            <legend className={`${adminFieldLabel} sr-only`}>Portée</legend>
            <label className="flex cursor-pointer gap-2 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-600">
              <input
                type="radio"
                name="scope"
                checked={scope === "product"}
                onChange={() => setScope("product")}
              />
              <span>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">Un produit</span>
                <span className="mt-0.5 block text-xs text-zinc-500">
                  Recherche par nom (liste dynamique), le SKU est rempli automatiquement.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer gap-2 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-600">
              <input
                type="radio"
                name="scope"
                checked={scope === "subcategory"}
                onChange={() => setScope("subcategory")}
              />
              <span>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  Une sous-catégorie
                </span>
                <span className="mt-0.5 block text-xs text-zinc-500">
                  Tous les produits de la sous-catégorie choisie ; la liste reprend le catalogue
                  (Accueil &amp; menu).
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer gap-2 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-600">
              <input
                type="radio"
                name="scope"
                checked={scope === "collection"}
                onChange={() => setScope("collection")}
              />
              <span>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">Une collection</span>
                <span className="mt-0.5 block text-xs text-zinc-500">
                  S’applique à chaque SKU enregistré sur la collection en base (page Collections) — document{" "}
                  <span className="font-mono text-[10px]">product_collections</span>.
                </span>
              </span>
            </label>
          </fieldset>

          <div className="mt-4 space-y-4">
            {scope === "product" ? (
              <div className="relative">
                <span className={adminFieldLabel}>Produit (recherche par nom)</span>
                <input
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                  placeholder="Tapez le nom ou le SKU…"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  autoComplete="off"
                />
                {selectedSku ? (
                  <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-100">
                    Sélection : <strong>{titleBySku.get(selectedSku) ?? selectedSku}</strong>
                    <span className="ml-2 font-mono text-[10px] opacity-80">{selectedSku}</span>
                    <button
                      type="button"
                      className="ml-2 text-[10px] underline"
                      onClick={() => {
                        setSelectedSku(null);
                        setProductQuery("");
                      }}
                    >
                      Changer
                    </button>
                  </p>
                ) : null}
                {productQuery.trim() && !selectedSku && productHits.length > 0 ? (
                  <ul
                    className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-600 dark:bg-zinc-900"
                    role="listbox"
                  >
                    {productHits.map((p) => (
                      <li key={p.sku}>
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          onClick={() => {
                            setSelectedSku(p.sku);
                            setProductQuery(p.title);
                          }}
                        >
                          <span className="font-medium text-zinc-900 dark:text-zinc-100">
                            {p.title}
                          </span>
                          <span className="ml-2 font-mono text-[10px] text-zinc-500">{p.sku}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            {scope === "subcategory" ? (
              <label className="block">
                <span className={adminFieldLabel}>Sous-catégorie</span>
                <select
                  required
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                  value={subCategoryKey}
                  onChange={(e) => setSubCategoryKey(e.target.value)}
                >
                  <option value="">— Choisir —</option>
                  {subCategoryGroups.map((group) => (
                    <optgroup key={group.key} label={group.label}>
                      {group.subs.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {subCategoryOptions.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-200/90">
                    Aucune sous-catégorie : ajoutez-les dans Accueil &amp; menu (Menu du header), puis
                    enregistrez.
                  </p>
                ) : null}
              </label>
            ) : null}

            {scope === "collection" ? (
              <label className="block">
                <span className={adminFieldLabel}>Collection</span>
                <select
                  required
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                  value={collectionSlug}
                  onChange={(e) => setCollectionSlug(e.target.value)}
                >
                  <option value="">— Choisir —</option>
                  {(formOptions?.collections ?? []).map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {(formOptions?.collections ?? []).length === 0 ? (
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-200/90">
                    Aucune collection en base : créez-en dans l’admin « Collections ».
                  </p>
                ) : null}
              </label>
            ) : null}

            <label className="block">
              <span className={adminFieldLabel}>Libellé affiché (optionnel)</span>
              <input
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                placeholder="ex. Soldes hiver"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </label>

            <label className="flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              Promotion active
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={adminFieldLabel}>Réduction en %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                  placeholder="ex. 15"
                  value={percentOff}
                  onChange={(e) => {
                    setPercentOff(e.target.value);
                    if (e.target.value) setFixedOff("");
                  }}
                />
              </label>
              <label className="block">
                <span className={adminFieldLabel}>Ou montant TND à déduire</span>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                  placeholder="ex. 10"
                  value={fixedOff}
                  onChange={(e) => {
                    setFixedOff(e.target.value);
                    if (e.target.value) setPercentOff("");
                  }}
                />
              </label>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className={`${adminPrimaryButtonClass} disabled:opacity-50`}
            >
              {busy ? "Création…" : editId ? "Enregistrer" : "Créer la promotion"}
            </button>
            {editId ? (
              <button
                type="button"
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm text-zinc-700 dark:border-zinc-600 dark:text-zinc-300"
                onClick={resetForm}
              >
                Annuler
              </button>
            ) : null}
          </div>
        </form>

      <section>
        <h2 className={`mb-3 ${adminSectionTitle}`}>Promotions enregistrées</h2>
        <p className={adminSectionHint}>
          Les réductions actives s&apos;appliquent immédiatement sur la boutique. Supprimer une ligne
          rétablit les prix catalogue pour la cible concernée.
        </p>
        <div className={`mb-4 ${adminSearchSection}`}>
          <label className="block">
            <span className={adminFieldLabel}>Rechercher une promotion</span>
            <input
              className={adminInputClass}
              placeholder="Cible, libellé, réduction…"
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
            />
          </label>
        </div>
        <div className="max-h-[min(65vh,28rem)] min-h-0 overflow-y-auto overflow-x-auto overscroll-contain rounded-xl border border-zinc-200 bg-white [scrollbar-gutter:stable] dark:border-zinc-700 dark:bg-zinc-900/40">
          <table className="w-full min-w-[640px] border-collapse text-left text-[12px]">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-bold uppercase tracking-wide text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-400">
              <tr>
                <th className="px-2 py-2">Cible</th>
                <th className="px-2 py-2">Libellé</th>
                <th className="px-2 py-2 text-right">Réduction</th>
                <th className="px-2 py-2 text-center">Actif</th>
                <th className="w-28 px-1 py-2 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-zinc-500">
                    {list.length === 0
                      ? "Aucune promotion pour le moment."
                      : "Aucun résultat pour cette recherche."}
                  </td>
                </tr>
              ) : (
                filteredList.map((p) => (
                  <tr
                    key={p._id}
                    className="border-t border-zinc-100 hover:bg-zinc-50/80 dark:border-zinc-800 dark:hover:bg-zinc-800/40"
                  >
                    <td className="max-w-[240px] truncate px-2 py-1.5 font-medium text-zinc-900 dark:text-white">
                      {describePromo(p)}
                    </td>
                    <td className="max-w-[160px] truncate px-2 py-1.5 text-zinc-600 dark:text-zinc-400">
                      {p.label?.trim() || "—"}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
                      {p.percentOff != null
                        ? `${p.percentOff} %`
                        : p.fixedOff != null
                          ? `${p.fixedOff} TND`
                          : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          p.active !== false
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {p.active !== false ? "Oui" : "Non"}
                      </span>
                    </td>
                    <td className="px-1 py-1">
                      <div className="flex items-center justify-center gap-0.5">
                        <AdminEditButton onClick={() => startEdit(p)} />
                        <AdminDeleteButton onClick={() => setDeletePromoId(p._id)} />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <AdminConfirmDialog
        open={Boolean(deletePromoId)}
        title="Supprimer cette promotion ?"
        description="Les prix affichés seront recalculés sans cette réduction."
        busy={deleteBusy}
        onCancel={() => setDeletePromoId(null)}
        onConfirm={() => {
          if (!deletePromoId) return;
          setDeleteBusy(true);
          void adminDelete(`/admin/promos/${encodeURIComponent(deletePromoId)}`)
            .then(() => {
              setDeletePromoId(null);
              load();
            })
            .catch(() => setErr("Suppression impossible."))
            .finally(() => setDeleteBusy(false));
        }}
      />
    </div>
  );
}
