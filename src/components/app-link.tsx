"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, ComponentPropsWithoutRef, MouseEvent } from "react";
/** Ancres internes type `/#promotions` ou `/#selection-officielle` */
const HOME_SECTION_HASH = /^\/#(.+)$/;

type LinkProps = ComponentProps<typeof Link>;

type Props = Omit<LinkProps, "href"> & { href: string };

/** Props Next `Link` non valides sur un `<a>` natif. */
function anchorPropsFrom(rest: Omit<Props, "href">): Omit<ComponentPropsWithoutRef<"a">, "href"> {
  const { prefetch: _p, scroll: _sc, replace: _r, ...dom } = rest as Record<string, unknown>;
  return dom as Omit<ComponentPropsWithoutRef<"a">, "href">;
}

/**
 * Liens internes : comme Next `Link`, sauf pour `/#section` sur l’accueil où le scroll vers l’id est forcé
 * (le `Link` seul ne le fait pas toujours en App Router).
 */
export function AppLink({ href, onClick, ...rest }: Props) {
  const pathname = usePathname();

  if (/^https?:\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")) {
    const dom = anchorPropsFrom(rest);
    return (
      <a
        href={href}
        {...dom}
        rel={dom.rel ?? "noopener noreferrer"}
        target={dom.target ?? "_blank"}
        onClick={onClick}
      />
    );
  }

  const m = HOME_SECTION_HASH.exec(href.trim());
  if (m) {
    const sectionId = m[1].trim();
    if (!sectionId) {
      return <Link href={href} onClick={onClick} {...rest} />;
    }
    const dom = anchorPropsFrom(rest);
    return (
      <a
        {...dom}
        href={href}
        onClick={(e: MouseEvent<HTMLAnchorElement>) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          e.preventDefault();
          if (pathname === "/") {
            const scrollToSection = () => {
              const el = document.getElementById(sectionId);
              if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "start" });
                try {
                  window.history.replaceState(null, "", href);
                } catch {
                  /* ignore */
                }
                return true;
              }
              return false;
            };
            if (!scrollToSection()) {
              let tries = 0;
              const retry = () => {
                if (scrollToSection() || tries >= 25) return;
                tries += 1;
                window.setTimeout(retry, 60);
              };
              window.setTimeout(retry, 60);
            }
            return;
          }
          /** Depuis une autre route : navigation complète avec hash (scroll géré par le navigateur + HomeHashScroll secours). */
          window.location.assign(href);
        }}
      />
    );
  }

  return <Link href={href} onClick={onClick} {...rest} />;
}
