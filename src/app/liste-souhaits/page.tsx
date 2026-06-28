"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ClientAccountPageShell,
  clientAccountFullScreenLoadingClass,
  clientAccountGuestCardClass,
  clientAccountGuestLeadClass,
  clientAccountGuestTitleClass,
  clientAccountPageOuterClass,
  clientEmptyStateClass,
  clientPrimaryButtonClass,
} from "../../components/client-account-page-shell";
import ProductCard, { type ProductCardProduct } from "../../components/product-card";
import { useAuth } from "../../contexts/auth-context";
import { useWishlist } from "../../contexts/wishlist-context";
import { apiFetch } from "../../lib/api";
import type { PublicProduct } from "../../lib/products-api";

export default function ListeSouhaitsPage() {
  const { user, loading } = useAuth();
  const { refresh, skus } = useWishlist();
  const [items, setItems] = useState<PublicProduct[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setErr(null);
    try {
      const data = await apiFetch<{ items?: PublicProduct[] }>("/wishlist", { method: "GET" });
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setErr("Impossible de charger la liste.");
      setItems([]);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void refresh();
  }, [refresh, user?.id]);

  const visibleItems = useMemo(() => items.filter((p) => skus.has(p.sku)), [items, skus]);

  if (loading) {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement…</div>;
  }

  if (!user) {
    return (
      <div className={clientAccountPageOuterClass}>
        <div className={clientAccountGuestCardClass}>
          <h1 className={clientAccountGuestTitleClass}>Liste de souhaits</h1>
          <p className={clientAccountGuestLeadClass}>
            Connectez-vous pour enregistrer vos produits préférés et les retrouver ici.
          </p>
          <Link href="/login?redirect=%2Fliste-souhaits" className={`mt-6 ${clientPrimaryButtonClass}`}>
            Se connecter
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ClientAccountPageShell
      title="Liste de souhaits"
      subtitle={
        visibleItems.length > 0
          ? `${visibleItems.length} article${visibleItems.length > 1 ? "s" : ""} enregistré${visibleItems.length > 1 ? "s" : ""}`
          : "Retrouvez ici les produits que vous avez ajoutés à vos favoris."
      }
      showQuickLinks
      currentPath="/liste-souhaits"
    >
      {err ? (
        <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {err}
        </p>
      ) : null}

      {!err && visibleItems.length === 0 ? (
        <div className={clientEmptyStateClass}>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Votre liste est vide pour le moment.</p>
          <Link href="/catalogue" className={`mt-6 ${clientPrimaryButtonClass}`}>
            Parcourir le catalogue
          </Link>
        </div>
      ) : null}

      {visibleItems.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {visibleItems.map((p) => (
            <ProductCard key={p.sku} product={p as ProductCardProduct} />
          ))}
        </div>
      ) : null}
    </ClientAccountPageShell>
  );
}
