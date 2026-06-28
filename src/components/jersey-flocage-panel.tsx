"use client";

import type { CatalogPlayerOption } from "../lib/jersey-flocage";
import { FLOCAGE_SUPPLEMENT_TND } from "../lib/jersey-flocage";
import { tarajiCtaSegmentActiveClass } from "../lib/taraji-cta";

type FlocageMode = "player" | "custom";

type Props = {
  goldInk: boolean;
  playerOptions: CatalogPlayerOption[];
  mode: FlocageMode | null;
  onModeChange: (mode: FlocageMode | null) => void;
  selectedPlayerKey: string;
  onPlayerKey: (key: string) => void;
  customName: string;
  customNumber: string;
  onCustomName: (v: string) => void;
  onCustomNumber: (v: string) => void;
};

export function JerseyFlocagePanel({
  goldInk,
  playerOptions,
  mode,
  onModeChange,
  selectedPlayerKey,
  onPlayerKey,
  customName,
  customNumber,
  onCustomName,
  onCustomNumber,
}: Props) {
  void goldInk;
  const showPlayer = playerOptions.length > 0;

  return (
    <div className="mt-8 rounded-2xl border border-zinc-200/90 bg-zinc-50/80 p-4 dark:border-zinc-600 dark:bg-zinc-900/35">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-zinc-800 dark:text-zinc-100">
          Personnalisez cet article
        </h3>
        <span className="text-sm font-bold tabular-nums text-zinc-700 dark:text-zinc-200">
          +{FLOCAGE_SUPPLEMENT_TND.toFixed(2)} TND
        </span>
      </div>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        Flocage nom et numéro — sélectionnez un joueur officiel ou saisissez votre texte.
      </p>

      <div className="mt-4 flex flex-wrap gap-1 rounded-full bg-zinc-200/80 p-1 dark:bg-zinc-800/90">
        {showPlayer ? (
          <button
            type="button"
            onClick={() => onModeChange("player")}
            className={`min-h-[44px] flex-1 rounded-full px-3 py-2 text-center text-[11px] font-bold uppercase leading-snug tracking-wide transition sm:min-h-0 sm:text-xs ${
              mode === "player"
                ? tarajiCtaSegmentActiveClass
                : "text-zinc-800 hover:bg-white/60 dark:text-zinc-100 dark:hover:bg-zinc-700/60"
            }`}
          >
            Choisissez un joueur
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onModeChange("custom")}
          className={`min-h-[44px] flex-1 rounded-full px-3 py-2 text-center text-[11px] font-bold uppercase leading-snug tracking-wide transition sm:min-h-0 sm:text-xs ${
            mode === "custom"
              ? tarajiCtaSegmentActiveClass
              : "text-zinc-800 hover:bg-white/60 dark:text-zinc-100 dark:hover:bg-zinc-700/60"
          }`}
        >
          Ajoutez votre nom
        </button>
      </div>

      {mode === "player" && showPlayer ? (
        <div className="mt-4">
          <label className="sr-only" htmlFor="flocage-player-select">
            Joueur
          </label>
          <select
            id="flocage-player-select"
            value={selectedPlayerKey}
            onChange={(e) => onPlayerKey(e.target.value)}
            className="h-12 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <option value="">Choisissez un joueur</option>
            {playerOptions.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {mode === "custom" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="relative block">
            <span className="absolute -top-2 left-3 bg-[var(--surface)] px-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:bg-zinc-900">
              Nom
            </span>
            <input
              value={customName}
              onChange={(e) => onCustomName(e.target.value.toUpperCase())}
              maxLength={24}
              placeholder=""
              autoComplete="off"
              className="h-12 w-full rounded-xl border border-zinc-800 bg-white px-3 pt-1 font-bold uppercase tracking-[0.2em] text-zinc-900 dark:border-zinc-500 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </label>
          <label className="relative block">
            <span className="absolute -top-2 left-3 bg-[var(--surface)] px-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:bg-zinc-900">
              Numéro
            </span>
            <input
              value={customNumber}
              inputMode="numeric"
              onChange={(e) => onCustomNumber(e.target.value.replace(/\D/g, "").slice(0, 2))}
              maxLength={2}
              className="h-12 w-full rounded-xl border border-zinc-800 bg-white px-3 pt-1 text-lg font-black tabular-nums tracking-wider text-zinc-900 dark:border-zinc-500 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </label>
        </div>
      ) : null}

      {mode ? (
        <button
          type="button"
          onClick={() => onModeChange(null)}
          className="mt-3 text-xs font-semibold text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline dark:hover:text-zinc-300"
        >
          Sans personnalisation
        </button>
      ) : null}

    </div>
  );
}
