"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../contexts/auth-context";
import { fetchSiteFooter, type SiteFooterPayload } from "../lib/site-api";
import { FooterNewsletter } from "./footer-newsletter";

function isExternal(href: string) {
  return /^https?:\/\//i.test(href) || href.startsWith("mailto:");
}

function isTenuesDeMatchShopLink(link: { label: string; href: string }): boolean {
  const h = (link.href ?? "").toLowerCase();
  if (h.includes("tenues_de_match")) return true;
  if (/tenues\s*de\s*match/i.test(link.label ?? "")) return true;
  return false;
}

function footerShopHref(label: string, href: string): string {
  if (/promotion/i.test((label ?? "").trim())) return "/catalogue?promo=1";
  return href?.trim() ? href : "/";
}

function NavLink({ label, href }: { label: string; href: string }) {
  const cls =
    "block text-xs font-bold uppercase tracking-wide text-[#f5a623] transition hover:text-[#ffc14d] md:text-sm";
  if (isExternal(href)) {
    return (
      <a href={href} className={cls}>
        {label}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {label}
    </Link>
  );
}

const FALLBACK: SiteFooterPayload = {
  brandLine: "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis.",
  shopLinks: [{ label: "Promotions", href: "/catalogue?promo=1" }],
  socialHeading: "Suivez-nous",
  socialLinks: [
    { label: "Facebook", href: "https://www.facebook.com/" },
    { label: "Instagram", href: "https://www.instagram.com/" },
  ],
  infoHeading: "Informations",
  infoLinks: [],
  contactHeading: "Contactez-nous",
  phone: "+216 71 906 499",
  email: "contact@taraji-store.com",
  accountHeading: "Mon compte",
  accountLinks: [
    { label: "Conditions générales", href: "/legal/cgv" },
    { label: "Politique de confidentialité", href: "/legal/confidentialite" },
    { label: "Livraison", href: "/legal/livraison" },
  ],
  boutiques: [],
  newsletterTitle: "Newsletter Taraji Store",
  newsletterConsentText:
    "J’accepte de recevoir des e-mails sur les offres, nouveautés et événements Taraji Store. Mes données sont traitées conformément à la politique du site.",
  legalCgvHtml: "<p>Conditions générales — contenu éditable dans l’administration.</p>",
  legalPrivacyHtml: "<p>Politique de confidentialité — contenu éditable dans l’administration.</p>",
  legalLivraisonHtml: "<p>Informations livraison — contenu éditable dans l’administration.</p>",
};

export function SiteFooter() {
  const { user } = useAuth();
  const pathname = usePathname();
  const [data, setData] = useState<SiteFooterPayload | null>(null);
  const hideNewsletter = user?.role === "ADMIN";

  useEffect(() => {
    void fetchSiteFooter()
      .then((raw) =>
        setData({
          ...FALLBACK,
          ...raw,
          newsletterTitle: raw.newsletterTitle ?? FALLBACK.newsletterTitle,
          newsletterConsentText: raw.newsletterConsentText ?? FALLBACK.newsletterConsentText,
          legalCgvHtml: raw.legalCgvHtml ?? FALLBACK.legalCgvHtml,
          legalPrivacyHtml: raw.legalPrivacyHtml ?? FALLBACK.legalPrivacyHtml,
          legalLivraisonHtml: raw.legalLivraisonHtml ?? FALLBACK.legalLivraisonHtml,
          shopLinks:
            raw.shopLinks?.length && raw.shopLinks.some((l) => l.href?.trim())
              ? raw.shopLinks
              : FALLBACK.shopLinks,
          accountHeading: FALLBACK.accountHeading,
          accountLinks: FALLBACK.accountLinks,
          boutiques:
            Array.isArray(raw.boutiques)
              ? raw.boutiques
              : raw.boutiques && typeof raw.boutiques === "object"
                ? (Object.values(raw.boutiques) as SiteFooterPayload["boutiques"])
                : FALLBACK.boutiques,
        }),
      )
      .catch(() => setData(FALLBACK));
  }, [pathname]);

  const f = data ?? FALLBACK;

  return (
    <footer className="mt-auto bg-black text-[#f5a623]">
      <div className="relative overflow-hidden bg-black">

        {/* Bloc unique : newsletter (style colonne) + liens */}
        <div className="mx-auto max-w-7xl">
          <div className="px-4 pt-8 text-center md:pt-10">
            <p className="font-taraji-display whitespace-nowrap text-[clamp(1.6rem,8vw,5.2rem)] uppercase leading-[0.95] tracking-[0.02em] text-transparent bg-clip-text bg-gradient-to-r from-[#b91c1c] via-[#d4af37] to-[#b91c1c]">
              Esperance Sportive de Tunis
            </p>
          </div>
          <div className="grid grid-cols-1 gap-10 px-4 py-10 sm:px-5 md:grid-cols-4 md:gap-12 md:py-12">
            <div>
              {!hideNewsletter ? (
                <FooterNewsletter title={f.newsletterTitle} consentText={f.newsletterConsentText} />
              ) : null}
            </div>
            <div>
              <nav className="flex flex-col gap-2" aria-label="Boutique">
                {f.shopLinks.filter((l) => !isTenuesDeMatchShopLink(l)).map((l) => (
                  <NavLink
                    key={l.label + l.href}
                    label={l.label}
                    href={footerShopHref(l.label, l.href)}
                  />
                ))}
              </nav>
              <p className="mb-2 mt-8 text-xs font-bold uppercase tracking-wider text-[#f5a623]">
                {f.socialHeading}
              </p>
              <nav className="flex flex-col gap-2" aria-label="Réseaux sociaux">
                {f.socialLinks.map((l) => (
                  <NavLink key={l.label + l.href} label={l.label} href={l.href} />
                ))}
              </nav>
            </div>

            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#f5a623]">
                {f.infoHeading}
              </p>
              <nav className="flex flex-col gap-2" aria-label="Informations">
                {f.infoLinks
                  .filter((l) => !/contactez-nous/i.test(l.label.trim()))
                  .filter((l) => !/nos\s*boutiques/i.test(l.label.trim()))
                  .map((l) => (
                    <NavLink key={l.label + l.href} label={l.label} href={l.href} />
                  ))}
                <div>
                  <NavLink label="Nos boutiques" href="/nos-boutiques" />
                </div>
              </nav>
              <p className="mb-2 mt-8 text-xs font-bold uppercase tracking-wider text-[#f5a623]">
                {f.contactHeading}
              </p>
              <p className="text-sm font-bold text-[#f5a623]">{f.phone}</p>
              <a
                href={`mailto:${f.email}`}
                className="mt-1 block text-sm font-bold text-[#f5a623] underline-offset-2 hover:underline"
              >
                {f.email}
              </a>
            </div>

            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#f5a623]">
                {f.accountHeading}
              </p>
              <nav className="flex flex-col gap-2" aria-label="Compte et légal">
                {f.accountLinks.map((l) => (
                  <NavLink key={l.label + l.href} label={l.label} href={l.href} />
                ))}
              </nav>
            </div>
          </div>
        </div>

      </div>

      <p className="mx-auto max-w-7xl px-4 py-8 text-center text-xs text-[#b87333]/90 md:py-10">
        {f.brandLine}
      </p>
    </footer>
  );
}
