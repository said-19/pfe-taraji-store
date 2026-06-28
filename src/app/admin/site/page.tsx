"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminImageUpload } from "../../../components/admin-image-upload";
import { adminGet, adminPut } from "../../../lib/admin-api";
import { AdminDeleteButton } from "../../../lib/admin-icons";
import type { BoutiqueLocation, FooterLink, SiteFooterPayload } from "../../../lib/site-api";
import { adminPageHeader, adminPageLead, adminPageTitle, adminPrimaryButtonClass } from "../../../lib/admin-ui";

function emptyLink(): FooterLink {
  return { label: "", href: "" };
}

function LinkEditor({
  title,
  items,
  onChange,
}: {
  title: string;
  items: FooterLink[];
  onChange: (next: FooterLink[]) => void;
}) {
  return (
    <fieldset className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
      <legend className="px-1 text-sm font-semibold text-[#d4af37]">{title}</legend>
      <ul className="mt-3 space-y-2">
        {items.map((row, i) => (
          <li key={i} className="flex flex-wrap gap-2">
            <input
              className="min-w-[120px] flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              placeholder="Libellé"
              value={row.label}
              onChange={(e) => {
                const next = [...items];
                next[i] = { ...next[i], label: e.target.value };
                onChange(next);
              }}
            />
            <input
              className="min-w-[160px] flex-[2] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              placeholder="URL ou /chemin"
              value={row.href}
              onChange={(e) => {
                const next = [...items];
                next[i] = { ...next[i], href: e.target.value };
                onChange(next);
              }}
            />
            <AdminDeleteButton title="Retirer" onClick={() => onChange(items.filter((_, j) => j !== i))} />
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="mt-3 text-xs text-[#b8943f] underline"
        onClick={() => onChange([...items, emptyLink()])}
      >
        + Ajouter un lien
      </button>
    </fieldset>
  );
}

const LEGAL_FALLBACK: Pick<
  SiteFooterPayload,
  "legalCgvHtml" | "legalPrivacyHtml" | "legalLivraisonHtml"
> = {
  legalCgvHtml: "<p>Conditions générales — contenu éditable.</p>",
  legalPrivacyHtml: "<p>Politique de confidentialité — contenu éditable.</p>",
  legalLivraisonHtml: "<p>Livraison — contenu éditable.</p>",
};

/** Lien « Promotions » : produits en promo (défini par l’admin dans Promos / SKU). */
const PROMO_SHOP_LINK: FooterLink = {
  label: "Promotions",
  href: "/catalogue?promo=1",
};

const DEFAULT_ACCOUNT_BLOCK: Pick<SiteFooterPayload, "accountHeading" | "accountLinks"> = {
  accountHeading: "Mon compte",
  accountLinks: [
    { label: "Conditions générales", href: "/legal/cgv" },
    { label: "Politique de confidentialité", href: "/legal/confidentialite" },
    { label: "Livraison", href: "/legal/livraison" },
  ],
};

const DEFAULT_NEWSLETTER_CONSENT =
  "En indiquant votre e-mail, vous acceptez de recevoir la newsletter Taraji Store (offres, nouveautés, événements). Consultez nos conditions générales et notre politique de confidentialité. Vous pourrez vous désinscrire à tout moment.";

/** Corps exact attendu par l’API (pas de propriétés parasites, chaînes toujours définies). */
function buildFooterPutPayload(data: SiteFooterPayload): SiteFooterPayload {
  return {
    brandLine: data.brandLine ?? "",
    shopLinks: [PROMO_SHOP_LINK],
    socialHeading: data.socialHeading ?? "",
    socialLinks: (data.socialLinks ?? []).filter((l) => l.label.trim() && l.href.trim()),
    infoHeading: data.infoHeading ?? "",
    infoLinks: (data.infoLinks ?? [])
      .filter((l) => l.label.trim() && l.href.trim())
      .filter((l) => !/contactez-nous/i.test(l.label.trim()))
      .filter((l) => !/nos\s*boutiques/i.test(l.label.trim())),
    contactHeading: data.contactHeading ?? "",
    phone: data.phone ?? "",
    email: data.email ?? "",
    accountHeading: DEFAULT_ACCOUNT_BLOCK.accountHeading,
    accountLinks: DEFAULT_ACCOUNT_BLOCK.accountLinks,
    boutiques: (data.boutiques ?? [])
      .filter((b) => b.name.trim())
      .map((b) => ({
        id: b.id?.trim() || newBoutiqueId(),
        name: b.name.trim(),
        imageUrl: (b.imageUrl ?? "").trim(),
        address: (b.address ?? "").trim(),
        hours: (b.hours ?? "").trim(),
        mapEmbedUrl: b.mapEmbedUrl?.trim() || undefined,
        directionsUrl: b.directionsUrl?.trim() || undefined,
      })),
    newsletterTitle: data.newsletterTitle?.trim() || "Newsletter Taraji Store",
    newsletterConsentText: data.newsletterConsentText?.trim() || DEFAULT_NEWSLETTER_CONSENT,
    legalCgvHtml: data.legalCgvHtml ?? LEGAL_FALLBACK.legalCgvHtml,
    legalPrivacyHtml: data.legalPrivacyHtml ?? LEGAL_FALLBACK.legalPrivacyHtml,
    legalLivraisonHtml: data.legalLivraisonHtml ?? LEGAL_FALLBACK.legalLivraisonHtml,
  };
}

function newBoutiqueId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `boutique-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function emptyBoutique(): BoutiqueLocation {
  return {
    id: newBoutiqueId(),
    name: "",
    imageUrl: "",
    address: "",
    hours: "",
    mapEmbedUrl: "",
    directionsUrl: "",
  };
}

export default function AdminSitePage() {
  const [data, setData] = useState<SiteFooterPayload | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    void adminGet<SiteFooterPayload>("/admin/site/footer")
      .then((raw) =>
        setData({
          ...raw,
          newsletterTitle: raw.newsletterTitle?.trim() || "Newsletter Taraji Store",
          newsletterConsentText: raw.newsletterConsentText?.trim() || DEFAULT_NEWSLETTER_CONSENT,
          legalCgvHtml: raw.legalCgvHtml ?? LEGAL_FALLBACK.legalCgvHtml,
          legalPrivacyHtml: raw.legalPrivacyHtml ?? LEGAL_FALLBACK.legalPrivacyHtml,
          legalLivraisonHtml: raw.legalLivraisonHtml ?? LEGAL_FALLBACK.legalLivraisonHtml,
          boutiques: Array.isArray(raw.boutiques) ? raw.boutiques : [],
        }),
      )
      .catch(() => setErr("Chargement impossible."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setErr(null);
    setMsg(null);
    try {
      const cleaned = buildFooterPutPayload(data);
      const body = JSON.parse(JSON.stringify(cleaned)) as SiteFooterPayload;
      const saved = await adminPut<SiteFooterPayload>("/admin/site/footer", body);
      setData({
        ...saved,
        newsletterTitle: saved.newsletterTitle?.trim() || "Newsletter Taraji Store",
        newsletterConsentText: saved.newsletterConsentText?.trim() || DEFAULT_NEWSLETTER_CONSENT,
        legalCgvHtml: saved.legalCgvHtml ?? LEGAL_FALLBACK.legalCgvHtml,
        legalPrivacyHtml: saved.legalPrivacyHtml ?? LEGAL_FALLBACK.legalPrivacyHtml,
        legalLivraisonHtml: saved.legalLivraisonHtml ?? LEGAL_FALLBACK.legalLivraisonHtml,
        boutiques: Array.isArray(saved.boutiques) ? saved.boutiques : [],
      });
      setMsg("Pied de page enregistré.");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Erreur");
    }
  }

  if (loading || !data) {
    return <p className="text-zinc-500">Chargement…</p>;
  }

  return (
    <div className="space-y-6">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Pied de page (site public)</h1>
        <p className={adminPageLead}>
          Le lien « Promotions » du site pointe vers le catalogue filtré : les articles en promotion
          sont ceux pour lesquels une promo active est définie (SKU) dans l’administration « Promos ».
          Les textes légaux ci-dessous s’affichent sur /legal/cgv, /legal/confidentialite et
          /legal/livraison. Le bloc newsletter du site utilise les textes déjà enregistrés en base
          (non modifiables ici).
        </p>
      </header>
      {msg ? <p className="text-sm text-emerald-700">{msg}</p> : null}
      {err ? <p className="text-sm text-red-700">{err}</p> : null}
      <form onSubmit={(e) => void save(e)} className="space-y-6">
        <label className="block">
          <span className="text-xs font-semibold uppercase text-zinc-500">Phrase de marque</span>
          <textarea
            className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
            rows={2}
            value={data.brandLine}
            onChange={(e) => setData({ ...data, brandLine: e.target.value })}
          />
        </label>

        <div className="grid gap-2 md:grid-cols-2">
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Titre réseaux</span>
            <input
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              value={data.socialHeading}
              onChange={(e) => setData({ ...data, socialHeading: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Titre infos</span>
            <input
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              value={data.infoHeading}
              onChange={(e) => setData({ ...data, infoHeading: e.target.value })}
            />
          </label>
          <label className="block md:col-span-2">
            <span className="text-xs font-semibold uppercase text-zinc-500">Titre contact</span>
            <input
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              value={data.contactHeading}
              onChange={(e) => setData({ ...data, contactHeading: e.target.value })}
            />
          </label>
        </div>

        <div className="grid gap-2 md:grid-cols-2">
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Téléphone</span>
            <input
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              value={data.phone}
              onChange={(e) => setData({ ...data, phone: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">E-mail</span>
            <input
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              value={data.email}
              onChange={(e) => setData({ ...data, email: e.target.value })}
            />
          </label>
        </div>

        <fieldset className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <legend className="px-1 text-sm font-semibold text-[#d4af37]">Boutiques (page Nos boutiques)</legend>
          <p className="text-xs text-zinc-500">
            Renseignez au minimum le <strong className="text-zinc-700">nom</strong>, puis cliquez sur{" "}
            <strong className="text-zinc-700">Enregistrer</strong> en bas de page pour sauvegarder en base.
            Les autres champs peuvent être complétés ensuite. Chaque boutique a une fiche dédiée sur le site
            (lien « Voir la fiche »).
          </p>
          <p className="mt-2 text-xs">
            <a
              href="/nos-boutiques"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#d4af37] underline hover:text-[#f0d78c]"
            >
              Ouvrir la page Nos boutiques (nouvel onglet)
            </a>
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            <strong className="text-zinc-700">Photo :</strong> uniquement par import de fichier (aucune URL à
            saisir). <strong className="text-zinc-700">Carte :</strong>{" "}
            vous pouvez coller soit le code <em>Intégrer une carte</em> (URL contenant{" "}
            <code className="text-zinc-600">/maps/embed</code>), soit un lien Partager / lieu Google : il sera
            utilisé pour « Obtenir l&apos;itinéraire ». Si vous ne mettez qu&apos;une adresse postale, un
            itinéraire Google Maps est généré automatiquement à l&apos;enregistrement.
          </p>
          <ul className="mt-4 space-y-6">
            {(data.boutiques ?? []).map((b, i) => (
              <li key={b.id ?? i} className="rounded-lg border border-zinc-200 bg-white p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="text-[10px] font-semibold uppercase text-zinc-500">Nom</span>
                    <input
                      className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
                      value={b.name}
                      onChange={(e) => {
                        const next = [...(data.boutiques ?? [])];
                        next[i] = { ...next[i], name: e.target.value };
                        setData({ ...data, boutiques: next });
                      }}
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <AdminImageUpload
                      folder="boutiques"
                      value={b.imageUrl}
                      label="Photo de la boutique"
                      hint="Choisissez un fichier image sur votre ordinateur. Elle est enregistrée sur le serveur ; terminez par « Enregistrer » en bas de la page pour sauvegarder la boutique."
                      onUploaded={(url) => {
                        const next = [...(data.boutiques ?? [])];
                        next[i] = { ...next[i], imageUrl: url };
                        setData({ ...data, boutiques: next });
                      }}
                    />
                  </div>
                  <label className="block sm:col-span-2">
                    <span className="text-[10px] font-semibold uppercase text-zinc-500">Adresse</span>
                    <textarea
                      rows={2}
                      className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
                      value={b.address}
                      onChange={(e) => {
                        const next = [...(data.boutiques ?? [])];
                        next[i] = { ...next[i], address: e.target.value };
                        setData({ ...data, boutiques: next });
                      }}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[10px] font-semibold uppercase text-zinc-500">Horaires</span>
                    <textarea
                      rows={3}
                      className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
                      placeholder="Lun–Sam 9h–19h..."
                      value={b.hours}
                      onChange={(e) => {
                        const next = [...(data.boutiques ?? [])];
                        next[i] = { ...next[i], hours: e.target.value };
                        setData({ ...data, boutiques: next });
                      }}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[10px] font-semibold uppercase text-zinc-500">
                      Lien Google Maps (embed ou partage)
                    </span>
                    <input
                      className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs text-zinc-900"
                      placeholder="https://www.google.com/maps/embed?... ou lien Partager"
                      value={b.mapEmbedUrl ?? ""}
                      onChange={(e) => {
                        const next = [...(data.boutiques ?? [])];
                        next[i] = { ...next[i], mapEmbedUrl: e.target.value };
                        setData({ ...data, boutiques: next });
                      }}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[10px] font-semibold uppercase text-zinc-500">
                      Lien itinéraire (optionnel, sinon déduit du champ ci-dessus ou de l&apos;adresse)
                    </span>
                    <input
                      className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs text-zinc-900"
                      placeholder="https://maps.app.goo.gl/... (si différent)"
                      value={b.directionsUrl ?? ""}
                      onChange={(e) => {
                        const next = [...(data.boutiques ?? [])];
                        next[i] = { ...next[i], directionsUrl: e.target.value };
                        setData({ ...data, boutiques: next });
                      }}
                    />
                  </label>
                </div>
                <AdminDeleteButton
                  title="Retirer cette boutique"
                  onClick={() =>
                    setData({
                      ...data,
                      boutiques: (data.boutiques ?? []).filter((_, j) => j !== i),
                    })
                  }
                />
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="mt-3 text-xs text-[#b8943f] underline"
            onClick={() =>
              setData({
                ...data,
                boutiques: [...(data.boutiques ?? []), emptyBoutique()],
              })
            }
          >
            + Ajouter une boutique
          </button>
        </fieldset>

        <LinkEditor
          title="Réseaux sociaux"
          items={data.socialLinks}
          onChange={(socialLinks) => setData({ ...data, socialLinks })}
        />
        <LinkEditor
          title="Liens informations"
          items={data.infoLinks}
          onChange={(infoLinks) => setData({ ...data, infoLinks })}
        />

        <fieldset className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <legend className="px-1 text-sm font-semibold text-[#d4af37]">Pages légales (HTML)</legend>
          <p className="mb-3 text-xs text-zinc-500">
            Contenu affiché sur les pages publiques. Balises HTML autorisées (titres, paragraphes,
            listes).
          </p>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Conditions générales</span>
            <textarea
              rows={8}
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900"
              value={data.legalCgvHtml}
              onChange={(e) => setData({ ...data, legalCgvHtml: e.target.value })}
            />
          </label>
          <label className="mt-4 block">
            <span className="text-xs font-semibold uppercase text-zinc-500">
              Politique de confidentialité
            </span>
            <textarea
              rows={8}
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900"
              value={data.legalPrivacyHtml}
              onChange={(e) => setData({ ...data, legalPrivacyHtml: e.target.value })}
            />
          </label>
          <label className="mt-4 block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Livraison</span>
            <textarea
              rows={8}
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900"
              value={data.legalLivraisonHtml}
              onChange={(e) => setData({ ...data, legalLivraisonHtml: e.target.value })}
            />
          </label>
        </fieldset>

        <div className="sticky bottom-3 z-10 flex justify-end">
          <button
            type="submit"
            className={adminPrimaryButtonClass}
          >
            Enregistrer
          </button>
        </div>
      </form>
    </div>
  );
}
