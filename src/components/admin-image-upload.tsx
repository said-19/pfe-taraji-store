"use client";

import { useState } from "react";
import { adminUploadImage } from "../lib/admin-api";
import { boutiqueImageSrc } from "../lib/site-api";
import { productImageSrc } from "../lib/products-api";

type Props = {
  folder: "collections" | "boutiques" | "home" | "product-images" | "match-events";
  value: string;
  onUploaded: (url: string) => void;
  className?: string;
  /** Libellé au-dessus du champ fichier (défaut : « Importer une image »). */
  label?: string;
  /** Texte d’aide sous le libellé (optionnel). */
  hint?: string;
};

function previewUrl(
  stored: string,
  folder: "collections" | "boutiques" | "home" | "product-images" | "match-events",
): string {
  const u = stored.trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  if (folder === "boutiques") {
    return boutiqueImageSrc(u);
  }
  return productImageSrc(u.startsWith("/") ? u.slice(1) : u);
}

export function AdminImageUpload({
  folder,
  value,
  onUploaded,
  className = "",
  label = "Importer une image",
  hint,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const src = previewUrl(value, folder);

  return (
    <div className={`space-y-2 ${className}`}>
      <label className="block">
        {label ? (
          <span className="text-[10px] font-semibold uppercase text-zinc-500">{label}</span>
        ) : null}
        {hint ? <p className="mt-1 text-[10px] leading-snug text-zinc-500">{hint}</p> : null}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          disabled={busy}
          className={`${label || hint ? "mt-1" : ""} block w-full text-xs text-zinc-400 file:mr-3 file:rounded file:border-0 file:bg-zinc-800 file:px-2 file:py-1 file:text-zinc-200`}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            setErr(null);
            void adminUploadImage(f, folder)
              .then((r) => onUploaded(r.url))
              .catch((ex) => setErr(ex instanceof Error ? ex.message : "Import impossible"))
              .finally(() => {
                setBusy(false);
                e.target.value = "";
              });
          }}
        />
      </label>
      {busy ? <p className="text-xs text-zinc-500">Envoi en cours…</p> : null}
      {err ? <p className="text-xs text-red-400">{err}</p> : null}
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="mt-2 max-h-36 max-w-full rounded-lg border border-zinc-700 object-contain"
        />
      ) : null}
    </div>
  );
}
