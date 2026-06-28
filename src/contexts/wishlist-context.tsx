"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./auth-context";

export type WishlistToggleResult = { ok: true } | { ok: false; message: string };

type Ctx = {
  skus: ReadonlySet<string>;
  hasSku: (sku: string) => boolean;
  toggle: (sku: string) => Promise<WishlistToggleResult>;
  refresh: () => Promise<void>;
  busySku: string | null;
};

const WishlistContext = createContext<Ctx | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [skus, setSkus] = useState<Set<string>>(() => new Set());
  const [busySku, setBusySku] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setSkus(new Set());
      return;
    }
    try {
      const data = await apiFetch<{ items?: { sku?: string }[] }>("/wishlist", {
        method: "GET",
      });
      const list = Array.isArray(data.items) ? data.items : [];
      const next = new Set<string>();
      for (const it of list) {
        if (it && typeof it.sku === "string" && it.sku.trim()) {
          next.add(it.sku.trim());
        }
      }
      setSkus(next);
    } catch {
      setSkus(new Set());
    }
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh, user?.id]);

  const toggle = useCallback(
    async (sku: string): Promise<WishlistToggleResult> => {
      const clean = sku.trim();
      if (!clean) {
        return { ok: false, message: "Référence produit manquante." };
      }
      if (!user) {
        window.location.href = `/login?redirect=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname : "/")}`;
        return { ok: false, message: "Connexion requise." };
      }

      setBusySku(clean);
      try {
        const on = skus.has(clean);
        if (on) {
          await apiFetch<{ ok: true }>("/wishlist/remove", {
            method: "POST",
            body: JSON.stringify({ sku: clean }),
          });
          setSkus((prev) => {
            const n = new Set(prev);
            n.delete(clean);
            return n;
          });
        } else {
          await apiFetch<{ ok: true }>("/wishlist", {
            method: "POST",
            body: JSON.stringify({ sku: clean }),
          });
          setSkus((prev) => new Set(prev).add(clean));
        }
        return { ok: true };
      } catch (e) {
        const message =
          e instanceof Error ? e.message : "Impossible de mettre à jour la liste de souhaits.";
        return { ok: false, message };
      } finally {
        setBusySku(null);
      }
    },
    [skus, user],
  );

  const value = useMemo(
    () => ({
      skus,
      hasSku: (sku: string) => skus.has(sku.trim()),
      toggle,
      refresh,
      busySku,
    }),
    [skus, toggle, refresh, busySku],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist doit être utilisé sous WishlistProvider");
  }
  return ctx;
}
