"use client";

import Image from "next/image";
import Link from "next/link";
import { AppLink } from "./app-link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../contexts/auth-context";
import { useCart } from "../contexts/cart-context";
import { apiFetch } from "../lib/api";
import { fetchProductsMenu, type MenuCategory } from "../lib/products-api";
import type { SitePublicHeaderNavItem } from "../lib/site-api";
import { HeaderClient } from "./header-client";
import { IconCart } from "./header-icons";
import { HeaderProductSearch } from "./header-product-search";

function menuFallbackToHeader(categories: MenuCategory[]): SitePublicHeaderNavItem[] {
  return categories.map((cat) => ({
    key: cat.key,
    label: cat.label,
    href: `/catalogue?main=${encodeURIComponent(cat.key)}`,
    subcategories: cat.subcategories.map((sub) => ({
      key: sub.key,
      label: sub.label,
      href: `/catalogue?main=${encodeURIComponent(cat.key)}&sub=${encodeURIComponent(sub.key)}`,
    })),
  }));
}

function HamburgerIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  /** Panier / liste de souhaits / liens client masqués pour les admins et sur les pages d’administration. */
  const hideClientShopChrome =
    user?.role === "ADMIN" || (pathname != null && pathname.startsWith("/admin"));
  const { totalQty } = useCart();
  const [nav, setNav] = useState<SitePublicHeaderNavItem[]>([]);
  const [headerMessages, setHeaderMessages] = useState<string[]>([
    "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
  ]);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobilePanelRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await apiFetch<{ headerNav?: SitePublicHeaderNavItem[]; headerMessage?: string; headerMessages?: string[] }>("/site/layout", {
          method: "GET",
          token: null,
          cache: "no-store",
        });
        if (!cancelled) {
          if (data) {
            const list = Array.isArray(data.headerMessages)
              ? data.headerMessages.filter((m) => typeof m === "string" && m.trim()).map((m) => m.trim())
              : [];
            const fallback =
              typeof data.headerMessage === "string" && data.headerMessage.trim()
                ? data.headerMessage.trim()
                : "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis";
            setHeaderMessages(list.length > 0 ? list : [fallback]);
          }
        }
        if (!cancelled && data && Array.isArray(data.headerNav) && data.headerNav.length > 0) {
          setNav(data.headerNav);
          return;
        }
      } catch {
        /* repli menu catalogue */
      }
      try {
        const data = await fetchProductsMenu();
        if (!cancelled) setNav(menuFallbackToHeader(data.categories ?? []));
      } catch {
        if (!cancelled) setNav([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setMobileOpen(false);
      setMobileCatOpen(null);
    }, 0);
    return () => window.clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (!openKey) return;
    const onPointerDown = (e: PointerEvent) => {
      const el = desktopNavRef.current;
      if (el && !el.contains(e.target as Node)) setOpenKey(null);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [openKey]);

  const scheduleClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpenKey(null), 220);
  }, []);

  const closeMobile = useCallback(() => {
    setMobileOpen(false);
    setMobileCatOpen(null);
  }, []);

  const linkMobile = "block rounded-lg px-3 py-3 text-sm font-semibold uppercase tracking-wide text-zinc-200 active:bg-white/10";

  return (
    <header
      className="sticky top-0 z-50 border-b border-[#d4af37]/15 bg-black shadow-[0_8px_32px_rgba(0,0,0,0.45)]"
      onMouseLeave={scheduleClose}
    >
      <div className="border-b border-[#d4af37]/25 bg-black px-3 py-2 text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#d4af37] md:text-[13px]">
          {headerMessages[0] ?? "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis"}
        </p>
      </div>
      <div className="relative bg-black">
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d4af37]/35 to-transparent"
          aria-hidden
        />
        <div className="mx-auto flex h-14 max-w-7xl items-stretch gap-2 px-3 sm:px-4 md:h-16 md:gap-3 md:px-4">
          <div className="flex min-w-0 flex-1 items-center justify-start gap-2 sm:gap-3 md:flex-none">
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#d4af37]/30 text-[#e8d5a3] transition hover:border-[#d4af37]/55 hover:bg-white/[0.06] md:hidden"
              aria-expanded={mobileOpen}
              aria-controls="site-mobile-nav"
              onClick={() => setMobileOpen((o) => !o)}
            >
              <span className="sr-only">{mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}</span>
              <HamburgerIcon open={mobileOpen} />
            </button>
            <Link
              href="/"
              className="min-w-0 flex-1 transition-opacity hover:opacity-90 md:flex-none"
              aria-label="Taraji Store — accueil"
              onClick={closeMobile}
            >
              <Image
                src="/images/logo-taraji-store.png"
                alt=""
                width={200}
                height={48}
                className="h-8 w-auto max-w-[min(200px,52vw)] object-contain object-left sm:h-9 md:h-11 md:max-w-none"
                priority
              />
            </Link>
          </div>
          <nav
            ref={desktopNavRef}
            className="hidden min-w-0 flex-1 flex-wrap items-center justify-center gap-x-0.5 gap-y-1 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-300 md:flex md:text-[11px] lg:text-xs"
            aria-label="Catégories"
          >
            {nav.map((cat) => (
              <div key={cat.key} className="relative shrink-0">
                {cat.subcategories.length > 0 ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={openKey === cat.key}
                      aria-haspopup="true"
                      className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-zinc-300 transition hover:bg-white/[0.06] hover:text-[#d4af37] md:px-2.5 lg:px-3 ${
                        openKey === cat.key ? "text-[#d4af37]" : ""
                      }`}
                      onClick={() => setOpenKey((k) => (k === cat.key ? null : cat.key))}
                    >
                      {cat.label}
                      <svg
                        className={`h-3 w-3 shrink-0 opacity-70 transition-transform ${openKey === cat.key ? "rotate-180" : ""}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden
                      >
                        <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    {openKey === cat.key ? (
                      <div className="absolute left-0 top-full z-50 mt-1 min-w-[220px] border border-[#d4af37]/20 bg-[#0a0a0c]/98 py-1 shadow-2xl shadow-black/60 backdrop-blur-md">
                        <ul className="max-h-72 overflow-y-auto py-1">
                          {cat.subcategories.map((sub) => (
                            <li key={sub.key}>
                              <AppLink
                                href={sub.href}
                                className="block px-3 py-2 text-[11px] font-semibold uppercase leading-snug tracking-[0.08em] text-[#e8d5a3] hover:bg-zinc-900 hover:text-white"
                                onClick={() => setOpenKey(null)}
                              >
                                {sub.label}
                              </AppLink>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <AppLink
                    href={cat.href}
                    className="inline-block rounded-md px-1.5 py-1 text-zinc-300 transition hover:bg-white/[0.06] hover:text-[#d4af37] md:px-2.5 lg:px-3"
                  >
                    {cat.label}
                  </AppLink>
                )}
              </div>
            ))}
          </nav>
          <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2 md:gap-3">
            <HeaderProductSearch />
            {!hideClientShopChrome ? (
              <Link
                href="/panier"
                title="Panier"
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/25 bg-black/30 text-[#e8d5a3] transition hover:border-[#d4af37]/50 hover:bg-[#d4af37]/10"
              >
                <IconCart className="h-5 w-5" />
                {totalQty > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4af37] px-0.5 text-[9px] font-bold text-black">
                    {totalQty > 99 ? "99+" : totalQty}
                  </span>
                ) : null}
              </Link>
            ) : null}
            <div className="flex">
              <HeaderClient />
            </div>
          </div>
        </div>
      </div>

      {/* Menu mobile */}
      <div className="md:hidden">
        <div
          className={`fixed inset-0 z-[60] bg-black/70 transition-opacity duration-200 ${
            mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
          }`}
          aria-hidden={!mobileOpen}
          onClick={closeMobile}
        />
        <div
          ref={mobilePanelRef}
          id="site-mobile-nav"
          className={`fixed inset-y-0 left-0 z-[70] flex w-[min(100vw-3rem,20rem)] max-w-[100vw] flex-col border-r border-[#d4af37]/20 bg-[#0a0a0c] pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] shadow-2xl transition-transform duration-200 ease-out ${
            mobileOpen ? "translate-x-0" : "pointer-events-none -translate-x-full"
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navigation"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#d4af37]">Menu</span>
            <button
              type="button"
              className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
              onClick={closeMobile}
              aria-label="Fermer"
            >
              <HamburgerIcon open />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4" aria-label="Navigation boutique">
            {nav.map((cat) => (
              <div key={cat.key} className="border-b border-white/[0.06] py-1">
                {cat.subcategories.length > 0 ? (
                  <button
                    type="button"
                    className={`${linkMobile} flex w-full items-center justify-between gap-2 text-left`}
                    aria-expanded={mobileCatOpen === cat.key}
                    onClick={() => setMobileCatOpen((k) => (k === cat.key ? null : cat.key))}
                  >
                    <span>{cat.label}</span>
                    <svg
                      className={`h-5 w-5 shrink-0 text-[#d4af37] transition-transform ${
                        mobileCatOpen === cat.key ? "rotate-180" : ""
                      }`}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden
                    >
                      <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                ) : (
                  <AppLink href={cat.href} className={linkMobile} onClick={closeMobile}>
                    {cat.label}
                  </AppLink>
                )}
                {mobileCatOpen === cat.key && cat.subcategories.length > 0 ? (
                  <ul className="ml-2 border-l border-[#d4af37]/25 pl-3 pb-2">
                    {cat.subcategories.map((sub) => (
                      <li key={sub.key}>
                        <AppLink
                          href={sub.href}
                          className="block rounded-md py-2.5 pl-2 text-sm font-semibold uppercase tracking-[0.06em] text-zinc-400 hover:text-[#d4af37]"
                          onClick={closeMobile}
                        >
                          {sub.label}
                        </AppLink>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </nav>
          {isAdmin ? (
            <div className="border-t border-white/10 px-4 py-4">
              <div className="flex flex-col gap-2 text-sm">
                <Link
                  href="/admin"
                  className="rounded-lg px-3 py-2 text-zinc-300 hover:bg-white/10"
                  onClick={closeMobile}
                >
                  Administration
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
