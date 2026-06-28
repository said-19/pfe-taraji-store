"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const STORAGE_KEY = "homeSectionScroll";

/** Après navigation vers `/` (sans hash fiable), le lien stocke l’id ici ; on scroll une fois le DOM prêt. */
export function scrollToHomeSectionId(id: string) {
  try {
    sessionStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

function tryScrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  try {
    window.history.replaceState(null, "", `#${id}`);
  } catch {
    /* ignore */
  }
  return true;
}

/**
 * Sur l’accueil : applique le hash de l’URL ou la valeur reportée depuis sessionStorage (navigation SPA).
 */
export function HomeHashScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== "/") return;

    /** Hash dans l’URL prioritaire (navigation `location.assign('/#…')`). */
    let id = window.location.hash?.replace(/^#/, "").trim() ?? "";
    if (!id) {
      try {
        const stored = sessionStorage.getItem(STORAGE_KEY);
        if (stored) {
          id = stored.trim();
          sessionStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        /* ignore */
      }
    }
    if (!id) return;

    const run = () => tryScrollToId(id);
    requestAnimationFrame(run);
    const timers = [80, 200, 450, 800].map((ms) => window.setTimeout(run, ms));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [pathname]);

  return null;
}
