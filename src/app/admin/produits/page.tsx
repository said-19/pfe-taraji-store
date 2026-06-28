"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { adminDelete, adminGet, adminPatch, adminPost } from "../../../lib/admin-api";
import { adminIconButtonDelete, adminPageHeader, adminPageLead, adminPageTitle, adminPrimaryButtonClass, adminPrimaryButtonClassSm } from "../../../lib/admin-ui";
import { AdminImageUpload } from "../../../components/admin-image-upload";
import {
  hasValidCatalogPlayers,
  isFlocageOfferedToClient,
} from "../../../lib/jersey-flocage";
import { fetchProductsMenu, productImageSrc, type ProductsMenuResponse } from "../../../lib/products-api";
import { type ColorVariationRow, splitSizeStockByColors } from "../../../lib/color-variations";

type SizeStockRow = { size: string; stock: number };

type AdminProductRow = {
  sku: string;
  title: string;
  price?: number;
  stock?: number;
  sizes?: string[];
  sizeStock?: SizeStockRow[];
  mainCategory?: string;
  subCategory?: string;
  visible?: boolean;
  availableFrom?: string;
};

type AdminProductFull = {
  _id: string;
  sku: string;
  legacyId: string;
  reference: string;
  title: string;
  slug: string;
  pathSlug: string;
  description: string;
  longDescription: string;
  price: number;
  currency: string;
  mainCategory: string;
  subCategory: string;
  brand: string;
  isFeatured: boolean;
  isNew: boolean;
  visible: boolean;
  availableFrom?: string;
  tags: string[];
  sizes: string[];
  colors: string[];
  stock: number;
  sizeStock: SizeStockRow[];
  colorVariations?: ColorVariationRow[];
  players: string[];
  flocageImageUrl?: string;
  imageUrl: string;
  imageGalleryUrls: string[];
  imagesByColor: Record<string, string[]>;
  compositionCare: string[];
  sizeFitLabel: string;
  sizeFitText: string;
  viewCount: number;
  soldCount: number;
};

type GalleryRow = { id: string; url: string; color: string };

function newGalleryRow(): GalleryRow {
  return { id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, url: "", color: "" };
}

/** Construit l’affichage galerie (sans JSON) à partir de la fiche BDD. */
function buildGalleryRowsFromProduct(d: AdminProductFull): GalleryRow[] {
  const ibc = d.imagesByColor && typeof d.imagesByColor === "object" ? d.imagesByColor : {};
  const mk = (url: string, color: string): GalleryRow => ({ ...newGalleryRow(), url, color });

  const hasPerColor = Object.keys(ibc).length > 0;
  if (hasPerColor) {
    const rows: GalleryRow[] = [];
    const seen = new Set<string>();
    const colorOrder = [...(d.colors ?? [])];
    for (const k of Object.keys(ibc)) {
      if (!colorOrder.includes(k)) colorOrder.push(k);
    }
    for (const c of colorOrder) {
      const list = Array.isArray(ibc[c]) ? ibc[c] : [];
      for (const u of list) {
        const t = String(u ?? "").trim();
        if (!t || seen.has(t)) continue;
        seen.add(t);
        rows.push(mk(t, c));
      }
    }
    const main = d.imageUrl?.trim();
    if (main && !seen.has(main)) {
      rows.unshift(mk(main, d.colors?.[0] ?? ""));
    }
    for (const u of d.imageGalleryUrls ?? []) {
      const t = String(u ?? "").trim();
      if (!t || seen.has(t)) continue;
      seen.add(t);
      rows.push(mk(t, ""));
    }
    return rows.length > 0 ? rows : [newGalleryRow()];
  }

  const rows: GalleryRow[] = [];
  const seen = new Set<string>();
  if (d.imageUrl?.trim()) {
    const t = d.imageUrl.trim();
    seen.add(t);
    rows.push(mk(t, ""));
  }
  for (const u of d.imageGalleryUrls ?? []) {
    const t = String(u ?? "").trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    rows.push(mk(t, ""));
  }
  return rows.length > 0 ? rows : [newGalleryRow()];
}

function buildPayloadFromGalleryRows(
  rows: GalleryRow[],
  fallbackImageUrl: string,
): { imageUrl: string; imageGalleryUrls: string[]; imagesByColor: Record<string, string[]> } {
  const filled = rows
    .map((r) => ({ url: r.url.trim(), color: r.color.trim() }))
    .filter((r) => r.url);
  const imageGalleryUrls: string[] = [];
  for (const r of filled) {
    if (!imageGalleryUrls.includes(r.url)) imageGalleryUrls.push(r.url);
  }
  const imageUrl = filled[0]?.url ?? fallbackImageUrl.trim() ?? "";
  const imagesByColor: Record<string, string[]> = {};
  for (const r of filled) {
    if (!r.color) continue;
    if (!imagesByColor[r.color]) imagesByColor[r.color] = [];
    if (!imagesByColor[r.color].includes(r.url)) imagesByColor[r.color].push(r.url);
  }
  return { imageUrl, imageGalleryUrls, imagesByColor };
}

const EMPTY_PRODUCT_FORM: AdminProductFull = {
  _id: "",
  sku: "",
  legacyId: "",
  reference: "",
  title: "",
  slug: "",
  pathSlug: "",
  description: "",
  longDescription: "",
  price: 0,
  currency: "TND",
  mainCategory: "",
  subCategory: "",
  brand: "",
  isFeatured: false,
  isNew: false,
  visible: true,
  availableFrom: "",
  tags: [],
  sizes: [],
  colors: [],
  stock: 0,
  sizeStock: [],
  players: [],
  flocageImageUrl: "",
  imageUrl: "",
  imageGalleryUrls: [],
  imagesByColor: {},
  compositionCare: [],
  sizeFitLabel: "",
  sizeFitText: "",
  viewCount: 0,
  soldCount: 0,
};

function normSize(s: string): string {
  return String(s ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

function IconEye({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconPencil({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconTrash({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M10 11v6M14 11v6" strokeLinecap="round" />
    </svg>
  );
}

function IconClose({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
    </svg>
  );
}

function ViewField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-zinc-100 py-2 last:border-0 dark:border-zinc-800">
      <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">{label}</p>
      <div className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">{children}</div>
    </div>
  );
}

function ChipList({ items }: { items: string[] }) {
  if (!items.length) return <span className="text-zinc-400">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((x) => (
        <span
          key={x}
          className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
        >
          {x}
        </span>
      ))}
    </div>
  );
}

function CatalogBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-3 rounded-lg border border-amber-200/80 bg-amber-50/40 p-3 first:mt-0 dark:border-amber-900/40 dark:bg-amber-950/15">
      <p className="mb-2 border-b border-amber-200/60 pb-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:border-amber-800/50 dark:text-amber-300">
        {title}
      </p>
      <div className="divide-y divide-amber-100/80 dark:divide-amber-900/30">{children}</div>
    </div>
  );
}

function FormBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="sm:col-span-2 mt-3 rounded-lg border border-zinc-200/90 bg-zinc-50/60 p-3 first:mt-0 dark:border-zinc-600 dark:bg-zinc-800/25">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-zinc-500">{title}</p>
      <div className="grid gap-2 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function normalizeRow(raw: unknown): AdminProductRow {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    sku: typeof o.sku === "string" ? o.sku : String(o.sku ?? ""),
    title: typeof o.title === "string" ? o.title : String(o.title ?? ""),
    price: Number(o.price) || 0,
    stock: Math.max(0, Math.floor(Number(o.stock) || 0)),
    sizes: Array.isArray(o.sizes) ? o.sizes.map((x) => normSize(String(x))).filter(Boolean) : [],
    sizeStock: [],
    mainCategory: typeof o.mainCategory === "string" ? o.mainCategory : undefined,
    subCategory: typeof o.subCategory === "string" ? o.subCategory : undefined,
    visible: o.visible !== false,
  };
}

function ViewModal({
  sku,
  onClose,
}: {
  sku: string | null;
  onClose: () => void;
}) {
  const [doc, setDoc] = useState<AdminProductFull | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!sku) {
      setDoc(null);
      return;
    }
    setErr(null);
    void adminGet<AdminProductFull>(`/admin/products/${encodeURIComponent(sku)}`)
      .then(setDoc)
      .catch((e) => setErr(e instanceof Error ? e.message : "Erreur"));
  }, [sku]);

  if (!sku) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Fermer" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-600 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2 dark:border-zinc-700">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Détails du produit</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Fermer"
          >
            <IconClose />
          </button>
        </div>
        <div className="max-h-[calc(90vh-3rem)] overflow-auto p-4 text-xs">
          {err ? <p className="text-red-600">{err}</p> : null}
          {doc ? (
            <div className="space-y-1">
              <div className="mb-3 rounded-lg border border-amber-200/60 bg-amber-50/30 px-3 py-2 dark:border-amber-900/50 dark:bg-amber-950/20">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                  Tous les champs du modèle <span className="font-mono">products.json</span> (+ médias)
                </p>
                <p className="mt-1 text-lg font-bold text-zinc-900 dark:text-white">{doc.title}</p>
                <p className="mt-0.5 font-mono text-[11px] text-amber-800 dark:text-amber-400">{doc.sku}</p>
              </div>

              <CatalogBlock title="id · reference — identifiants catalogue">
                <ViewField label="id (fichier)">
                  {doc.legacyId?.trim() ? <span className="font-mono text-[11px]">{doc.legacyId}</span> : "—"}
                </ViewField>
                <ViewField label="reference">
                  <p className="break-all font-mono text-[11px]">{doc.reference?.trim() ? doc.reference : "—"}</p>
                </ViewField>
                <ViewField label="slug (URL d’origine)">
                  <p className="break-all text-[12px] leading-snug">{doc.slug?.trim() || "—"}</p>
                </ViewField>
                <ViewField label="pathSlug (segment URL boutique)">
                  <span className="font-mono text-[11px]">{doc.pathSlug || "—"}</span>
                </ViewField>
              </CatalogBlock>

              <CatalogBlock title="mainCategory · subCategory · title · marque">
                <ViewField label="mainCategory">
                  <span className="font-mono text-[11px]">{doc.mainCategory || "—"}</span>
                </ViewField>
                <ViewField label="subCategory">
                  <span className="font-mono text-[11px]">{doc.subCategory || "—"}</span>
                </ViewField>
                <ViewField label="title">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">{doc.title}</p>
                </ViewField>
                <ViewField label="brand (marque)">
                  {doc.brand?.trim() || "—"}
                </ViewField>
              </CatalogBlock>

              <CatalogBlock title="price · currency · isNew · isFeatured">
                <ViewField label="price">
                  <p className="font-semibold tabular-nums">
                    {Number(doc.price).toFixed(2)} {doc.currency || "TND"}
                  </p>
                </ViewField>
                <ViewField label="currency">{(doc.currency || "TND").trim()}</ViewField>
                <ViewField label="isNew / isFeatured">
                  <p>
                    {[doc.isNew && "Nouveau (isNew)", doc.isFeatured && "Mis en avant (isFeatured)"]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </ViewField>
                <ViewField label="tags">
                  <ChipList items={doc.tags ?? []} />
                </ViewField>
              </CatalogBlock>

              <CatalogBlock title="sizes · colors · stock · sizeStock · colorVariations">
                <ViewField label="sizes">
                  <ChipList items={doc.sizes ?? []} />
                </ViewField>
                <ViewField label="colors">
                  <ChipList items={doc.colors ?? []} />
                </ViewField>
                <ViewField label="stock (total)">
                  <span className="tabular-nums font-semibold">{doc.stock ?? 0}</span>
                </ViewField>
                <ViewField label="sizeStock">
                  {(doc.sizeStock ?? []).length === 0 ? (
                    <span className="text-zinc-400">—</span>
                  ) : (
                    <ul className="grid max-w-2xl grid-cols-2 gap-1 sm:grid-cols-4">
                      {(doc.sizeStock ?? []).map((r) => (
                        <li
                          key={r.size}
                          className="flex justify-between rounded border border-zinc-200 px-2 py-1 text-[11px] dark:border-zinc-600"
                        >
                          <span className="font-semibold">{r.size}</span>
                          <span className="tabular-nums">{r.stock}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </ViewField>
                <ViewField label="colorVariations">
                  {(doc.colorVariations ?? []).length === 0 ? (
                    <span className="text-zinc-400">—</span>
                  ) : (
                    <div className="space-y-2">
                      {(doc.colorVariations ?? []).map((cv) => (
                        <div key={cv.color} className="rounded-md border border-zinc-200 p-2 dark:border-zinc-600">
                          <p className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                            {cv.color}
                            <span className="ml-2 font-normal text-zinc-500">(stock {cv.stock ?? 0})</span>
                          </p>
                          <ul className="mt-1 grid grid-cols-2 gap-1 sm:grid-cols-4">
                            {(cv.sizeStock ?? []).map((r) => (
                              <li
                                key={`${cv.color}-${r.size}`}
                                className="flex justify-between rounded border border-zinc-100 px-2 py-0.5 text-[10px] dark:border-zinc-700"
                              >
                                <span>{r.size}</span>
                                <span className="tabular-nums">{r.stock}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </ViewField>
              </CatalogBlock>

              <CatalogBlock title="Médias (BDD : imageUrl, imageGalleryUrls, imagesByColor — absents du JSON)">
                <ViewField label="imageUrl (principale)">
                  {doc.imageUrl?.trim() ? (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={productImageSrc(doc.imageUrl)}
                        alt=""
                        className="h-32 w-32 rounded-lg border border-zinc-200 object-contain dark:border-zinc-600"
                      />
                      <p className="break-all font-mono text-[10px] text-zinc-500">{doc.imageUrl}</p>
                    </div>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </ViewField>

              <ViewField label="imageGalleryUrls">
                {(doc.imageGalleryUrls ?? []).filter(Boolean).length === 0 ? (
                  <span className="text-zinc-400">—</span>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(doc.imageGalleryUrls ?? [])
                      .filter(Boolean)
                      .map((u) => (
                        <div key={u} className="flex flex-col items-center gap-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={productImageSrc(u)}
                            alt=""
                            className="h-16 w-16 rounded border border-zinc-200 object-contain dark:border-zinc-600"
                          />
                          <span className="max-w-[6rem] truncate font-mono text-[9px] text-zinc-500">{u}</span>
                        </div>
                      ))}
                  </div>
                )}
              </ViewField>

              <ViewField label="imagesByColor">
                {Object.keys(doc.imagesByColor ?? {}).length === 0 ? (
                  <span className="text-zinc-400">—</span>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(doc.imagesByColor ?? {}).map(([color, urls]) => (
                      <div key={color}>
                        <p className="text-[11px] font-semibold text-[#b45309] dark:text-[#d4af37]">{color}</p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {(urls ?? []).filter(Boolean).map((u) => (
                            <div key={`${color}-${u}`} className="flex flex-col items-center gap-1">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={productImageSrc(u)}
                                alt=""
                                className="h-14 w-14 rounded border border-zinc-200 object-contain dark:border-zinc-600"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ViewField>
              </CatalogBlock>

              <CatalogBlock title="longDescription · compositionCare · sizeFitLabel · sizeFitText · description">
                <ViewField label="longDescription">
                  <p className="max-h-48 overflow-y-auto whitespace-pre-wrap text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {doc.longDescription?.trim() || "—"}
                  </p>
                </ViewField>
                <ViewField label="compositionCare (lignes)">
                  {(doc.compositionCare ?? []).length === 0 ? (
                    <span className="text-zinc-400">—</span>
                  ) : (
                    <ul className="list-inside list-disc text-[13px]">
                      {(doc.compositionCare ?? []).map((line, i) => (
                        <li key={`${i}-${line.slice(0, 32)}`}>{line}</li>
                      ))}
                    </ul>
                  )}
                </ViewField>
                <ViewField label="sizeFitLabel">
                  <p>{doc.sizeFitLabel?.trim() || "—"}</p>
                </ViewField>
                <ViewField label="sizeFitText">
                  {doc.sizeFitText?.trim() ? (
                    <p className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">{doc.sizeFitText}</p>
                  ) : (
                    "—"
                  )}
                </ViewField>
                <ViewField label="description (courte, optionnelle)">
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{doc.description?.trim() || "—"}</p>
                </ViewField>
              </CatalogBlock>

              <CatalogBlock title="player (liste joueurs)">
                <ViewField label="player">
                  {(doc.players ?? []).length === 0 ? (
                    <span className="text-zinc-400">—</span>
                  ) : (
                    <ul className="max-h-40 overflow-y-auto font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                      {(doc.players ?? []).map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  )}
                </ViewField>
              </CatalogBlock>

              <CatalogBlock title="Boutique (hors products.json)">
                <ViewField label="visible">
                  <span className={doc.visible ? "text-emerald-600" : "text-red-600"}>
                    {doc.visible ? "Oui (affiché côté clients)" : "Non (masqué côté clients)"}
                  </span>
                </ViewField>
                <ViewField label="affichage automatique (date)">
                  {doc.availableFrom?.trim() ? (
                    <span>{new Date(doc.availableFrom).toLocaleString("fr-FR")}</span>
                  ) : (
                    <span className="text-zinc-400">Immédiat</span>
                  )}
                </ViewField>
                <ViewField label="flocage visible côté client">
                  <span
                    className={
                      doc && isFlocageOfferedToClient(doc)
                        ? "font-semibold text-emerald-600"
                        : "text-zinc-500"
                    }
                  >
                    {doc && isFlocageOfferedToClient(doc)
                      ? "Oui — bloc « Personnalisez cet article » visible côté client"
                      : "Non — renseignez joueurs (format valide) + image flocage"}
                  </span>
                </ViewField>
                <ViewField label="image flocage (admin)">
                  {doc.flocageImageUrl?.trim() ? (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={productImageSrc(doc.flocageImageUrl)}
                        alt="Aperçu flocage"
                        className="h-32 w-32 rounded-lg border border-zinc-200 object-contain dark:border-zinc-600"
                      />
                      <span className="break-all font-mono text-[11px]">
                        {doc.flocageImageUrl}
                      </span>
                    </div>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </ViewField>
                <ViewField label="viewCount / soldCount">
                  <p className="text-zinc-600 dark:text-zinc-400">
                    Vues {doc.viewCount ?? 0} · Ventes (cumul) {doc.soldCount ?? 0}
                  </p>
                </ViewField>
              </CatalogBlock>
            </div>
          ) : !err ? (
            <p className="text-zinc-500">Chargement…</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function EditModal({
  sku,
  createMode = false,
  onClose,
  onSaved,
}: {
  sku: string | null;
  createMode?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState<AdminProductFull | null>(null);
  const [lines, setLines] = useState<SizeStockRow[]>([]);
  const [tagsCsv, setTagsCsv] = useState("");
  const [colorsCsv, setColorsCsv] = useState("");
  const [sizesCsv, setSizesCsv] = useState("");
  const [galleryRows, setGalleryRows] = useState<GalleryRow[]>([newGalleryRow()]);
  const [careText, setCareText] = useState("");
  const [playersText, setPlayersText] = useState("");
  const [productsMenu, setProductsMenu] = useState<ProductsMenuResponse | null>(null);
  const [colorStocks, setColorStocks] = useState<{ color: string; stock: number }[]>([]);
  const [colorSizeStocks, setColorSizeStocks] = useState<Record<string, Record<string, number>>>({});

  useEffect(() => {
    const load = () => {
      void fetchProductsMenu()
        .then(setProductsMenu)
        .catch(() => setProductsMenu(null));
    };
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);

  useEffect(() => {
    if (!sku && !createMode) {
      setF(null);
      return;
    }
    if (createMode) {
      setF({ ...EMPTY_PRODUCT_FORM });
      setTagsCsv("");
      setColorsCsv("");
      setSizesCsv("");
      setGalleryRows([newGalleryRow()]);
      setCareText("");
      setPlayersText("");
      setColorStocks([]);
      setColorSizeStocks({});
      setLines([]);
      setLoading(false);
      return;
    }
    const skuKey = sku;
    if (!skuKey) {
      setLoading(false);
      setF(null);
      return;
    }
    setLoading(true);
    setErr(null);
    void adminGet<AdminProductFull>(`/admin/products/${encodeURIComponent(skuKey)}`)
      .then((d) => {
        setF({ ...d, reference: typeof d.reference === "string" ? d.reference : "" });
        setTagsCsv((d.tags ?? []).join(", "));
        setColorsCsv((d.colors ?? []).join(", "));
        setSizesCsv((d.sizes ?? []).join(", "));
        setGalleryRows(buildGalleryRowsFromProduct(d));
        setCareText((d.compositionCare ?? []).join("\n"));
        setPlayersText((d.players ?? []).join("\n"));
        setColorStocks((d.colorVariations ?? []).map((x) => ({ color: x.color, stock: x.stock })));
        const css: Record<string, Record<string, number>> = {};
        for (const cv of d.colorVariations ?? []) {
          const bySize: Record<string, number> = {};
          for (const sr of cv.sizeStock ?? []) {
            const key = normSize(sr.size);
            if (!key) continue;
            bySize[key] = Math.max(0, Math.floor(Number(sr.stock) || 0));
          }
          css[cv.color] = bySize;
        }
        setColorSizeStocks(css);
        const m = new Map<string, number>();
        for (const r of d.sizeStock ?? []) {
          const k = normSize(r.size);
          if (k) m.set(k, Math.max(0, Math.floor(Number(r.stock) || 0)));
        }
        const sz = (d.sizes ?? []).map(normSize).filter(Boolean);
        if (sz.length) {
          setLines(sz.map((size) => ({ size, stock: m.get(size) ?? 0 })));
        } else {
          setLines([...m.entries()].map(([size, stock]) => ({ size, stock })));
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Erreur"))
      .finally(() => setLoading(false));
  }, [sku, createMode]);

  const save = async () => {
    if (!f) return;
    setBusy(true);
    setErr(null);
    try {
      const tags = tagsCsv
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const colors = colorsCsv
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const sizes = sizesCsv
        .split(",")
        .map((t) => normSize(t))
        .filter(Boolean);
      const stockBySize = new Map(
        lines.map((l) => [normSize(l.size), Math.max(0, Math.floor(l.stock))]),
      );
      const compositionCare = careText
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean);
      const players = playersText
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean);
      const uniqueGalleryUrls = [...new Set(galleryRows.map((g) => g.url.trim()).filter(Boolean))];
      if (players.length > 0) {
        if (!hasValidCatalogPlayers(players)) {
          setErr(
            'Format joueur invalide : une ligne par joueur, ex. « 10 Yan Sasse » (numéro, espace, nom).',
          );
          setBusy(false);
          return;
        }
        const fl = (f.flocageImageUrl ?? "").trim();
        if (!fl) {
          setErr("Choisissez une image de flocage dans la galerie (obligatoire si la liste de joueurs n'est pas vide).");
          setBusy(false);
          return;
        }
        if (!uniqueGalleryUrls.includes(fl)) {
          setErr("L'image de flocage doit être l'une des photos de la galerie.");
          setBusy(false);
          return;
        }
      }
      const { imageUrl, imageGalleryUrls, imagesByColor } = buildPayloadFromGalleryRows(galleryRows, f.imageUrl);
      const stock = Math.max(0, Math.floor(Number(f.stock) || 0));
      const sizeKeys = sizes.length > 0 ? sizes : lines.map((l) => normSize(l.size)).filter(Boolean);
      const colorVariations =
        colorStocks.length > 0
          ? colorStocks
              .filter((x) => x.color.trim())
              .map((x) => {
                const color = x.color.trim();
                const bySize = colorSizeStocks[color] ?? {};
                const sizeRows = sizeKeys.map((size) => ({
                  size,
                  stock: Math.max(0, Math.floor(Number(bySize[size]) || 0)),
                }));
                const sumSizes = sizeRows.reduce((a, s) => a + s.stock, 0);
                const declared = Math.max(0, Math.floor(Number(x.stock) || 0));
                return {
                  color,
                  stock: sizeRows.length > 0 ? sumSizes : declared,
                  sizeStock: sizeRows,
                  _declared: declared,
                };
              })
          : undefined;
      const sizeStockBuilt =
        colors.length > 0
          ? sizeKeys.map((size) => ({
              size,
              stock: (colorVariations ?? []).reduce((acc, row) => {
                const hit = row.sizeStock.find((x) => normSize(x.size) === size);
                return acc + (hit ? hit.stock : 0);
              }, 0),
            }))
          : sizes.length > 0
            ? sizes.map((size) => ({ size, stock: stockBySize.get(size) ?? 0 }))
            : lines.map((l) => ({
                size: normSize(l.size),
                stock: Math.max(0, Math.floor(Number(l.stock) || 0)),
              }));
      const sizeTotal = sizeStockBuilt.reduce((a, x) => a + x.stock, 0);
      if (sizeStockBuilt.length > 0 && sizeTotal !== stock) {
        setErr("Le stock total doit être égal à la somme du stock par taille.");
        setBusy(false);
        return;
      }
      if (colors.length > 0 && (!colorVariations || colorVariations.length === 0)) {
        setErr("Si le produit a des couleurs, le stock par couleur est obligatoire.");
        setBusy(false);
        return;
      }
      const colorsTotal = (colorVariations ?? []).reduce((a, x) => a + x.stock, 0);
      if (colorVariations && colorsTotal !== stock) {
        setErr("Le stock total doit être égal à la somme du stock par couleur.");
        setBusy(false);
        return;
      }
      if (colorVariations) {
        for (const row of colorVariations) {
          if (row.sizeStock.length > 0 && row.stock !== row._declared) {
            setErr(`Pour la couleur ${row.color}, le stock déclaré doit être égal au total des tailles.`);
            setBusy(false);
            return;
          }
        }
        for (const sizeRow of sizeStockBuilt) {
          const sizeKey = normSize(sizeRow.size);
          const sumBySize = colorVariations.reduce((acc, row) => {
            const hit = row.sizeStock.find((x) => normSize(x.size) === sizeKey);
            return acc + (hit ? hit.stock : 0);
          }, 0);
          if (sumBySize !== sizeRow.stock) {
            setErr(`Pour la taille ${sizeKey}, le cumul des couleurs doit être égal au stock par taille.`);
            setBusy(false);
            return;
          }
        }
      }
      const payload = {
        sku: f.sku,
        title: f.title,
        slug: f.slug,
        pathSlug: f.pathSlug,
        description: f.description,
        longDescription: f.longDescription,
        price: f.price,
        currency: f.currency,
        mainCategory: f.mainCategory,
        subCategory: f.subCategory,
        brand: f.brand,
        isFeatured: f.isFeatured,
        isNew: f.isNew,
        legacyId: f.legacyId,
        reference: f.reference,
        imageUrl,
        sizeFitLabel: f.sizeFitLabel,
        sizeFitText: f.sizeFitText,
        tags,
        colors,
        sizes,
        imageGalleryUrls,
        imagesByColor,
        compositionCare,
        players,
        flocageImageUrl: f.flocageImageUrl?.trim() || "",
        sizeStock: sizeStockBuilt,
        stock,
        visible: f.visible,
        availableFrom: f.availableFrom?.trim() || "",
        colorVariations: colorVariations?.map(({ _declared, ...rest }) => rest),
      };
      if (createMode) {
        await adminPost<AdminProductFull>("/admin/products", payload);
      } else if (sku) {
        await adminPatch<AdminProductFull>(`/admin/products/${encodeURIComponent(sku)}/details`, payload);
      }
      onSaved();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  const colorVariationsPreview = useMemo((): ColorVariationRow[] => {
    if (!f) return [];
    const colors = colorsCsv
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
    const sizes = sizesCsv
      .split(",")
      .map((t) => normSize(t))
      .filter(Boolean);
    const stockBySize = new Map(
      lines.map((l) => [normSize(l.size), Math.max(0, Math.floor(Number(l.stock) || 0))]),
    );
    const sizeStockBuilt =
      sizes.length > 0
        ? sizes.map((size) => ({ size, stock: stockBySize.get(size) ?? 0 }))
        : lines.map((l) => ({
            size: normSize(l.size),
            stock: Math.max(0, Math.floor(Number(l.stock) || 0)),
          }));
    return splitSizeStockByColors(colors, sizeStockBuilt);
  }, [f, colorsCsv, sizesCsv, lines]);

  const colorOptions = colorsCsv
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  const galleryPhotoUrls = useMemo(() => {
    const urls = galleryRows.map((g) => g.url.trim()).filter(Boolean);
    return [...new Set(urls)];
  }, [galleryRows]);

  const stockConsistency = useMemo(() => {
    const total = Math.max(0, Math.floor(Number(f?.stock) || 0));
    const bySizeTotal = lines.reduce((a, l) => a + Math.max(0, Math.floor(Number(l.stock) || 0)), 0);
    const byColorTotal = colorStocks.reduce((a, c) => a + Math.max(0, Math.floor(Number(c.stock) || 0)), 0);
    const sizeRows = lines.map((l) => ({ key: normSize(l.size), stock: Math.max(0, Math.floor(Number(l.stock) || 0)) }));
    const colorRows = colorStocks.map((c) => ({ color: c.color.trim(), stock: Math.max(0, Math.floor(Number(c.stock) || 0)) }));
    const colorChecks = colorRows.map((row) => {
      const bySize = colorSizeStocks[row.color] ?? {};
      const sum = sizeRows.reduce((acc, s) => acc + Math.max(0, Math.floor(Number(bySize[s.key]) || 0)), 0);
      return { color: row.color, ok: sum === row.stock, sum, declared: row.stock };
    });
    const sizeChecks = sizeRows.map((s) => {
      const sum = colorRows.reduce((acc, c) => {
        const bySize = colorSizeStocks[c.color] ?? {};
        return acc + Math.max(0, Math.floor(Number(bySize[s.key]) || 0));
      }, 0);
      return { size: s.key, ok: sum === s.stock, sum, declared: s.stock };
    });
    return {
      total,
      bySizeTotal,
      byColorTotal,
      totalVsSizeOk: sizeRows.length === 0 || total === bySizeTotal,
      totalVsColorOk: colorRows.length === 0 || total === byColorTotal,
      colorChecks,
      sizeChecks,
    };
  }, [f?.stock, lines, colorStocks, colorSizeStocks]);

  useEffect(() => {
    setColorStocks((prev) => {
      const by = new Map(prev.map((x) => [x.color, x.stock]));
      return colorOptions.map((color) => ({ color, stock: by.get(color) ?? 0 }));
    });
  }, [colorsCsv]);

  useEffect(() => {
    const sizeKeys = (sizesCsv
      .split(",")
      .map((t) => normSize(t))
      .filter(Boolean) || []);
    setColorSizeStocks((prev) => {
      const next: Record<string, Record<string, number>> = {};
      for (const color of colorOptions) {
        const bySizePrev = prev[color] ?? {};
        const bySize: Record<string, number> = {};
        for (const size of sizeKeys) {
          bySize[size] = Math.max(0, Math.floor(Number(bySizePrev[size]) || 0));
        }
        next[color] = bySize;
      }
      return next;
    });
  }, [colorOptions.join("|"), sizesCsv]);

  useEffect(() => {
    if (colorOptions.length === 0) return;
    const sizeKeys = sizesCsv
      .split(",")
      .map((t) => normSize(t))
      .filter(Boolean);
    setLines(
      sizeKeys.map((size) => ({
        size,
        stock: colorOptions.reduce((acc, color) => {
          const bySize = colorSizeStocks[color] ?? {};
          return acc + Math.max(0, Math.floor(Number(bySize[size]) || 0));
        }, 0),
      })),
    );
  }, [colorOptions.join("|"), sizesCsv, colorSizeStocks]);

  if (!sku && !createMode) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Fermer" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-600 dark:bg-zinc-900">
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-3 py-2 dark:border-zinc-700">
          <h2 className="truncate text-sm font-bold text-zinc-900 dark:text-white">
            {createMode ? "Nouveau produit" : `Modifier · ${sku}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <IconClose />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {loading ? <p className="text-xs text-zinc-500">Chargement…</p> : null}
          {err ? <p className="mb-2 text-xs text-red-600">{err}</p> : null}
          {f ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <p className="sm:col-span-2 text-[10px] leading-relaxed text-zinc-500">
                Saisie calquée sur <span className="font-mono">products.json</span> : mêmes noms d’attributs. Les
                images et vues/ventes sont en base. Le <span className="font-mono">colorVariations</span> est recalculé
                côté serveur à l’enregistrement.
              </p>

              <FormBlock title="id · reference">
                <label className="text-[10px] font-semibold uppercase text-zinc-500">
                  id (legacyId)
                  <input
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.legacyId}
                    onChange={(e) => setF({ ...f, legacyId: e.target.value })}
                    placeholder="ex. enf_tsh_001"
                  />
                </label>
                <label className="text-[10px] font-semibold uppercase text-zinc-500">
                  reference
                  <input
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-xs dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.reference}
                    onChange={(e) => setF({ ...f, reference: e.target.value })}
                    placeholder="Clé longue (comme dans le JSON)"
                  />
                </label>
              </FormBlock>

              <FormBlock title="SKU · Catégories · Titre">
                <label className="text-[10px] font-semibold uppercase text-zinc-500">
                  sku
                  <input
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.sku}
                    disabled={!createMode}
                    onChange={(e) => setF({ ...f, sku: e.target.value.toUpperCase() })}
                  />
                </label>
                <label className="text-[10px] font-semibold uppercase text-zinc-500">
                  Catégorie principale (mainCategory)
                  <select
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.mainCategory}
                    onChange={(e) => setF({ ...f, mainCategory: e.target.value })}
                  >
                    <option value="">— Choisir —</option>
                    {(productsMenu?.categories ?? []).map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label} ({c.key})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[10px] font-semibold uppercase text-zinc-500">
                  Sous-catégorie (subCategory)
                  <select
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.subCategory}
                    onChange={(e) => setF({ ...f, subCategory: e.target.value })}
                  >
                    <option value="">— Choisir —</option>
                    {(productsMenu?.categories ?? [])
                      .find((c) => c.key === f.mainCategory)
                      ?.subcategories.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label} ({s.key})
                        </option>
                      )) ?? []}
                  </select>
                </label>
                <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                  Titre (title)
                  <input
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.title}
                    onChange={(e) => setF({ ...f, title: e.target.value })}
                  />
                </label>
              </FormBlock>

              <FormBlock title="Slug · URL interne">
                <label className="text-[10px] font-semibold uppercase text-zinc-500">
                  slug
                  <input
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.slug}
                    onChange={(e) => setF({ ...f, slug: e.target.value })}
                    placeholder="URL source / boutique"
                  />
                </label>
                <label className="text-[10px] font-semibold uppercase text-zinc-500">
                  pathSlug (URL interne)
                  <input
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.pathSlug}
                    onChange={(e) => setF({ ...f, pathSlug: e.target.value })}
                    placeholder="Segment URL interne"
                  />
                </label>
              </FormBlock>

              <FormBlock title="Prix · Marque · Badges · Tags">
              <label className="text-[10px] font-semibold uppercase text-zinc-500">
                Prix (price)
                <input
                  type="number"
                  className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  value={f.price}
                  onChange={(e) => setF({ ...f, price: Number(e.target.value) || 0 })}
                />
              </label>
              <label className="text-[10px] font-semibold uppercase text-zinc-500">
                Devise (currency)
                <input
                  className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  value={f.currency}
                  onChange={(e) => setF({ ...f, currency: e.target.value })}
                />
              </label>
              <label className="text-[10px] font-semibold uppercase text-zinc-500">
                Marque (brand)
                <input
                  className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  value={f.brand}
                  onChange={(e) => setF({ ...f, brand: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2 text-[10px] font-semibold uppercase text-zinc-500">
                <input
                  type="checkbox"
                  checked={f.isNew}
                  onChange={(e) => setF({ ...f, isNew: e.target.checked })}
                />
                Nouveau (isNew)
              </label>
              <label className="flex items-center gap-2 text-[10px] font-semibold uppercase text-zinc-500">
                <input
                  type="checkbox"
                  checked={f.isFeatured}
                  onChange={(e) => setF({ ...f, isFeatured: e.target.checked })}
                />
                Mis en avant (isFeatured)
              </label>
              <label className="flex items-center gap-2 text-[10px] font-semibold uppercase text-zinc-500">
                <input
                  type="checkbox"
                  checked={f.visible}
                  onChange={(e) => setF({ ...f, visible: e.target.checked })}
                />
                Visible côté clients (visible)
              </label>
              <label className="text-[10px] font-semibold uppercase text-zinc-500">
                Date affichage auto (optionnel)
                <input
                  type="datetime-local"
                  className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  value={f.availableFrom ? String(f.availableFrom).slice(0, 16) : ""}
                  onChange={(e) => setF({ ...f, availableFrom: e.target.value || "" })}
                />
              </label>
              <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                Tags (séparés par virgules)
                <input
                  className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  value={tagsCsv}
                  onChange={(e) => setTagsCsv(e.target.value)}
                />
              </label>
              </FormBlock>

              <FormBlock title="Tailles · Couleurs">
              <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                Tailles (sizes, séparées par virgules)
                <input
                  className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  value={sizesCsv}
                  onChange={(e) => setSizesCsv(e.target.value)}
                />
              </label>
              <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                Couleurs (colors, séparées par virgules)
                <input
                  className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  value={colorsCsv}
                  onChange={(e) => setColorsCsv(e.target.value)}
                />
              </label>
              </FormBlock>

              <FormBlock title="Stock total · Stock par taille · Stock par couleur">
                <div className="sm:col-span-2 rounded border border-zinc-200 bg-zinc-50 px-2 py-2 text-[10px] dark:border-zinc-600 dark:bg-zinc-900/40">
                  <p className="font-semibold uppercase text-zinc-500">Contrôle des écarts (temps réel)</p>
                  <ul className="mt-1 space-y-1">
                    <li className={stockConsistency.totalVsSizeOk ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>
                      Total vs tailles: {stockConsistency.total} = {stockConsistency.bySizeTotal}
                    </li>
                    <li className={stockConsistency.totalVsColorOk ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>
                      Total vs couleurs: {stockConsistency.total} = {stockConsistency.byColorTotal}
                    </li>
                    {stockConsistency.colorChecks
                      .filter((x) => !x.ok)
                      .slice(0, 3)
                      .map((x) => (
                        <li key={`err-c-${x.color}`} className="text-red-700 dark:text-red-400">
                          Couleur {x.color}: {x.declared} != {x.sum} (somme tailles)
                        </li>
                      ))}
                    {stockConsistency.sizeChecks
                      .filter((x) => !x.ok)
                      .slice(0, 3)
                      .map((x) => (
                        <li key={`err-s-${x.size}`} className="text-red-700 dark:text-red-400">
                          Taille {x.size}: {x.declared} != {x.sum} (somme couleurs)
                        </li>
                      ))}
                  </ul>
                </div>
                <label className="sm:col-span-2 rounded border border-zinc-200 bg-white px-2 py-2 text-[10px] font-semibold uppercase text-zinc-500 dark:border-zinc-600 dark:bg-zinc-900/40">
                  Stock total (saisi par admin)
                  <input
                    type="number"
                    min={0}
                    className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm tabular-nums text-zinc-900 dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                    value={f.stock}
                    onChange={(e) => setF({ ...f, stock: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                  />
                </label>
                <div className="sm:col-span-2">
                  <p className="text-[10px] font-semibold uppercase text-zinc-500">Stock par taille (sizeStock)</p>
                  {colorOptions.length > 0 ? (
                    <p className="mt-1 text-[10px] text-zinc-500">
                      Calculé automatiquement depuis le stock par taille de chaque couleur.
                    </p>
                  ) : null}
                  <div className="mt-1 grid max-h-40 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-4">
                    {lines.map((l, i) => (
                      <div
                        key={`${l.size}-${i}`}
                        className="flex items-center gap-1 rounded border border-zinc-200 px-1 py-0.5 dark:border-zinc-600"
                      >
                        <span className="w-9 truncate text-[9px] font-semibold">{l.size}</span>
                        <input
                          type="number"
                          min={0}
                          className="w-full min-w-0 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                          value={l.stock}
                          disabled={colorOptions.length > 0}
                          onChange={(e) => {
                            const v = Math.max(0, Math.floor(Number(e.target.value) || 0));
                            setLines((prev) => {
                              const n = [...prev];
                              n[i] = { ...n[i], stock: v };
                              return n;
                            });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2 rounded border border-dashed border-zinc-300 px-2 py-2 dark:border-zinc-600">
                  <p className="text-[10px] font-semibold uppercase text-zinc-500">Aperçu colorVariations</p>
                  {colorVariationsPreview.length === 0 ? (
                    <p className="mt-1 text-[10px] text-zinc-400">Ajoutez des couleurs et des quantités par taille.</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {colorVariationsPreview.map((cv) => (
                        <li key={cv.color} className="text-[10px] text-zinc-700 dark:text-zinc-300">
                          <span className="font-semibold">{cv.color}</span> ({cv.stock}) :{" "}
                          {(cv.sizeStock ?? [])
                            .map((r) => `${r.size}=${r.stock}`)
                            .join(", ")}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="sm:col-span-2 rounded border border-zinc-200 px-2 py-2 dark:border-zinc-600">
                  <p className="text-[10px] font-semibold uppercase text-zinc-500">Stock par couleur (saisie admin)</p>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    La somme des couleurs doit être égale au stock total.
                  </p>
                  {!colorOptions.length ? (
                    <p className="mt-1 text-[10px] text-zinc-400">Ajoutez d'abord des couleurs dans le champ colors.</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {colorStocks.map((row, idx) => (
                        <label key={row.color} className="flex items-center gap-2 text-[10px]">
                          <span className="w-24 truncate font-semibold">{row.color}</span>
                          <input
                            type="number"
                            min={0}
                            className="w-full rounded border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                            value={row.stock}
                            onChange={(e) => {
                              const v = Math.max(0, Math.floor(Number(e.target.value) || 0));
                              setColorStocks((prev) => {
                                const next = [...prev];
                                next[idx] = { ...next[idx], stock: v };
                                return next;
                              });
                            }}
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <div className="sm:col-span-2 rounded border border-zinc-200 px-2 py-2 dark:border-zinc-600">
                  <p className="text-[10px] font-semibold uppercase text-zinc-500">Stock par taille pour chaque couleur</p>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    Pour chaque couleur et chaque taille, les totaux doivent correspondre exactement.
                  </p>
                  {!colorOptions.length || !lines.length ? (
                    <p className="mt-1 text-[10px] text-zinc-400">Renseignez d'abord couleurs et tailles.</p>
                  ) : (
                    <div className="mt-2 overflow-x-auto">
                      <table className="min-w-full border-collapse text-[10px]">
                        <thead>
                          <tr>
                            <th className="border border-zinc-200 px-2 py-1 text-left dark:border-zinc-700">Couleur</th>
                            {lines.map((s) => (
                              <th key={`head-${s.size}`} className="border border-zinc-200 px-2 py-1 dark:border-zinc-700">
                                {s.size}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {colorOptions.map((color) => (
                            <tr key={`row-${color}`}>
                              <td className="border border-zinc-200 px-2 py-1 font-semibold dark:border-zinc-700">{color}</td>
                              {lines.map((s) => (
                                <td key={`${color}-${s.size}`} className="border border-zinc-200 px-1 py-1 dark:border-zinc-700">
                                  <input
                                    type="number"
                                    min={0}
                                    className="w-16 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                                    value={colorSizeStocks[color]?.[normSize(s.size)] ?? 0}
                                    onChange={(e) => {
                                      const v = Math.max(0, Math.floor(Number(e.target.value) || 0));
                                      const sizeKey = normSize(s.size);
                                      setColorSizeStocks((prev) => ({
                                        ...prev,
                                        [color]: { ...(prev[color] ?? {}), [sizeKey]: v },
                                      }));
                                    }}
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </FormBlock>

              <FormBlock title="longDescription · compositionCare · sizeFitLabel · sizeFitText · description">
                <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                  longDescription
                  <textarea
                    rows={4}
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.longDescription}
                    onChange={(e) => setF({ ...f, longDescription: e.target.value })}
                  />
                </label>
                <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                  compositionCare (1 ligne = 1 puce)
                  <textarea
                    rows={3}
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] dark:border-zinc-600 dark:bg-zinc-950"
                    value={careText}
                    onChange={(e) => setCareText(e.target.value)}
                  />
                </label>
                <label className="text-[10px] font-semibold uppercase text-zinc-500">
                  sizeFitLabel
                  <input
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.sizeFitLabel}
                    onChange={(e) => setF({ ...f, sizeFitLabel: e.target.value })}
                  />
                </label>
                <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                  sizeFitText
                  <textarea
                    rows={3}
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.sizeFitText}
                    onChange={(e) => setF({ ...f, sizeFitText: e.target.value })}
                  />
                </label>
                <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                  description (courte, optionnelle)
                  <textarea
                    rows={2}
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                    value={f.description}
                    onChange={(e) => setF({ ...f, description: e.target.value })}
                  />
                </label>
              </FormBlock>

              <FormBlock title="player (joueurs)">
                <label className="sm:col-span-2 text-[10px] font-semibold uppercase text-zinc-500">
                  player (1 par ligne)
                  <textarea
                    rows={4}
                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-[11px] dark:border-zinc-600 dark:bg-zinc-950"
                    value={playersText}
                    onChange={(e) => setPlayersText(e.target.value)}
                  />
                </label>
                <div className="sm:col-span-2">
                  <p className="text-[10px] font-semibold uppercase text-zinc-500">
                    Image flocage (photo de la galerie — obligatoire si joueurs)
                  </p>
                  <p className="mt-0.5 text-[10px] text-zinc-500">
                    Cliquez sur une vignette pour l&apos;aperçu personnalisation côté client.
                  </p>
                  {galleryPhotoUrls.length === 0 ? (
                    <p className="mt-2 text-[10px] text-amber-700 dark:text-amber-400">
                      Ajoutez d&apos;abord des photos dans la galerie médias ci-dessous.
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap items-stretch gap-2">
                      <label
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 px-2 py-1 text-center text-[10px] ${
                          !(f.flocageImageUrl ?? "").trim()
                            ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30"
                            : "border-zinc-200 dark:border-zinc-600"
                        }`}
                      >
                        <input
                          type="radio"
                          className="sr-only"
                          name="flocage-gallery-pick"
                          checked={!(f.flocageImageUrl ?? "").trim()}
                          onChange={() => setF({ ...f, flocageImageUrl: "" })}
                        />
                        Aucune
                        <span className="mt-0.5 text-[9px] font-normal text-zinc-500">(interdit si joueurs)</span>
                      </label>
                      {galleryPhotoUrls.map((u) => {
                        const picked = (f.flocageImageUrl ?? "").trim() === u;
                        return (
                          <label
                            key={u}
                            className={`relative cursor-pointer overflow-hidden rounded-lg border-2 ${
                              picked ? "border-amber-500 ring-1 ring-amber-400" : "border-zinc-200 dark:border-zinc-600"
                            }`}
                          >
                            <input
                              type="radio"
                              className="sr-only"
                              name="flocage-gallery-pick"
                              checked={picked}
                              onChange={() => setF({ ...f, flocageImageUrl: u })}
                            />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={productImageSrc(u)}
                              alt=""
                              className="h-20 w-20 object-contain sm:h-24 sm:w-24"
                            />
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </FormBlock>

              {!createMode ? (
                <div className="sm:col-span-2 rounded-lg border border-zinc-200 bg-zinc-50/80 px-3 py-2 text-[10px] text-zinc-600 dark:border-zinc-600 dark:bg-zinc-800/40 dark:text-zinc-400">
                  Statistiques boutique : vues {f.viewCount ?? 0} · ventes {f.soldCount ?? 0}
                </div>
              ) : null}

              <div className="sm:col-span-2 rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-600 dark:bg-zinc-800/40">
                <p className="text-[10px] font-semibold uppercase text-zinc-500">Médias (BDD — pas dans products.json)</p>
                <p className="text-[10px] text-zinc-500">imageUrl, imageGalleryUrls, imagesByColor</p>
                <p className="text-[10px] font-semibold uppercase text-zinc-500">Galerie photos</p>
                <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                  Importez chaque visuel, puis indiquez la <strong>couleur</strong> qu’il représente. La 1ʳᵉ image sert
                  de <strong>vignette</strong> (listes, panier). Indiquez les couleurs du produit ci-dessus pour pouvoir
                  les choisir ici.
                </p>
                <ul className="mt-3 space-y-3">
                  {galleryRows.map((row, rowIdx) => (
                    <li
                      key={row.id}
                      className="rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-600 dark:bg-zinc-900/60"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-zinc-500">
                          {rowIdx === 0 ? "Image 1 — vignette" : `Image ${rowIdx + 1}`}
                        </span>
                        <button
                          type="button"
                          title="Retirer l'image"
                          onClick={() =>
                            setGalleryRows((prev) => (prev.length <= 1 ? prev : prev.filter((g) => g.id !== row.id)))
                          }
                          className={adminIconButtonDelete}
                        >
                          <IconTrash />
                        </button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-[6rem_1fr]">
                        <div className="flex h-20 w-full items-center justify-center overflow-hidden rounded border border-zinc-200 bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-800">
                          {row.url.trim() ? (
                            <img
                              src={productImageSrc(row.url)}
                              alt=""
                              className="max-h-20 w-full object-contain"
                            />
                          ) : (
                            <span className="p-1 text-center text-[9px] text-zinc-400">Aperçu</span>
                          )}
                        </div>
                        <div className="min-w-0 space-y-2">
                          <label className="block text-[9px] font-semibold uppercase text-zinc-500">
                            URL
                            <input
                              className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-[10px] dark:border-zinc-600 dark:bg-zinc-950"
                              value={row.url}
                              onChange={(e) =>
                                setGalleryRows((prev) =>
                                  prev.map((g) => (g.id === row.id ? { ...g, url: e.target.value } : g)),
                                )
                              }
                            />
                          </label>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-start">
                            <label className="block min-w-0 text-[9px] font-semibold uppercase text-zinc-500">
                              Couleur affichée sur la fiche
                              <select
                                className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-600 dark:bg-zinc-950"
                                value={row.color}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setGalleryRows((prev) =>
                                    prev.map((g) => (g.id === row.id ? { ...g, color: v } : g)),
                                  );
                                }}
                              >
                                <option value="">(toutes / commun)</option>
                                {row.color && !colorOptions.includes(row.color) ? (
                                  <option value={row.color}>
                                    {row.color} (ajoutez cette couleur dans le champ &quot;colors&quot;)
                                  </option>
                                ) : null}
                                {colorOptions.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <AdminImageUpload
                              key={row.id}
                              folder="product-images"
                              value={row.url}
                              label="Importer le fichier"
                              onUploaded={(url) => {
                                setGalleryRows((prev) =>
                                  prev.map((g) => (g.id === row.id ? { ...g, url } : g)),
                                );
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setGalleryRows((prev) => [...prev, newGalleryRow()])}
                  className="mt-3 w-full rounded-lg border border-dashed border-zinc-300 py-1.5 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-100 dark:border-zinc-500 dark:hover:bg-zinc-800"
                >
                  + Ajouter une photo
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800/50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs dark:border-zinc-600"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={busy || !f}
            onClick={() => void save()}
            className={`${adminPrimaryButtonClassSm} disabled:opacity-50`}
          >
            {busy ? "…" : createMode ? "Créer" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminProductsPage() {
  const [rows, setRows] = useState<AdminProductRow[]>([]);
  const [query, setQuery] = useState("");
  const [mainFilter, setMainFilter] = useState("");
  const [subFilter, setSubFilter] = useState("");
  const [productsMenu, setProductsMenu] = useState<ProductsMenuResponse | null>(null);
  const [viewSku, setViewSku] = useState<string | null>(null);
  const [editSku, setEditSku] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteSku, setDeleteSku] = useState<string | null>(null);

  const load = useCallback(() => {
    void adminGet<unknown[]>("/admin/products/index")
      .then((list) =>
        setRows((Array.isArray(list) ? list : []).map((item) => normalizeRow(item))),
      )
      .catch(() => setRows([]));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadCatalog = useCallback(() => {
    void fetchProductsMenu()
      .then(setProductsMenu)
      .catch(() => setProductsMenu(null));
  }, []);

  useEffect(() => {
    loadCatalog();
    const onFocus = () => loadCatalog();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadCatalog]);

  const mainOptions = useMemo(() => {
    const fromMenu = productsMenu?.categories ?? [];
    if (fromMenu.length > 0) {
      return fromMenu.map((c) => ({ key: c.key, label: c.label }));
    }
    const set = new Set<string>();
    for (const r of rows) {
      const v = String(r.mainCategory ?? "").trim();
      if (v) set.add(v);
    }
    return [...set]
      .sort((a, b) => a.localeCompare(b, "fr"))
      .map((key) => ({ key, label: key }));
  }, [productsMenu, rows]);

  const subOptions = useMemo(() => {
    if (!mainFilter) return [];
    const cat = productsMenu?.categories.find((c) => c.key === mainFilter);
    if (cat) {
      return cat.subcategories.map((s) => ({ key: s.key, label: s.label }));
    }
    const set = new Set<string>();
    for (const r of rows) {
      if (String(r.mainCategory ?? "") !== mainFilter) continue;
      const v = String(r.subCategory ?? "").trim();
      if (v) set.add(v);
    }
    return [...set]
      .sort((a, b) => a.localeCompare(b, "fr"))
      .map((key) => ({ key, label: key }));
  }, [productsMenu, rows, mainFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (mainFilter && String(r.mainCategory ?? "") !== mainFilter) return false;
      if (subFilter && String(r.subCategory ?? "") !== subFilter) return false;
      if (!q) return true;
      return r.sku.toLowerCase().includes(q) || r.title.toLowerCase().includes(q);
    });
  }, [rows, query, mainFilter, subFilter]);

  const confirmDelete = async () => {
    if (!deleteSku) return;
    try {
      await adminDelete<{ ok: boolean }>(`/admin/products/${encodeURIComponent(deleteSku)}`);
      setRows((prev) => prev.filter((r) => r.sku !== deleteSku));
      setDeleteSku(null);
    } catch {
      window.alert("Suppression impossible.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <header className={`${adminPageHeader} min-w-0 flex-1`}>
          <h1 className={adminPageTitle}>Produits</h1>
          <p className={adminPageLead}>
            Parcourez le catalogue en base : consultez une fiche (détails lisibles), modifiez les informations
            affichées sur le site (prix, tailles, textes, images) ou supprimez un article. Les changements
            concernent la boutique en ligne après enregistrement.
          </p>
        </header>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className={`self-start ${adminPrimaryButtonClassSm}`}
          >
            Nouveau produit
          </button>
          <button
            type="button"
            onClick={() =>
              void adminPost<{ imported: number }>("/admin/stock/resync-json").then((r) => {
                window.alert(`Import JSON : ${r.imported} ligne(s)`);
                load();
              })
            }
            className="self-start rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-[11px] text-zinc-700 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200"
          >
            Resync JSON
          </button>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher…"
          className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm sm:col-span-2 dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
        />
        <select
          value={mainFilter}
          onChange={(e) => {
            setMainFilter(e.target.value);
            setSubFilter("");
          }}
          className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
        >
          <option value="">Toutes catégories</option>
          {mainOptions.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
        <select
          value={subFilter}
          onChange={(e) => setSubFilter(e.target.value)}
          disabled={!mainFilter}
          className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
        >
          <option value="">Toutes sous-catégories</option>
          {subOptions.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="max-h-[min(65vh,28rem)] min-h-0 overflow-y-auto overflow-x-auto overscroll-contain rounded-xl border border-zinc-200 bg-white [scrollbar-gutter:stable] dark:border-zinc-700 dark:bg-zinc-900/40">
        <table className="w-full min-w-[640px] border-collapse text-left text-[12px]">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-bold uppercase tracking-wide text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-400">
            <tr>
              <th className="px-2 py-2">Produit</th>
              <th className="px-2 py-2">SKU</th>
              <th className="px-2 py-2 text-right">Prix</th>
              <th className="px-2 py-2 text-right">Stock</th>
              <th className="px-2 py-2 text-center">Visible</th>
              <th className="w-28 px-1 py-2 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.sku} className="border-t border-zinc-100 hover:bg-zinc-50/80 dark:border-zinc-800 dark:hover:bg-zinc-800/40">
                <td className="max-w-[220px] truncate px-2 py-1.5 font-medium text-zinc-900 dark:text-white">
                  {r.title}
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 font-mono text-[10px] text-amber-800 dark:text-amber-400">
                  {r.sku}
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {(r.price ?? 0).toFixed(2)} TND
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">{r.stock ?? 0}</td>
                <td className="px-2 py-1.5 text-center">
                  <button
                    type="button"
                    onClick={() =>
                      void adminPatch<AdminProductFull>(`/admin/products/${encodeURIComponent(r.sku)}/details`, {
                        visible: !(r.visible !== false),
                      }).then((updated) => {
                        setRows((prev) =>
                          prev.map((x) =>
                            x.sku === r.sku ? { ...x, visible: updated.visible !== false } : x,
                          ),
                        );
                      })
                    }
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      r.visible !== false
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    {r.visible !== false ? "Oui" : "Non"}
                  </button>
                </td>
                <td className="px-1 py-1">
                  <div className="flex items-center justify-center gap-0.5">
                    <button
                      type="button"
                      title="Voir les détails"
                      onClick={() => setViewSku(r.sku)}
                      className="rounded-md p-1.5 text-zinc-600 hover:bg-amber-100 hover:text-amber-900 dark:text-zinc-400 dark:hover:bg-amber-900/30 dark:hover:text-amber-200"
                    >
                      <IconEye />
                    </button>
                    <button
                      type="button"
                      title="Modifier"
                      onClick={() => setEditSku(r.sku)}
                      className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-700"
                    >
                      <IconPencil />
                    </button>
                    <button
                      type="button"
                      title="Supprimer"
                      onClick={() => setDeleteSku(r.sku)}
                      className="rounded-md p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <IconTrash />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ViewModal sku={viewSku} onClose={() => setViewSku(null)} />
      <EditModal sku={editSku} onClose={() => setEditSku(null)} onSaved={() => void load()} />
      <EditModal
        sku={null}
        createMode={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={() => void load()}
      />

      {deleteSku ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Annuler"
            onClick={() => setDeleteSku(null)}
          />
          <div className="relative max-w-sm rounded-xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-600 dark:bg-zinc-900">
            <p className="text-sm font-semibold text-zinc-900 dark:text-white">Supprimer ce produit ?</p>
            <p className="mt-1 font-mono text-xs text-amber-800 dark:text-amber-400">{deleteSku}</p>
            <p className="mt-2 text-xs text-red-700 dark:text-red-300">Action irréversible en base MongoDB.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteSku(null)}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs dark:border-zinc-600"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white"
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
