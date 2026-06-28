"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminImageUpload } from "../../../components/admin-image-upload";
import { adminGet, adminPut } from "../../../lib/admin-api";
import type {
  AuthVitrineImages,
  HomeHeroLinkTarget,
  HomeHeroSlide,
  SiteLayoutNavCategory,
  SiteLayoutNavSub,
  SiteLayoutPayload,
} from "../../../lib/site-api";
import { AdminDeleteButton } from "../../../lib/admin-icons";
import { fetchProductsMenu, productImageSrc, type ProductsMenuResponse } from "../../../lib/products-api";
import {
  adminFieldLabel,
  adminPageHeader,
  adminPageLead,
  adminOutlineButtonClass,
  adminPageTitle,
  adminPrimaryButtonClass,
  adminSectionHint,
  adminSectionTitle,
} from "../../../lib/admin-ui";
import {
  heroHomeBlockId,
  homeBlockLabel,
  normalizeHomeBlockOrder,
  removeHomeBlock,
  syncHeroOrderInHomeBlocks,
} from "../../../lib/home-block-order";

const adminSectionDescClass = adminSectionHint;

function moveInArray<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const to = index + direction;
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

function ReorderButtons({
  onUp,
  onDown,
  canUp,
  canDown,
}: {
  onUp: () => void;
  onDown: () => void;
  canUp: boolean;
  canDown: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5" role="group" aria-label="Réordonner">
      <button
        type="button"
        title="Monter"
        disabled={!canUp}
        onClick={onUp}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 text-xs font-bold text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-30 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        ↑
      </button>
      <button
        type="button"
        title="Descendre"
        disabled={!canDown}
        onClick={onDown}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 text-xs font-bold text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-30 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        ↓
      </button>
    </div>
  );
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Un SKU par ligne (Entrée entre chaque) ; fins de ligne Windows prises en charge ; doublons ignorés. */
function parseFeaturedSkusFromText(raw: string): string[] {
  const parts = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const sku of parts) {
    if (seen.has(sku)) continue;
    seen.add(sku);
    out.push(sku);
  }
  return out;
}

function parseHeaderMessagesFromText(raw: string): string[] {
  const parts = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const msg of parts) {
    if (seen.has(msg)) continue;
    seen.add(msg);
    out.push(msg);
  }
  return out;
}

/** Données API / Mongo : `visible` peut manquer → traité comme « affiché ». */
function normalizeFromServer(raw: unknown): SiteLayoutPayload {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const imgs = Array.isArray(o.homeGalleryImages)
    ? o.homeGalleryImages.filter((x): x is string => typeof x === "string")
    : [];
  const amb = Array.isArray(o.homeAmbianceGalleryImages)
    ? o.homeAmbianceGalleryImages.filter((x): x is string => typeof x === "string")
    : [];
  const cats = Array.isArray(o.navCategories) ? o.navCategories : [];
  const feat = Array.isArray(o.homeFeaturedSkus)
    ? o.homeFeaturedSkus.filter((x): x is string => typeof x === "string")
    : [];
  const authRaw = o.authVitrineImages;
  const authObj =
    authRaw && typeof authRaw === "object" ? (authRaw as Record<string, unknown>) : {};
  const authVitrineImages: AuthVitrineImages = {
    login: typeof authObj.login === "string" ? authObj.login.trim() : undefined,
    register: typeof authObj.register === "string" ? authObj.register.trim() : undefined,
    forgotPassword:
      typeof authObj.forgotPassword === "string" ? authObj.forgotPassword.trim() : undefined,
    resetPassword:
      typeof authObj.resetPassword === "string" ? authObj.resetPassword.trim() : undefined,
  };
  const targets = new Set<HomeHeroLinkTarget>([
    "nouveautes",
    "bestsellers",
    "catalogue",
    "collection",
    "promo",
    "featured",
    "catalog_main",
    "catalog_sub",
    "flocage",
  ]);
  const rawSlides = Array.isArray(o.homeHeroSlides) ? o.homeHeroSlides : [];
  const homeHeroSlides: HomeHeroSlide[] = rawSlides
    .filter((x) => x && typeof x === "object")
    .map((x) => {
      const h = x as Record<string, unknown>;
      const lt = h.linkTarget;
      const linkTarget: HomeHeroLinkTarget =
        typeof lt === "string" && targets.has(lt as HomeHeroLinkTarget)
          ? (lt as HomeHeroLinkTarget)
          : "catalogue";
      const imageUrl = typeof h.imageUrl === "string" ? h.imageUrl : "";
      return {
        id: typeof h.id === "string" && h.id ? h.id : newId(),
        imageUrl,
        kicker: typeof h.kicker === "string" ? h.kicker : undefined,
        title: typeof h.title === "string" ? h.title : "",
        buttonLabel: typeof h.buttonLabel === "string" && h.buttonLabel.trim() ? h.buttonLabel : "Découvrir",
        linkTarget,
        collectionSlug:
          linkTarget === "collection" && typeof h.collectionSlug === "string"
            ? h.collectionSlug.trim().toLowerCase() || undefined
            : undefined,
        catalogMainKey:
          (linkTarget === "catalog_main" || linkTarget === "catalog_sub") &&
          typeof h.catalogMainKey === "string" &&
          h.catalogMainKey.trim()
            ? h.catalogMainKey.trim()
            : undefined,
        catalogSubKey:
          linkTarget === "catalog_sub" && typeof h.catalogSubKey === "string" && h.catalogSubKey.trim()
            ? h.catalogSubKey.trim()
            : undefined,
        visible: h.visible !== false,
      };
    });
  const heroIds = homeHeroSlides.map((s) => s.id);
  const rawOrder = Array.isArray(o.homeBlockOrder)
    ? o.homeBlockOrder.filter((x): x is string => typeof x === "string")
    : undefined;
  return {
    homeGalleryImages: imgs,
    homeAmbianceGalleryImages: amb,
    homeHeroSlides,
    homeBlockOrder: normalizeHomeBlockOrder(rawOrder, heroIds),
    headerMessage:
      typeof o.headerMessage === "string" && o.headerMessage.trim()
        ? o.headerMessage.trim()
        : "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
    headerMessages:
      Array.isArray(o.headerMessages) && o.headerMessages.length > 0
        ? o.headerMessages.filter((x): x is string => typeof x === "string").map((s) => s.trim()).filter(Boolean)
        : [
            typeof o.headerMessage === "string" && o.headerMessage.trim()
              ? o.headerMessage.trim()
              : "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
          ],
    homeFeaturedSkus: feat.map((s) => s.trim()).filter(Boolean),
    cartGoalEnabled: o.cartGoalEnabled !== false,
    cartGoalType: o.cartGoalType === "discount" ? "discount" : "free_shipping",
    cartGoalTargetTnd:
      typeof o.cartGoalTargetTnd === "number" && Number.isFinite(o.cartGoalTargetTnd)
        ? Math.max(0, o.cartGoalTargetTnd)
        : 120,
    cartGoalRewardValue:
      typeof o.cartGoalRewardValue === "number" && Number.isFinite(o.cartGoalRewardValue)
        ? Math.max(0, o.cartGoalRewardValue)
        : 0,
    cartGoalRewardLabel: typeof o.cartGoalRewardLabel === "string" ? o.cartGoalRewardLabel : "",
    promoCodes: Array.isArray(o.promoCodes)
      ? (o.promoCodes as unknown[])
          .map((row) => {
            if (!row || typeof row !== "object") return null;
            const r = row as Record<string, unknown>;
            const code = typeof r.code === "string" ? r.code.trim().toUpperCase() : "";
            if (!code) return null;
            return {
              code,
              discountTnd:
                typeof r.discountTnd === "number" && Number.isFinite(r.discountTnd)
                  ? Math.max(0, r.discountTnd)
                  : undefined,
              discountPercent:
                typeof r.discountPercent === "number" && Number.isFinite(r.discountPercent)
                  ? Math.min(100, Math.max(0, r.discountPercent))
                  : undefined,
              active: r.active !== false,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x != null)
      : [],
    navCategories: cats.map((c) => {
      const r = c && typeof c === "object" ? (c as Record<string, unknown>) : {};
      const subs = Array.isArray(r.subcategories) ? r.subcategories : [];
      return {
        id: typeof r.id === "string" && r.id ? r.id : newId(),
        label: typeof r.label === "string" ? r.label : "",
        visible: r.visible !== false,
        mainKey: typeof r.mainKey === "string" ? r.mainKey || undefined : undefined,
        customHref: typeof r.customHref === "string" ? r.customHref || undefined : undefined,
        collectionSlug:
          typeof r.collectionSlug === "string" ? r.collectionSlug.trim().toLowerCase() || undefined : undefined,
        subcategories: subs.map((s) => {
          const t = s && typeof s === "object" ? (s as Record<string, unknown>) : {};
          return {
            id: typeof t.id === "string" && t.id ? t.id : newId(),
            label: typeof t.label === "string" ? t.label : "",
            visible: t.visible !== false,
            subKey: typeof t.subKey === "string" ? t.subKey || undefined : undefined,
            customHref: typeof t.customHref === "string" ? t.customHref || undefined : undefined,
            collectionSlug:
              typeof t.collectionSlug === "string" ? t.collectionSlug.trim().toLowerCase() || undefined : undefined,
          };
        }),
      };
    }),
    authVitrineImages,
  };
}

function toPutBody(p: SiteLayoutPayload): SiteLayoutPayload {
  return {
    homeGalleryImages: p.homeGalleryImages.map((s) => s.trim()).filter(Boolean),
    homeAmbianceGalleryImages: (p.homeAmbianceGalleryImages ?? []).map((s) => s.trim()).filter(Boolean),
    headerMessage:
      p.headerMessages?.[0]?.trim() ||
      p.headerMessage?.trim() ||
      "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
    headerMessages:
      (p.headerMessages ?? [])
        .map((s) => s.trim())
        .filter(Boolean).length > 0
        ? (p.headerMessages ?? []).map((s) => s.trim()).filter(Boolean)
        : [
            p.headerMessage?.trim() ||
              "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
          ],
    homeFeaturedSkus: p.homeFeaturedSkus.map((s) => s.trim()).filter(Boolean),
    cartGoalEnabled: p.cartGoalEnabled !== false,
    cartGoalType: p.cartGoalType === "discount" ? "discount" : "free_shipping",
    cartGoalTargetTnd:
      typeof p.cartGoalTargetTnd === "number" && Number.isFinite(p.cartGoalTargetTnd)
        ? Math.max(0, p.cartGoalTargetTnd)
        : 120,
    cartGoalRewardValue:
      typeof p.cartGoalRewardValue === "number" && Number.isFinite(p.cartGoalRewardValue)
        ? Math.max(0, p.cartGoalRewardValue)
        : 0,
    cartGoalRewardLabel: p.cartGoalRewardLabel?.trim() || "",
    promoCodes: (p.promoCodes ?? [])
      .map((r) => ({
        code: (r.code ?? "").trim().toUpperCase(),
        discountTnd:
          r.discountTnd != null && Number.isFinite(r.discountTnd) ? Math.max(0, r.discountTnd) : undefined,
        discountPercent:
          r.discountPercent != null && Number.isFinite(r.discountPercent)
            ? Math.min(100, Math.max(0, r.discountPercent))
            : undefined,
        active: r.active !== false,
      }))
      .filter((r) => r.code.length > 0),
    homeHeroSlides: (p.homeHeroSlides ?? []).map((h) => ({
      id: h.id.trim() || newId(),
      imageUrl: h.imageUrl.trim(),
      kicker: h.kicker?.trim() || undefined,
      title: h.title.trim(),
      buttonLabel: (h.buttonLabel ?? "Découvrir").trim() || "Découvrir",
      linkTarget: h.linkTarget,
      collectionSlug:
        h.linkTarget === "collection" ? h.collectionSlug?.trim().toLowerCase() || undefined : undefined,
      catalogMainKey:
        (h.linkTarget === "catalog_main" || h.linkTarget === "catalog_sub") && h.catalogMainKey?.trim()
          ? h.catalogMainKey.trim()
          : undefined,
      catalogSubKey:
        h.linkTarget === "catalog_sub" && h.catalogSubKey?.trim() ? h.catalogSubKey.trim() : undefined,
      visible: h.visible !== false,
    })),
    homeBlockOrder: normalizeHomeBlockOrder(
      p.homeBlockOrder,
      (p.homeHeroSlides ?? []).map((h) => h.id.trim() || newId()),
    ),
    navCategories: p.navCategories.map((c) => ({
      id: c.id.trim() || newId(),
      label: c.label.trim(),
      visible: c.visible !== false,
      mainKey: c.mainKey?.trim() || undefined,
      customHref: c.customHref?.trim() || undefined,
      collectionSlug: c.collectionSlug?.trim().toLowerCase() || undefined,
      subcategories: c.subcategories.map((s) => ({
        id: s.id.trim() || newId(),
        label: s.label.trim(),
        visible: s.visible !== false,
        subKey: s.subKey?.trim() || undefined,
        customHref: s.customHref?.trim() || undefined,
        collectionSlug: s.collectionSlug?.trim().toLowerCase() || undefined,
      })),
    })),
    authVitrineImages: {
      login: p.authVitrineImages?.login?.trim() ?? "",
      register: p.authVitrineImages?.register?.trim() ?? "",
      forgotPassword: p.authVitrineImages?.forgotPassword?.trim() ?? "",
      resetPassword: p.authVitrineImages?.resetPassword?.trim() ?? "",
    },
  };
}

function emptySub(): SiteLayoutNavSub {
  return { id: newId(), label: "", visible: true };
}

function emptyCat(): SiteLayoutNavCategory {
  return {
    id: newId(),
    label: "Nouvelle catégorie",
    visible: true,
    subcategories: [emptySub()],
  };
}

function emptyHeroSlide(): HomeHeroSlide {
  return {
    id: newId(),
    imageUrl: "",
    kicker: "",
    title: "",
    buttonLabel: "Découvrir",
    linkTarget: "catalogue",
    visible: true,
  };
}

function withHeroSlidesOrder(p: SiteLayoutPayload, slides: HomeHeroSlide[]): SiteLayoutPayload {
  const heroIds = slides.map((s) => s.id);
  return {
    ...p,
    homeHeroSlides: slides,
    homeBlockOrder: syncHeroOrderInHomeBlocks(p.homeBlockOrder ?? [], heroIds),
  };
}

function withNewHeroSlide(p: SiteLayoutPayload, slide: HomeHeroSlide): SiteLayoutPayload {
  const slides = [...p.homeHeroSlides, slide];
  const heroIds = slides.map((s) => s.id);
  return {
    ...p,
    homeHeroSlides: slides,
    homeBlockOrder: normalizeHomeBlockOrder(
      [...(p.homeBlockOrder ?? []), heroHomeBlockId(slide.id)],
      heroIds,
    ),
  };
}

function withRemovedHeroSlide(p: SiteLayoutPayload, slideId: string): SiteLayoutPayload {
  const slides = p.homeHeroSlides.filter((s) => s.id !== slideId);
  const heroIds = slides.map((s) => s.id);
  return {
    ...p,
    homeHeroSlides: slides,
    homeBlockOrder: removeHomeBlock(p.homeBlockOrder ?? [], heroHomeBlockId(slideId), heroIds),
  };
}

function galleryThumbSrc(url: string): string {
  const u = url.trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  return productImageSrc(u.replace(/^\//, ""));
}

type CatalogCategoryRow = {
  key: string;
  label: string;
  visible: boolean;
  subcategories: Array<{ key: string; label: string; visible: boolean }>;
};

export default function AdminAccueilNavigationPage() {
  const [payload, setPayload] = useState<SiteLayoutPayload | null>(null);
  /** Texte brut du textarea (lignes libres) — évite d’effacer la ligne en cours à chaque frappe. */
  const [featuredSkusDraft, setFeaturedSkusDraft] = useState("");
  const [featuredSearch, setFeaturedSearch] = useState("");
  const [bestsellersSearch, setBestsellersSearch] = useState("");
  const [productsIndex, setProductsIndex] = useState<{ sku: string; title: string }[]>([]);
  const [bestsellersDraft, setBestsellersDraft] = useState("");
  const [headerMessagesDraft, setHeaderMessagesDraft] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [collectionsList, setCollectionsList] = useState<{ slug: string; name: string }[]>([]);
  const [productsMenu, setProductsMenu] = useState<ProductsMenuResponse | null>(null);
  const [catalogTable, setCatalogTable] = useState<CatalogCategoryRow[]>([]);

  const loadCatalogOptions = useCallback(() => {
    void adminGet<{ slug: string; name: string }[]>("/admin/collections")
      .then((rows) => {
        if (!Array.isArray(rows)) {
          setCollectionsList([]);
          return;
        }
        setCollectionsList(
          rows
            .filter((r) => r && typeof r.slug === "string")
            .map((r) => ({ slug: r.slug.trim().toLowerCase(), name: String(r.name ?? r.slug) })),
        );
      })
      .catch(() => setCollectionsList([]));
    void fetchProductsMenu()
      .then(setProductsMenu)
      .catch(() => setProductsMenu(null));
    void adminGet<CatalogCategoryRow[]>("/admin/catalog-categories")
      .then((rows) => setCatalogTable(Array.isArray(rows) ? rows : []))
      .catch(() => setCatalogTable([]));
  }, []);

  const persist = useCallback(async (p: SiteLayoutPayload, successMsg: string) => {
    setErr(null);
    setMsg(null);
    try {
      const saved = await adminPut<SiteLayoutPayload>("/admin/site/layout", toPutBody(p));
      const normalized = normalizeFromServer(saved);
      setPayload(normalized);
      setFeaturedSkusDraft(normalized.homeFeaturedSkus.join("\n"));
      setHeaderMessagesDraft(normalized.headerMessages.join("\n"));
      const skus = parseFeaturedSkusFromText(bestsellersDraft);
      await adminPut<{ skus: string[] }>("/admin/site/bestsellers", { skus });
      loadCatalogOptions();
      setMsg(successMsg);
    } catch (e) {
      setErr(
        e instanceof Error ? e.message : "Erreur lors de l’enregistrement. Vérifiez la console réseau.",
      );
    }
  }, [bestsellersDraft, loadCatalogOptions]);

  const load = useCallback(() => {
    setErr(null);
    void adminGet<SiteLayoutPayload>("/admin/site/layout")
      .then((raw) => {
        const normalized = normalizeFromServer(raw);
        setPayload(normalized);
        setFeaturedSkusDraft(normalized.homeFeaturedSkus.join("\n"));
        setHeaderMessagesDraft(normalized.headerMessages.join("\n"));
      })
      .catch((e) => {
        setErr(
          e instanceof Error
            ? e.message
            : "Chargement impossible (session admin ou lien API).",
        );
        setPayload(null);
      });
    void adminGet<{ sku: string; title: string }[]>("/admin/products/search")
      .then(setProductsIndex)
      .catch(() => setProductsIndex([]));
    loadCatalogOptions();
    void adminGet<{ skus: string[] }>("/admin/site/bestsellers")
      .then((r) => setBestsellersDraft((r.skus ?? []).join("\n")))
      .catch(() => setBestsellersDraft(""));
  }, [loadCatalogOptions]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  useEffect(() => {
    const onFocus = () => loadCatalogOptions();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadCatalogOptions]);

  function save() {
    if (!payload) return;
    void persist(
      {
        ...payload,
        homeHeroSlides: payload.homeHeroSlides ?? [],
        headerMessages: parseHeaderMessagesFromText(headerMessagesDraft),
        homeFeaturedSkus: parseFeaturedSkusFromText(featuredSkusDraft),
      },
      "Enregistré.",
    );
  }

  if (!payload) {
    return (
      <div className="text-sm text-zinc-400">{err ?? "Chargement…"}</div>
    );
  }

  const featuredCurrent = parseFeaturedSkusFromText(featuredSkusDraft);
  const featuredSuggestions = productsIndex
    .filter((p) => {
      const q = featuredSearch.trim().toLowerCase();
      if (!q) return false;
      return p.sku.toLowerCase().includes(q) || p.title.toLowerCase().includes(q);
    })
    .filter((p) => !featuredCurrent.includes(p.sku))
    .slice(0, 8);

  const bestsellersCurrent = parseFeaturedSkusFromText(bestsellersDraft);
  const bestsellersSuggestions = productsIndex
    .filter((p) => {
      const q = bestsellersSearch.trim().toLowerCase();
      if (!q) return false;
      return p.sku.toLowerCase().includes(q) || p.title.toLowerCase().includes(q);
    })
    .filter((p) => !bestsellersCurrent.includes(p.sku))
    .slice(0, 8);

  return (
    <div className="space-y-10 text-sm text-zinc-700">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <header className={adminPageHeader}>
          <h1 className={adminPageTitle}>Accueil &amp; menu</h1>
          <p className={adminPageLead}>
            Ordre accueil (carrousel, bannières, événement match), galerie, vitrines connexion, menu
            header.
          </p>
        </header>
        <button
          type="button"
          onClick={() => void save()}
          className={adminPrimaryButtonClass}
        >
          Enregistrer tout
        </button>
      </div>

      {msg ? <p className="text-emerald-400">{msg}</p> : null}
      {err ? <p className="text-red-400">{err}</p> : null}

      <section id="vitrines-connexion" className="space-y-4 rounded-2xl border border-[#d4af37]/25 bg-[#fffdf5] p-4 md:p-5">
        <div>
          <h2 className={adminSectionTitle}>Vitrines — pages connexion</h2>
          <p className="mt-1 text-xs text-zinc-600">
            Image latérale pour connexion, inscription et réinitialisation du mot de passe. Format portrait
            recommandé. Enregistrez avec « Enregistrer tout ».
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              ["login", "Connexion"],
              ["register", "Inscription"],
              ["forgotPassword", "Mot de passe oublié"],
              ["resetPassword", "Nouveau mot de passe"],
            ] as const
          ).map(([key, label]) => {
            const imageUrl = payload.authVitrineImages?.[key] ?? "";
            const thumb = galleryThumbSrc(imageUrl);
            return (
              <div
                key={key}
                className="flex flex-col rounded-xl border border-zinc-200 bg-white p-3 shadow-sm"
              >
                <div className="mb-2">
                  <p className="text-xs font-semibold text-zinc-800">{label}</p>
                </div>
                <div className="mb-3 flex min-h-[140px] items-center justify-center overflow-hidden rounded-lg border border-dashed border-zinc-200 bg-zinc-50">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" className="h-36 w-full object-cover object-center" />
                  ) : (
                    <span className="px-2 text-center text-[10px] text-zinc-400">
                      Aucune image — défaut du site
                    </span>
                  )}
                </div>
                <AdminImageUpload
                  folder="home"
                  label="Importer"
                  hint="JPEG, PNG ou WebP."
                  value={imageUrl}
                  onUploaded={(url) =>
                    setPayload((p) =>
                      p
                        ? {
                            ...p,
                            authVitrineImages: {
                              ...(p.authVitrineImages ?? {}),
                              [key]: url,
                            },
                          }
                        : p,
                    )
                  }
                />
                {imageUrl ? (
                  <AdminDeleteButton
                    title="Retirer l'image"
                    onClick={() =>
                      setPayload((p) =>
                        p
                          ? {
                              ...p,
                              authVitrineImages: {
                                ...(p.authVitrineImages ?? {}),
                                [key]: undefined,
                              },
                            }
                          : p,
                      )
                    }
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#d4af37]/25 bg-[#fffdf5] p-4 md:p-5">
        <div>
          <h2 className={adminSectionTitle}>Ordre d&apos;affichage — accueil</h2>
          <p className="mt-1 text-xs text-zinc-600">
            Définissez l&apos;ordre du carrousel, de la bannière événement match et des bannières
            section sur la page d&apos;accueil client. Utilisez ↑ / ↓ puis « Enregistrer tout ».
          </p>
        </div>
        <ol className="space-y-2">
          {(payload.homeBlockOrder ?? []).map((blockId, bi) => {
            const heroTitleById = new Map(
              payload.homeHeroSlides.map((s) => [s.id, s.title || s.linkTarget]),
            );
            return (
              <li
                key={blockId}
                className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2 shadow-sm"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-600">
                  {bi + 1}
                </span>
                <span className="min-w-0 flex-1 text-sm font-medium text-zinc-800">
                  {homeBlockLabel(blockId, heroTitleById)}
                </span>
                <ReorderButtons
                  canUp={bi > 0}
                  canDown={bi < (payload.homeBlockOrder ?? []).length - 1}
                  onUp={() =>
                    setPayload((p) =>
                      p
                        ? {
                            ...p,
                            homeBlockOrder: moveInArray(p.homeBlockOrder ?? [], bi, -1),
                          }
                        : p,
                    )
                  }
                  onDown={() =>
                    setPayload((p) =>
                      p
                        ? {
                            ...p,
                            homeBlockOrder: moveInArray(p.homeBlockOrder ?? [], bi, 1),
                          }
                        : p,
                    )
                  }
                />
              </li>
            );
          })}
        </ol>
        <p className="text-[11px] text-zinc-500">
          La bannière événement match n&apos;apparaît sur le site que lorsqu&apos;un événement actif est
          en cours. Son emplacement se règle aussi à la création d&apos;un événement.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className={adminSectionTitle}>Carrousel accueil</h2>
        <p className="text-xs text-zinc-600">
          Photos du bandeau horizontal sur l&apos;accueil client. L&apos;ordre des photos ci-dessous
          définit l&apos;ordre de défilement. La position du carrousel parmi les autres blocs se règle
          dans « Ordre d&apos;affichage — accueil ». Enregistrez avec « Enregistrer tout ».
        </p>
        <AdminImageUpload
          folder="home"
          label=""
          value=""
          onUploaded={(url) =>
            setPayload((p) =>
              p
                ? {
                    ...p,
                    homeAmbianceGalleryImages: [...(p.homeAmbianceGalleryImages ?? []), url],
                  }
                : p,
            )
          }
        />
        <ul className="flex flex-wrap gap-3">
          {(payload.homeAmbianceGalleryImages ?? []).map((url, i) => (
            <li
              key={`${url}-${i}`}
              className="relative rounded-lg border border-zinc-200 bg-white p-2 shadow-sm"
            >
              {galleryThumbSrc(url) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={galleryThumbSrc(url)}
                  alt=""
                  className="h-24 w-36 rounded object-cover"
                />
              ) : null}
              <div className="mt-2 flex flex-wrap gap-1">
                <button
                  type="button"
                  className="rounded border border-zinc-300 px-2 py-0.5 text-[10px] disabled:opacity-40"
                  disabled={i === 0}
                  onClick={() =>
                    setPayload((p) => {
                      if (!p || i === 0) return p;
                      const arr = [...(p.homeAmbianceGalleryImages ?? [])];
                      [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
                      return { ...p, homeAmbianceGalleryImages: arr };
                    })
                  }
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="rounded border border-zinc-300 px-2 py-0.5 text-[10px] disabled:opacity-40"
                  disabled={i >= (payload.homeAmbianceGalleryImages ?? []).length - 1}
                  onClick={() =>
                    setPayload((p) => {
                      if (!p || i >= (p.homeAmbianceGalleryImages ?? []).length - 1) return p;
                      const arr = [...(p.homeAmbianceGalleryImages ?? [])];
                      [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
                      return { ...p, homeAmbianceGalleryImages: arr };
                    })
                  }
                >
                  ↓
                </button>
                <AdminDeleteButton
                  title="Retirer"
                  onClick={() =>
                    setPayload((p) =>
                      p
                        ? {
                            ...p,
                            homeAmbianceGalleryImages: (p.homeAmbianceGalleryImages ?? []).filter(
                              (_, j) => j !== i,
                            ),
                          }
                        : p,
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className={adminSectionTitle}>Bannières par section</h2>
        <p className="text-xs text-zinc-600">
          Les bannières restent actives sur l’accueil. Vous pouvez les ordonner (ci-dessous ou dans
          « Ordre d&apos;affichage — accueil »), les masquer et changer leur destination.
        </p>
        <button
          type="button"
          className={adminOutlineButtonClass}
          onClick={() =>
            setPayload((p) => (p ? withNewHeroSlide(p, emptyHeroSlide()) : p))
          }
        >
          + Bannière
        </button>
        <ul className="space-y-4">
          {payload.homeHeroSlides.map((slide, hi) => (
            <li
              key={slide.id}
              className={`rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-600 dark:bg-zinc-900/40 ${
                slide.visible === false ? "opacity-60" : ""
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-600">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-zinc-400"
                    checked={slide.visible !== false}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setPayload((p) => {
                        if (!p) return p;
                        const next = [...p.homeHeroSlides];
                        next[hi] = { ...next[hi], visible: checked };
                        return { ...p, homeHeroSlides: next };
                      });
                    }}
                  />
                  Afficher sur l’accueil
                </label>
                <span className="text-zinc-400 dark:text-zinc-500">|</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="rounded border border-zinc-300 px-2 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-500 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    disabled={hi === 0}
                    onClick={() =>
                      setPayload((p) => {
                        if (!p || hi === 0) return p;
                        const arr = [...p.homeHeroSlides];
                        [arr[hi - 1], arr[hi]] = [arr[hi], arr[hi - 1]];
                        return withHeroSlidesOrder(p, arr);
                      })
                    }
                  >
                    Monter
                  </button>
                  <button
                    type="button"
                    className="rounded border border-zinc-300 px-2 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-500 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    disabled={hi >= payload.homeHeroSlides.length - 1}
                    onClick={() =>
                      setPayload((p) => {
                        if (!p || hi >= p.homeHeroSlides.length - 1) return p;
                        const arr = [...p.homeHeroSlides];
                        [arr[hi], arr[hi + 1]] = [arr[hi + 1], arr[hi]];
                        return withHeroSlidesOrder(p, arr);
                      })
                    }
                  >
                    Descendre
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-4">
                {galleryThumbSrc(slide.imageUrl) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={galleryThumbSrc(slide.imageUrl)}
                    alt=""
                    className="h-24 w-40 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex h-24 w-40 items-center justify-center rounded-lg bg-zinc-100 text-[10px] text-zinc-500">
                    Image
                  </span>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <AdminImageUpload
                    folder="home"
                    value=""
                    label="Importer l’image"
                    hint="Visuel large (paysage recommandé)."
                    onUploaded={(url) => {
                      setPayload((p) => {
                        if (!p) return p;
                        const next = [...p.homeHeroSlides];
                        next[hi] = { ...next[hi], imageUrl: url };
                        return { ...p, homeHeroSlides: next };
                      });
                    }}
                  />
                  <input
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-800"
                    value={slide.title}
                    placeholder="Titre"
                    onChange={(e) => {
                      const v = e.target.value;
                      setPayload((p) => {
                        if (!p) return p;
                        const next = [...p.homeHeroSlides];
                        next[hi] = { ...next[hi], title: v };
                        return { ...p, homeHeroSlides: next };
                      });
                    }}
                  />
                  <input
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-800"
                    value={slide.buttonLabel}
                    placeholder="Texte bouton"
                    onChange={(e) => {
                      const v = e.target.value;
                      setPayload((p) => {
                        if (!p) return p;
                        const next = [...p.homeHeroSlides];
                        next[hi] = { ...next[hi], buttonLabel: v };
                        return { ...p, homeHeroSlides: next };
                      });
                    }}
                  />
                  <select
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-800"
                    value={slide.linkTarget}
                    onChange={(e) => {
                      const v = e.target.value as HomeHeroLinkTarget;
                      setPayload((p) => {
                        if (!p) return p;
                        const next = [...p.homeHeroSlides];
                        const cur = next[hi];
                        next[hi] = {
                          ...cur,
                          linkTarget: v,
                          collectionSlug: v === "collection" ? cur.collectionSlug : undefined,
                          catalogMainKey:
                            v === "catalog_main" || v === "catalog_sub" ? cur.catalogMainKey : undefined,
                          catalogSubKey: v === "catalog_sub" ? cur.catalogSubKey : undefined,
                        };
                        if (v === "catalog_main") next[hi].catalogSubKey = undefined;
                        return { ...p, homeHeroSlides: next };
                      });
                    }}
                  >
                    <option value="catalogue">Catalogue complet</option>
                    <option value="nouveautes">Nouveautés</option>
                    <option value="bestsellers">Meilleures ventes</option>
                    <option value="promo">En promotion</option>
                    <option value="featured">Sélection officielle</option>
                    <option value="catalog_main">Catégorie (rayon)</option>
                    <option value="catalog_sub">Sous-catégorie (rayon)</option>
                    <option value="flocage">Flocage</option>
                    <option value="collection">Collection</option>
                  </select>
                  {slide.linkTarget === "collection" ? (
                    <select
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-800"
                      value={slide.collectionSlug ?? ""}
                      onChange={(e) => {
                        const v = e.target.value.trim().toLowerCase();
                        setPayload((p) => {
                          if (!p) return p;
                          const next = [...p.homeHeroSlides];
                          next[hi] = { ...next[hi], collectionSlug: v || undefined };
                          return { ...p, homeHeroSlides: next };
                        });
                      }}
                    >
                      <option value="">— Choisir une collection —</option>
                      {collectionsList.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.name} ({c.slug})
                        </option>
                      ))}
                    </select>
                  ) : null}
                  {(slide.linkTarget === "catalog_main" || slide.linkTarget === "catalog_sub") ? (
                    <select
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-800"
                      value={slide.catalogMainKey ?? ""}
                      onChange={(e) => {
                        const v = e.target.value.trim();
                        setPayload((p) => {
                          if (!p) return p;
                          const next = [...p.homeHeroSlides];
                          const cur = next[hi];
                          next[hi] = {
                            ...cur,
                            catalogMainKey: v || undefined,
                            catalogSubKey:
                              cur.linkTarget === "catalog_sub" && v !== cur.catalogMainKey
                                ? undefined
                                : cur.catalogSubKey,
                          };
                          return { ...p, homeHeroSlides: next };
                        });
                      }}
                    >
                      <option value="">— Choisir une catégorie —</option>
                      {(productsMenu?.categories ?? []).map((cat) => (
                        <option key={cat.key} value={cat.key}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  {slide.linkTarget === "catalog_sub" ? (
                    <select
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-800"
                      value={slide.catalogSubKey ?? ""}
                      onChange={(e) => {
                        const v = e.target.value.trim();
                        setPayload((p) => {
                          if (!p) return p;
                          const next = [...p.homeHeroSlides];
                          next[hi] = { ...next[hi], catalogSubKey: v || undefined };
                          return { ...p, homeHeroSlides: next };
                        });
                      }}
                      disabled={!slide.catalogMainKey}
                    >
                      <option value="">— Choisir une sous-catégorie —</option>
                      {(productsMenu?.categories.find((c) => c.key === (slide.catalogMainKey ?? ""))?.subcategories ?? []).map((sub) => (
                        <option key={sub.key} value={sub.key}>
                          {sub.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
                <AdminDeleteButton
                  title="Retirer la diapositive"
                  onClick={() =>
                    setPayload((p) =>
                      p ? withRemovedHeroSlide(p, p.homeHeroSlides[hi]?.id ?? "") : p,
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className={adminSectionTitle}>Message du header</h2>
        <label className="block">
          <span className="text-xs font-semibold uppercase text-zinc-600">Messages (un par ligne)</span>
          <textarea
            className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800"
            rows={4}
            value={headerMessagesDraft}
            placeholder={"Message 1 (affiche)\nMessage 2\nMessage 3"}
            onChange={(e) => setHeaderMessagesDraft(e.target.value)}
          />
        </label>
      </section>

      <section className="space-y-4">
        <h2 className={adminSectionTitle}>Accueil — sélection officielle</h2>
        <p className={adminSectionDescClass}>
          Indiquez les <strong className="font-semibold text-[#8b5e00]">noms ou SKU exacts</strong>,{" "}
          <strong className="font-semibold text-[#8b5e00]">un par ligne</strong>. L&apos;ordre est respecté sur le
          site ; les doublons sont ignorés.
        </p>
        <div className="space-y-2">
          <label className={`block ${adminFieldLabel}`}>Rechercher un produit</label>
          <input
            value={featuredSearch}
            onChange={(e) => setFeaturedSearch(e.target.value)}
            placeholder="Nom ou SKU"
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800"
          />
          {featuredSuggestions.length > 0 ? (
            <ul className="space-y-1">
              {featuredSuggestions.map((p) => (
                <li key={p.sku}>
                  <button
                    type="button"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-50"
                    onClick={() => {
                      setFeaturedSkusDraft([...featuredCurrent, p.sku].join("\n"));
                      setFeaturedSearch("");
                    }}
                  >
                    <span className="font-medium">{p.title}</span>{" "}
                    <span className="font-mono text-zinc-500">({p.sku})</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <label className={`block ${adminFieldLabel}`}>Sélection officielle (max. 14 affichés)</label>
          <textarea
            rows={6}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-800"
            value={featuredSkusDraft}
            placeholder={"SKU-EXEMPLE-1\nSKU-EXEMPLE-2\nSKU-…"}
            onChange={(e) => setFeaturedSkusDraft(e.target.value)}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className={adminSectionTitle}>Accueil — plus vendus</h2>
        <p className={adminSectionDescClass}>
          Indiquez les <strong className="font-semibold text-[#8b5e00]">noms ou SKU exacts</strong>, un par ligne.
          Cette liste alimente la section « Plus vendus » sur l&apos;accueil client.
        </p>
        <div className="space-y-2">
          <label className={`block ${adminFieldLabel}`}>Rechercher un produit</label>
          <input
            value={bestsellersSearch}
            onChange={(e) => setBestsellersSearch(e.target.value)}
            placeholder="Nom ou SKU"
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800"
          />
          {bestsellersSuggestions.length > 0 ? (
            <ul className="space-y-1">
              {bestsellersSuggestions.map((p) => (
                <li key={p.sku}>
                  <button
                    type="button"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-50"
                    onClick={() => {
                      setBestsellersDraft([...bestsellersCurrent, p.sku].join("\n"));
                      setBestsellersSearch("");
                    }}
                  >
                    <span className="font-medium">{p.title}</span>{" "}
                    <span className="font-mono text-zinc-500">({p.sku})</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <label className={`block ${adminFieldLabel}`}>Plus vendus</label>
          <textarea
            rows={5}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-800"
            value={bestsellersDraft}
            placeholder={"SKU-001\nSKU-002"}
            onChange={(e) => setBestsellersDraft(e.target.value)}
          />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={adminSectionTitle}>Menu du header</h2>
        <p className={adminSectionDescClass}>
          Décocher « Visible » masque la ligne ou le sous-rayon. Utilisez ↑ / ↓ pour l&apos;ordre du menu client
          (header). Les catégories enregistrées alimentent le catalogue, les codes promo et les bannières.
        </p>
        <button
          type="button"
          className={adminOutlineButtonClass}
          onClick={() =>
            setPayload((p) => (p ? { ...p, navCategories: [...p.navCategories, emptyCat()] } : p))
          }
        >
          + Catégorie
        </button>

        <div className="space-y-6">
          {payload.navCategories.map((cat, ci) => (
            <fieldset key={cat.id} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <div className="grid grid-cols-1 gap-2 border-b border-zinc-200 pb-3 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:items-center">
                <ReorderButtons
                  canUp={ci > 0}
                  canDown={ci < payload.navCategories.length - 1}
                  onUp={() =>
                    setPayload((p) =>
                      p ? { ...p, navCategories: moveInArray(p.navCategories, ci, -1) } : p,
                    )
                  }
                  onDown={() =>
                    setPayload((p) =>
                      p ? { ...p, navCategories: moveInArray(p.navCategories, ci, 1) } : p,
                    )
                  }
                />
                <label className="flex cursor-pointer items-center gap-2 text-xs whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={cat.visible !== false}
                    onChange={(e) => {
                      const v = e.target.checked;
                      setPayload((p) => {
                        if (!p) return p;
                        const nc = [...p.navCategories];
                        nc[ci] = { ...nc[ci], visible: v };
                        return { ...p, navCategories: nc };
                      });
                    }}
                  />
                  Visible
                </label>
                <input
                  placeholder="Libellé menu"
                  className="min-w-0 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-800"
                  value={cat.label}
                  onChange={(e) => {
                    const v = e.target.value;
                    setPayload((p) => {
                      if (!p) return p;
                      const nc = [...p.navCategories];
                      nc[ci] = { ...nc[ci], label: v };
                      return { ...p, navCategories: nc };
                    });
                  }}
                />
                <AdminDeleteButton
                  title="Supprimer catégorie"
                  onClick={() =>
                    setPayload((p) =>
                      p
                        ? {
                            ...p,
                            navCategories: p.navCategories.filter((_, j) => j !== ci),
                          }
                        : p,
                    )
                  }
                />
              </div>
              <div className="mt-3 space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-400">Sous-rayons</span>
                  <button
                    type="button"
                    className="text-xs text-[#b8943f] underline"
                    onClick={() =>
                      setPayload((p) => {
                        if (!p) return p;
                        const nc = [...p.navCategories];
                        const subs = [...nc[ci].subcategories, emptySub()];
                        nc[ci] = { ...nc[ci], subcategories: subs };
                        return { ...p, navCategories: nc };
                      })
                    }
                  >
                    + Sous-catégorie
                  </button>
                </div>
                {cat.subcategories.map((sub, si) => (
                  <div
                    key={sub.id}
                    className="grid grid-cols-1 gap-2 border-t border-zinc-200 pt-2 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:items-center"
                  >
                    <ReorderButtons
                      canUp={si > 0}
                      canDown={si < cat.subcategories.length - 1}
                      onUp={() =>
                        setPayload((p) => {
                          if (!p) return p;
                          const nc = [...p.navCategories];
                          const subs = moveInArray(nc[ci].subcategories, si, -1);
                          nc[ci] = { ...nc[ci], subcategories: subs };
                          return { ...p, navCategories: nc };
                        })
                      }
                      onDown={() =>
                        setPayload((p) => {
                          if (!p) return p;
                          const nc = [...p.navCategories];
                          const subs = moveInArray(nc[ci].subcategories, si, 1);
                          nc[ci] = { ...nc[ci], subcategories: subs };
                          return { ...p, navCategories: nc };
                        })
                      }
                    />
                    <label className="flex cursor-pointer items-center gap-1 text-[11px] whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={sub.visible !== false}
                        onChange={(e) => {
                          const v = e.target.checked;
                          setPayload((p) => {
                            if (!p) return p;
                            const nc = [...p.navCategories];
                            const subs = [...nc[ci].subcategories];
                            subs[si] = { ...subs[si], visible: v };
                            nc[ci] = { ...nc[ci], subcategories: subs };
                            return { ...p, navCategories: nc };
                          });
                        }}
                      />
                      Visible
                    </label>
                    <input
                      placeholder="Libellé"
                      className="min-w-0 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-800"
                      value={sub.label}
                      onChange={(e) => {
                        const v = e.target.value;
                        setPayload((p) => {
                          if (!p) return p;
                          const nc = [...p.navCategories];
                          const subs = [...nc[ci].subcategories];
                          subs[si] = { ...subs[si], label: v };
                          nc[ci] = { ...nc[ci], subcategories: subs };
                          return { ...p, navCategories: nc };
                        });
                      }}
                    />
                    <AdminDeleteButton
                      title="Retirer la sous-catégorie"
                      onClick={() =>
                        setPayload((p) => {
                          if (!p) return p;
                          const nc = [...p.navCategories];
                          const subs = nc[ci].subcategories.filter((_, j) => j !== si);
                          nc[ci] = { ...nc[ci], subcategories: subs };
                          return { ...p, navCategories: nc };
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Catégorie</th>
                <th className="px-3 py-2 font-semibold">Clé</th>
                <th className="px-3 py-2 font-semibold">Sous-catégories</th>
              </tr>
            </thead>
            <tbody>
              {catalogTable.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-4 text-xs text-zinc-500">
                    Aucune catégorie enregistrée. Ajoutez des lignes au menu puis enregistrez.
                  </td>
                </tr>
              ) : (
                catalogTable.map((row) => (
                  <tr key={row.key} className="border-t border-zinc-100 align-top">
                    <td className="px-3 py-2">
                      <span className={row.visible === false ? "text-zinc-400 line-through" : "text-zinc-800"}>
                        {row.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-zinc-600">{row.key}</td>
                    <td className="px-3 py-2">
                      {row.subcategories.length === 0 ? (
                        <span className="text-xs text-zinc-400">—</span>
                      ) : (
                        <ul className="space-y-1 text-xs text-zinc-700">
                          {row.subcategories.map((sub) => (
                            <li key={sub.key}>
                              <span className={sub.visible === false ? "line-through text-zinc-400" : ""}>
                                {sub.label}
                              </span>{" "}
                              <span className="font-mono text-[10px] text-zinc-500">({sub.key})</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
