"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminImageUpload } from "../../../components/admin-image-upload";
import { AdminConfirmDialog } from "../../../components/admin-confirm-dialog";
import { MatchEventLeaderboard } from "../../../components/match-event-leaderboard";
import {
  adminDelete,
  adminGet,
  adminPatch,
  adminPost,
} from "../../../lib/admin-api";
import {
  HOME_BLOCK_MATCH_EVENT,
  homeBlockLabel,
  normalizeHomeBlockOrder,
} from "../../../lib/home-block-order";
import type { SiteLayoutPayload } from "../../../lib/site-api";
import {
  matchEventPhaseLabel,
  type MatchEvent,
  type MatchEventLeaderRow,
} from "../../../lib/match-events-api";
import {
  AdminDeleteButton,
  AdminEditButton,
  IconEye,
  IconTrophy,
} from "../../../lib/admin-icons";
import {
  adminCard,
  adminIconButtonTrophy,
  adminIconButtonView,
  adminInputClassPlain,
  adminPageHeader,
  adminPageLead,
  adminPageTitle,
  adminSearchSection,
  adminSectionHint,
  adminSectionTitle,
  adminPrimaryButtonClass,
  adminFieldLabel,
  adminInputClass,
} from "../../../lib/admin-ui";

type FormOptions = { collections: { slug: string; name: string }[] };

const inputClass = adminInputClassPlain;

const fieldHintClass = "mb-1 text-xs text-zinc-500 dark:text-zinc-400";

function DatetimeField({
  hint,
  value,
  onChange,
}: {
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <p className={fieldHintClass}>{hint}</p>
      <input
        type="datetime-local"
        className={inputClass}
        aria-label={hint}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

const emptyForm = {
  name: "",
  opponent: "",
  competition: "",
  preMatchStartsAt: "",
  kickoffAt: "",
  postMatchEndsAt: "",
  pointsMultiplier: "2",
  prizeDescription: "",
  collectionSlug: "",
  bannerImageUrl: "",
  isActive: true,
  homeBannerIndex: "0",
};

function toLocalDatetime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDatetime(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString();
}

export default function AdminMatchEventsPage() {
  const [rows, setRows] = useState<MatchEvent[]>([]);
  const [formOptions, setFormOptions] = useState<FormOptions | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaderboardId, setLeaderboardId] = useState<string | null>(null);
  const [leaders, setLeaders] = useState<MatchEventLeaderRow[]>([]);
  const [leaderEvent, setLeaderEvent] = useState<MatchEvent | null>(null);
  const [listQuery, setListQuery] = useState("");
  const [deleteEventId, setDeleteEventId] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [homeBlockOrder, setHomeBlockOrder] = useState<string[]>([]);
  const [heroTitleById, setHeroTitleById] = useState<Map<string, string>>(new Map());

  const loadHomeOrder = useCallback(() => {
    void adminGet<SiteLayoutPayload>("/admin/site/layout")
      .then((layout) => {
        const heroes = layout.homeHeroSlides ?? [];
        const heroIds = heroes.map((s) => s.id);
        const order = normalizeHomeBlockOrder(layout.homeBlockOrder, heroIds);
        setHomeBlockOrder(order);
        setHeroTitleById(new Map(heroes.map((s) => [s.id, s.title || s.linkTarget])));
      })
      .catch(() => {
        setHomeBlockOrder([]);
        setHeroTitleById(new Map());
      });
  }, []);

  const load = useCallback(() => {
    void adminGet<MatchEvent[]>("/admin/match-events")
      .then(setRows)
      .catch(() => setRows([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    void adminGet<FormOptions>("/admin/match-events/form-options")
      .then(setFormOptions)
      .catch(() => setFormOptions({ collections: [] }));
    loadHomeOrder();
  }, [loadHomeOrder]);

  const collectionLabel = useMemo(() => {
    const m = new Map(
      (formOptions?.collections ?? []).map((c) => [c.slug, c.name]),
    );
    return (slug: string) => m.get(slug) ?? slug;
  }, [formOptions]);

  const filteredRows = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const blob = [
        row.name,
        row.opponent,
        row.competition ?? "",
        collectionLabel(row.collectionSlug),
        matchEventPhaseLabel(row.phase),
        `${row.pointsMultiplier}x`,
        row.isActive !== false ? "visible" : "masqué",
      ]
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
  }, [rows, listQuery, collectionLabel]);

  function resetForm() {
    const matchIdx = homeBlockOrder.indexOf(HOME_BLOCK_MATCH_EVENT);
    setForm({
      ...emptyForm,
      homeBannerIndex: String(matchIdx >= 0 ? matchIdx : 0),
    });
    setEditId(null);
    setErr(null);
  }

  function startEdit(row: MatchEvent) {
    const matchIdx = homeBlockOrder.indexOf(HOME_BLOCK_MATCH_EVENT);
    setEditId(row._id);
    setForm({
      name: row.name,
      opponent: row.opponent,
      competition: row.competition,
      preMatchStartsAt: toLocalDatetime(row.preMatchStartsAt),
      kickoffAt: toLocalDatetime(row.kickoffAt),
      postMatchEndsAt: toLocalDatetime(row.postMatchEndsAt),
      pointsMultiplier: String(row.pointsMultiplier),
      prizeDescription: row.prizeDescription,
      collectionSlug: row.collectionSlug,
      bannerImageUrl: row.bannerImageUrl,
      isActive: row.isActive,
      homeBannerIndex: String(matchIdx >= 0 ? matchIdx : 0),
    });
    setErr(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openLeaderboard(id: string) {
    setLeaderboardId(id);
    void adminGet<{ event: MatchEvent; leaders: MatchEventLeaderRow[] }>(
      `/admin/match-events/${id}/leaderboard?limit=50`,
    )
      .then((data) => {
        setLeaderEvent(data.event);
        setLeaders(data.leaders);
      })
      .catch(() => {
        setLeaderEvent(null);
        setLeaders([]);
      });
  }

  return (
    <div className="space-y-8">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Événements match</h1>
        <p className={adminPageLead}>
          Organisez un événement autour d&apos;un match : les clients connectés gagnent des
          points en achetant dans la collection liée (1 point par TND dépensé × multiplicateur).
          Le classement est visible sur la boutique.
        </p>
      </header>

      <form
        className={adminCard}
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim() || !form.opponent.trim() || !form.collectionSlug) {
            setErr("Nom, adversaire et collection sont obligatoires.");
            return;
          }
          if (!form.preMatchStartsAt || !form.kickoffAt || !form.postMatchEndsAt) {
            setErr("Renseignez les trois dates.");
            return;
          }
          setBusy(true);
          setErr(null);
          const body = {
            name: form.name.trim(),
            opponent: form.opponent.trim(),
            competition: form.competition.trim(),
            preMatchStartsAt: fromLocalDatetime(form.preMatchStartsAt),
            kickoffAt: fromLocalDatetime(form.kickoffAt),
            postMatchEndsAt: fromLocalDatetime(form.postMatchEndsAt),
            pointsMultiplier: Number(form.pointsMultiplier) || 1,
            prizeDescription: form.prizeDescription.trim(),
            collectionSlug: form.collectionSlug,
            bannerImageUrl: form.bannerImageUrl.trim(),
            isActive: form.isActive,
            homeBannerIndex: Number(form.homeBannerIndex) || 0,
          };
          const req = editId
            ? adminPatch<MatchEvent>(`/admin/match-events/${editId}`, body)
            : adminPost<MatchEvent>("/admin/match-events", body);
          void req
            .then(() => {
              resetForm();
              load();
              loadHomeOrder();
            })
            .catch((ex) =>
              setErr(ex instanceof Error ? ex.message : "Enregistrement impossible"),
            )
            .finally(() => setBusy(false));
        }}
      >
        <p className={adminSectionTitle}>
          {editId ? "Modifier l'événement" : "Nouvel événement"}
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <input
            className={`${inputClass} sm:col-span-2`}
            placeholder="Nom de l'événement — ex. Finale 2025"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
          <input
            className={inputClass}
            placeholder="Adversaire"
            value={form.opponent}
            onChange={(e) => setForm((f) => ({ ...f, opponent: e.target.value }))}
          />
          <input
            className={inputClass}
            placeholder="Compétition — ex. Coupe de Tunisie"
            value={form.competition}
            onChange={(e) => setForm((f) => ({ ...f, competition: e.target.value }))}
          />
          <DatetimeField
            hint="Début pré-match — jj/mm/aaaa, hh:mm"
            value={form.preMatchStartsAt}
            onChange={(v) => setForm((f) => ({ ...f, preMatchStartsAt: v }))}
          />
          <DatetimeField
            hint="Coup d'envoi — jj/mm/aaaa, hh:mm"
            value={form.kickoffAt}
            onChange={(v) => setForm((f) => ({ ...f, kickoffAt: v }))}
          />
          <DatetimeField
            hint="Fin post-match — jj/mm/aaaa, hh:mm"
            value={form.postMatchEndsAt}
            onChange={(v) => setForm((f) => ({ ...f, postMatchEndsAt: v }))}
          />
          <div>
            <p className={fieldHintClass}>Multiplicateur points — ex. 2</p>
            <input
              type="number"
              min={1}
              className={inputClass}
              placeholder="2"
              value={form.pointsMultiplier}
              onChange={(e) =>
                setForm((f) => ({ ...f, pointsMultiplier: e.target.value }))
              }
            />
          </div>
          <select
            className={inputClass}
            aria-label="Collection"
            value={form.collectionSlug}
            onChange={(e) =>
              setForm((f) => ({ ...f, collectionSlug: e.target.value }))
            }
          >
            <option value="">Collection liée aux points…</option>
            {(formOptions?.collections ?? []).map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <textarea
            rows={3}
            className={`${inputClass} sm:col-span-2`}
            placeholder="Description des lots — ex. Top 3 : maillot dédicacé + livraison offerte…"
            value={form.prizeDescription}
            onChange={(e) =>
              setForm((f) => ({ ...f, prizeDescription: e.target.value }))
            }
          />
          <div className="sm:col-span-2">
            <AdminImageUpload
              folder="match-events"
              label=""
              value={form.bannerImageUrl}
              onUploaded={(url) => setForm((f) => ({ ...f, bannerImageUrl: url }))}
            />
          </div>
          <div className="sm:col-span-2">
            <p className={fieldHintClass}>Position de la bannière sur l&apos;accueil</p>
            <select
              className={inputClass}
              aria-label="Position bannière accueil"
              value={form.homeBannerIndex}
              onChange={(e) =>
                setForm((f) => ({ ...f, homeBannerIndex: e.target.value }))
              }
            >
              {(homeBlockOrder.length > 0 ? homeBlockOrder : [HOME_BLOCK_MATCH_EVENT]).map(
                (_, index) => (
                  <option key={`pos-${index}`} value={String(index)}>
                    {index + 1}.{" "}
                    {index === 0
                      ? "Tout en haut"
                      : `Après « ${homeBlockLabel(homeBlockOrder[index - 1] ?? "", heroTitleById)} »`}
                  </option>
                ),
              )}
              <option value={String(homeBlockOrder.length > 0 ? homeBlockOrder.length : 1)}>
                {(homeBlockOrder.length > 0 ? homeBlockOrder.length : 1) + 1}. Tout en bas
              </option>
            </select>
            <p className="mt-1 text-[11px] text-zinc-500">
              L&apos;ordre global se règle aussi dans Admin → Accueil &amp; menu.
            </p>
          </div>
          <label className="flex items-center gap-2 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            <span className="text-sm text-zinc-700 dark:text-zinc-300">
              Visible sur la boutique
            </span>
          </label>
        </div>

        {err ? <p className="mt-3 text-sm text-red-600">{err}</p> : null}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={busy}
            className={`${adminPrimaryButtonClass} disabled:opacity-50`}
          >
            {editId ? "Enregistrer" : "Créer l'événement"}
          </button>
          {editId ? (
            <button
              type="button"
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm text-zinc-700"
              onClick={resetForm}
            >
              Annuler
            </button>
          ) : null}
        </div>
      </form>

      <section>
        <h2 className={`mb-3 ${adminSectionTitle}`}>Événements enregistrés</h2>
        <p className={adminSectionHint}>
          Matchs actifs ou passés liés à une collection boutique. Modifiez, consultez le classement ou
          ouvrez la page client.
        </p>
        <div className={`mb-4 ${adminSearchSection}`}>
          <label className="block">
            <span className={adminFieldLabel}>Rechercher un événement</span>
            <input
              className={adminInputClass}
              placeholder="Nom, adversaire, collection…"
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
            />
          </label>
        </div>
        <div className="max-h-[min(65vh,28rem)] min-h-0 overflow-y-auto overflow-x-auto overscroll-contain rounded-xl border border-zinc-200 bg-white [scrollbar-gutter:stable] dark:border-zinc-700 dark:bg-zinc-900/40">
          <table className="w-full min-w-[720px] border-collapse text-left text-[12px]">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-bold uppercase tracking-wide text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-400">
              <tr>
                <th className="px-2 py-2">Événement</th>
                <th className="px-2 py-2">Adversaire</th>
                <th className="px-2 py-2">Collection</th>
                <th className="px-2 py-2">Phase</th>
                <th className="px-2 py-2 text-right">Points</th>
                <th className="px-2 py-2 text-center">Visible</th>
                <th className="w-32 px-1 py-2 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-zinc-500">
                    {rows.length === 0
                      ? "Aucun événement pour le moment."
                      : "Aucun résultat pour cette recherche."}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row._id}
                    className="border-t border-zinc-100 hover:bg-zinc-50/80 dark:border-zinc-800 dark:hover:bg-zinc-800/40"
                  >
                    <td className="max-w-[180px] truncate px-2 py-1.5 font-medium text-zinc-900 dark:text-white">
                      {row.name}
                    </td>
                    <td className="max-w-[160px] truncate px-2 py-1.5 text-zinc-600 dark:text-zinc-400">
                      {row.opponent}
                      {row.competition ? ` (${row.competition})` : ""}
                    </td>
                    <td className="max-w-[140px] truncate px-2 py-1.5 text-zinc-600 dark:text-zinc-400">
                      {collectionLabel(row.collectionSlug)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-zinc-600 dark:text-zinc-400">
                      {matchEventPhaseLabel(row.phase)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
                      {row.pointsMultiplier}x
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          row.isActive !== false
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {row.isActive !== false ? "Oui" : "Non"}
                      </span>
                    </td>
                    <td className="px-1 py-1">
                      <div className="flex items-center justify-center gap-0.5">
                        <AdminEditButton onClick={() => startEdit(row)} />
                        <button
                          type="button"
                          title="Classement"
                          className={adminIconButtonTrophy}
                          onClick={() => openLeaderboard(row._id)}
                        >
                          <IconTrophy />
                        </button>
                        <Link
                          href={`/evenements-match/${row._id}`}
                          target="_blank"
                          title="Voir boutique"
                          className={adminIconButtonView}
                        >
                          <IconEye />
                        </Link>
                        <AdminDeleteButton onClick={() => setDeleteEventId(row._id)} />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {leaderboardId && leaderEvent ? (
        <section className={adminCard}>
          <div className="flex items-center justify-between gap-4">
            <p className={adminSectionTitle}>
              Classement — {leaderEvent.name}
            </p>
            <button
              type="button"
              className="text-xs text-zinc-500 underline"
              onClick={() => {
                setLeaderboardId(null);
                setLeaderEvent(null);
                setLeaders([]);
              }}
            >
              Fermer
            </button>
          </div>
          <div className="mt-4">
            <MatchEventLeaderboard leaders={leaders} variant="light" />
          </div>
        </section>
      ) : null}

      <AdminConfirmDialog
        open={Boolean(deleteEventId)}
        title="Supprimer cet événement ?"
        description="La boutique match et les données associées seront retirées du site."
        busy={deleteBusy}
        onCancel={() => setDeleteEventId(null)}
        onConfirm={() => {
          if (!deleteEventId) return;
          setDeleteBusy(true);
          void adminDelete(`/admin/match-events/${deleteEventId}`)
            .then(() => {
              setDeleteEventId(null);
              load();
            })
            .catch(() => setErr("Suppression impossible."))
            .finally(() => setDeleteBusy(false));
        }}
      />
    </div>
  );
}
