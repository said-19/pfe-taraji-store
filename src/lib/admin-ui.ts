/**
 * Styles communs pour les écrans d’administration (titres, aides, cartes).
 * Alignés sur la barre latérale admin : text-sm, or #9a7328, champs uniformes.
 */

import { tarajiCtaClass, tarajiCtaOutlineClass } from "./taraji-cta";

/** Bloc titre + texte d’intro : pleine largeur du conteneur admin, espacement vertical uniforme. */
export const adminPageHeader = "w-full space-y-2";

/** Titre de page (h1) — ex. « Collections », « Utilisateurs ». */
export const adminPageTitle =
  "text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white";

/** Paragraphe d’introduction sous le titre de page. */
export const adminPageLead =
  "text-sm leading-relaxed text-zinc-600 dark:text-zinc-400";

/** Titre de section (h2) — or, uppercase, comme les entrées du menu latéral. */
export const adminSectionTitle =
  "text-xs font-semibold uppercase tracking-[0.12em] text-[#9a7328] dark:text-[#c4a24a]";

/** Sous-titre dans une section (ex. « Panier », « Codes promo »). */
export const adminBlockTitle =
  "text-sm font-semibold text-zinc-800 dark:text-zinc-200";

/** Texte d’aide sous un titre ou un champ. */
export const adminSectionHint =
  "mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400";

/** Libellé de champ (input, select, textarea). */
export const adminFieldLabel =
  "text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400";

/** Carte / panneau blanc avec bordure. */
export const adminCard =
  "rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40";

/** Bloc recherche (carte compacte). */
export const adminSearchSection =
  "rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40";

/** Champ texte, select, etc. */
export const adminInputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 placeholder:text-zinc-500 focus:border-[#d4af37]/60 focus:outline-none focus:ring-2 focus:ring-[#d4af37]/25 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100";

/** Même style sans marge supérieure (grilles de formulaire). */
export const adminInputClassPlain = adminInputClass.replace("mt-1 ", "");

/** Zone de texte multiligne. */
export const adminTextareaClass = `${adminInputClass} resize-y`;

/** Bouton d’action principal admin (identique au CTA boutique). */
export const adminPrimaryButtonClass = tarajiCtaClass("md");

/** Bouton d’action principal admin — taille compacte. */
export const adminPrimaryButtonClassSm = tarajiCtaClass("sm");

/** Bouton secondaire admin (+ catégorie, actions légères). */
export const adminOutlineButtonClass = tarajiCtaOutlineClass;

/** Annuler — modale de confirmation (aligné design admin). */
export const adminModalCancelButtonClass =
  "rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 transition hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";

/** Supprimer — modale de confirmation danger. */
export const adminModalDangerButtonClass =
  "rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50";

/** Bouton icône — base. */
export const adminIconButtonBase =
  "inline-flex items-center justify-center rounded-md p-1.5 transition disabled:opacity-50";

export const adminIconButtonEdit = `${adminIconButtonBase} text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-700`;

export const adminIconButtonDelete = `${adminIconButtonBase} text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40`;

export const adminIconButtonView = `${adminIconButtonBase} text-zinc-600 hover:bg-amber-100 hover:text-amber-900 dark:text-zinc-400 dark:hover:bg-amber-900/30 dark:hover:text-amber-200`;

export const adminIconButtonTrophy = `${adminIconButtonBase} text-amber-700 hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-900/30`;
