"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "../contexts/auth-context";
import { IconLogin, IconLogout, IconUser } from "./header-icons";

export function HeaderClient() {
  const [mounted, setMounted] = useState(false);
  const { user, loading, logout } = useAuth();

  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(id);
  }, []);

  if (!mounted) {
    return (
      <div
        className="flex h-10 w-10 items-center justify-end"
        aria-busy="true"
        aria-label="Chargement du compte"
      >
        <span className="block h-9 w-9 animate-pulse rounded-full bg-zinc-700/50" />
      </div>
    );
  }

  if (loading) {
    return <span className="inline-block h-9 w-9 animate-pulse rounded-full bg-zinc-700/40" />;
  }

  if (user) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
        {user.role === "ADMIN" ? (
          <Link
            href="/admin"
            title="Administration"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/25 bg-black/30 text-[11px] font-bold text-[#d4af37] hover:border-[#d4af37]/50 hover:bg-[#d4af37]/10"
          >
            A
          </Link>
        ) : null}
        <Link
          href="/compte"
          title="Mon espace"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/25 bg-black/30 text-[#e8d5a3] transition hover:border-[#d4af37]/50 hover:bg-[#d4af37]/10 hover:text-white"
        >
          <IconUser className="h-5 w-5" />
        </Link>
        <button
          type="button"
          title="Déconnexion"
          onClick={() => void logout()}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-600/80 bg-black/30 text-[#e8d5a3] transition hover:border-zinc-500 hover:bg-zinc-900/80 hover:text-white"
        >
          <IconLogout className="h-5 w-5" />
        </button>
      </div>
    );
  }

  return (
    <Link
      href="/login"
      title="Connexion"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/25 bg-black/30 text-[#e8d5a3] transition hover:border-[#d4af37]/50 hover:bg-[#d4af37]/10 hover:text-white"
    >
      <IconLogin className="h-5 w-5" />
    </Link>
  );
}
