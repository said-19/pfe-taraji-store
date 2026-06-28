"use client";

import { useState } from "react";
import { adminPost } from "../../../lib/admin-api";
import {
  adminFieldLabel,
  adminInputClass,
  adminPageHeader,
  adminPageTitle,
  adminPrimaryButtonClass,
  adminTextareaClass,
} from "../../../lib/admin-ui";

type Segment = "abandoned_cart" | "wishlist_fan" | "vip_buyer";
type TargetMode = "all" | "segment" | "single";

export default function AdminNotificationsPage() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [specificEmail, setSpecificEmail] = useState("");
  const [targetType, setTargetType] = useState<TargetMode>("all");
  const [segments, setSegments] = useState<Set<Segment>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);

  function toggleSegment(seg: Segment) {
    setSegments((prev) => {
      const next = new Set(prev);
      if (next.has(seg)) next.delete(seg);
      else next.add(seg);
      return next;
    });
  }

  return (
    <div className="w-full space-y-4">
      <header className={adminPageHeader}>
        <h1 className={adminPageTitle}>Notifications clients</h1>
      </header>
      <label className="block">
        <span className={adminFieldLabel}>Objet du mail / notification</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex. Nouveautés Taraji Store"
          className={adminInputClass}
        />
      </label>
      <label className="block">
        <span className={adminFieldLabel}>Contenu du mail / notification</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Message envoyé aux clients…"
          rows={4}
          className={adminTextareaClass}
        />
      </label>
      <fieldset className="space-y-3 rounded-lg border border-zinc-200 bg-white p-3">
        <legend className="px-1 text-xs font-semibold uppercase text-zinc-400">Ciblage</legend>
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input
            type="radio"
            checked={targetType === "all"}
            onChange={() => setTargetType("all")}
          />
          Tous les clients
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input
            type="radio"
            checked={targetType === "segment"}
            onChange={() => setTargetType("segment")}
          />
          Cible specifique
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input
            type="radio"
            checked={targetType === "single"}
            onChange={() => setTargetType("single")}
          />
          Un client ciblé (e-mail)
        </label>
        {targetType === "segment" ? (
          <div className="space-y-2 border-l border-zinc-200 pl-3 text-xs text-zinc-600">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={segments.has("abandoned_cart")}
                onChange={() => toggleSegment("abandoned_cart")}
              />
              Panier abandonne
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={segments.has("wishlist_fan")}
                onChange={() => toggleSegment("wishlist_fan")}
              />
              Fans de produits (liste de souhaits)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={segments.has("vip_buyer")}
                onChange={() => toggleSegment("vip_buyer")}
              />
              Gros acheteurs (VIP)
            </label>
          </div>
        ) : null}
        {targetType === "single" ? (
          <div className="space-y-2 border-l border-zinc-200 pl-3 text-xs text-zinc-600">
            <input
              value={specificEmail}
              onChange={(e) => setSpecificEmail(e.target.value)}
              type="email"
              placeholder="client@exemple.com"
              className={adminInputClass}
            />
          </div>
        ) : null}
      </fieldset>
      {msg ? <p className="text-sm text-emerald-400">{msg}</p> : null}
      <button
        type="button"
        onClick={() => {
          if (targetType === "segment" && segments.size === 0) {
            setMsg("Choisissez au moins un segment.");
            return;
          }
          if (targetType === "single" && !specificEmail.trim()) {
            setMsg("Saisissez une adresse e-mail cible.");
            return;
          }
          void adminPost("/admin/notifications", {
            title,
            body,
            targetType,
            targetSegments: [...segments],
            targetEmail: targetType === "single" ? specificEmail.trim() : undefined,
          }).then(() => {
            setMsg(targetType === "single" ? "E-mail ciblé envoyé." : "Publié.");
            setTitle("");
            setBody("");
            setTargetType("all");
            setSegments(new Set());
            setSpecificEmail("");
          });
        }}
        className={adminPrimaryButtonClass}
      >
        Envoyer
      </button>
    </div>
  );
}
