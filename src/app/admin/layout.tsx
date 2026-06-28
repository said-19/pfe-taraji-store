"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../contexts/auth-context";

const links = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/accueil-navigation", label: "Accueil & menu" },
  { href: "/admin/commandes", label: "Commandes" },
  { href: "/admin/produits", label: "Produits" },
  { href: "/admin/promos", label: "Promos" },
  { href: "/admin/collections", label: "Collections" },
  { href: "/admin/evenements-match", label: "Événements match" },
  { href: "/admin/utilisateurs", label: "Utilisateurs" },
  { href: "/admin/notifications", label: "Notifications" },
  { href: "/admin/newsletter", label: "Newsletter" },
  { href: "/admin/site", label: "Pied de page site" },
  { href: "/admin/feedback", label: "Avis clients" },
];

function HamburgerIcon({ open }: { open: boolean }) {
  return (
    <span className="relative block h-5 w-6" aria-hidden>
      <span
        className={`absolute left-0 top-1 h-0.5 w-6 rounded-full bg-zinc-800 transition-transform duration-200 ${
          open ? "translate-y-2 rotate-45" : ""
        }`}
      />
      <span
        className={`absolute left-0 top-[9px] h-0.5 w-6 rounded-full bg-zinc-800 transition-opacity duration-200 ${
          open ? "opacity-0" : "opacity-100"
        }`}
      />
      <span
        className={`absolute left-0 top-[15px] h-0.5 w-6 rounded-full bg-zinc-800 transition-transform duration-200 ${
          open ? "-translate-y-2 -rotate-45" : ""
        }`}
      />
    </span>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);

  const closeNav = useCallback(() => setNavOpen(false), []);

  useEffect(() => {
    closeNav();
  }, [pathname, closeNav]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeNav();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [navOpen, closeNav]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-zinc-500">
        Chargement…
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="text-zinc-600">Accès réservé aux administrateurs.</p>
        <Link href="/login" className="mt-4 inline-block font-medium text-red-700 underline">
          Connexion
        </Link>
      </div>
    );
  }

  const nav = (
    <>
      <div className="mb-8 rounded-2xl border border-zinc-200/80 bg-gradient-to-br from-white to-zinc-50/80 px-4 py-4 shadow-sm shadow-zinc-200/80">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9a7328]">Taraji Store</p>
        <p className="mt-1 text-xs font-semibold text-zinc-800">Administration</p>
      </div>
      <ul className="space-y-1 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              onClick={closeNav}
              className={`block rounded-xl border px-3 py-2.5 transition ${
                pathname === l.href
                  ? "border-[#d4af37]/40 bg-gradient-to-r from-[#fff9e6] to-white font-semibold text-zinc-900 shadow-sm ring-1 ring-[#d4af37]/20"
                  : "border-transparent text-zinc-600 hover:border-zinc-200 hover:bg-white hover:text-zinc-900"
              }`}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href="/"
        onClick={closeNav}
        className="mt-8 block rounded-xl border border-dashed border-zinc-300 px-3 py-2 text-center text-xs font-medium text-zinc-500 transition hover:border-[#d4af37]/50 hover:bg-[#fff9e6]/50 hover:text-zinc-800"
      >
        ← Retour à la boutique
      </Link>
    </>
  );

  return (
    <div className="relative flex min-h-screen min-w-0 flex-col bg-gradient-to-b from-zinc-100 via-white to-zinc-50 text-zinc-900 md:flex-row">
      <header className="sticky top-0 z-50 flex h-14 shrink-0 items-center gap-3 border-b border-zinc-200/90 bg-white/95 px-3 shadow-sm backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => setNavOpen((o) => !o)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-800 shadow-sm hover:bg-zinc-50"
          aria-expanded={navOpen}
          aria-controls="admin-nav-drawer"
          aria-label={navOpen ? "Fermer le menu" : "Ouvrir le menu"}
        >
          <HamburgerIcon open={navOpen} />
        </button>
        <span className="text-sm font-semibold text-zinc-800">Administration</span>
      </header>

      <div
        className={`fixed inset-0 z-40 bg-zinc-900/25 transition-opacity duration-200 md:hidden ${
          navOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden
        onClick={closeNav}
      />

      <aside
        id="admin-nav-drawer"
        className={`fixed inset-y-0 left-0 z-50 w-[min(100vw-2rem,17rem)] max-w-[100vw] shrink-0 overflow-y-auto border-r border-zinc-200/90 bg-white/98 p-4 pt-[max(1rem,env(safe-area-inset-top,0px))] shadow-[4px_0_24px_-8px_rgba(0,0,0,0.08)] transition-transform duration-200 ease-out md:static md:z-auto md:w-60 md:max-w-none md:translate-x-0 md:bg-transparent md:shadow-none md:backdrop-blur-none md:pt-6 ${
          navOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {nav}
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-10 md:pl-8">
        <div className="mx-auto max-w-7xl rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
