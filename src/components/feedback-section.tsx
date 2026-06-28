"use client";

import { tarajiCtaClass } from "../lib/taraji-cta";

import { useState } from "react";
import { submitSiteFeedback } from "../lib/site-api";

export function FeedbackSection() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "ok" | "err">("idle");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus("idle");
    try {
      await submitSiteFeedback({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        message: message.trim(),
      });
      setStatus("ok");
      setFullName("");
      setPhone("");
      setEmail("");
      setMessage("");
    } catch {
      setStatus("err");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-black py-14 md:py-16">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:grid-cols-2 md:items-start md:gap-16">
        <div>
          <span className="inline-block h-1 w-12 rounded-full bg-[#b91c1c]" aria-hidden />
          <h2 className="mt-3 text-2xl font-bold text-zinc-100 md:text-3xl">Votre avis compte</h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            Une suggestion ou une expérience d&apos;achat ? Indiquez vos coordonnées complètes pour que
            nous puissions vous répondre si besoin.
          </p>
        </div>
        <form
          onSubmit={(e) => void onSubmit(e)}
          className="rounded-2xl border border-white/10 bg-zinc-950 p-6 shadow-lg shadow-black/30 md:p-8"
        >
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-400">Nom complet</span>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-zinc-100 outline-none ring-[#d4af37]/0 transition focus:border-[#d4af37]/50 focus:ring-2 focus:ring-[#d4af37]/20"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-xs font-semibold uppercase text-zinc-400">Téléphone</span>
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-zinc-100 outline-none focus:border-[#d4af37]/50 focus:ring-2 focus:ring-[#d4af37]/20"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-xs font-semibold uppercase text-zinc-400">E-mail</span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-zinc-100 outline-none focus:border-[#d4af37]/50 focus:ring-2 focus:ring-[#d4af37]/20"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-xs font-semibold uppercase text-zinc-400">Message</span>
            <textarea
              required
              minLength={8}
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1 w-full resize-y rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-zinc-100 outline-none focus:border-[#d4af37]/50 focus:ring-2 focus:ring-[#d4af37]/20"
              placeholder="Décrivez votre retour…"
            />
          </label>
          {status === "ok" ? (
            <p className="mt-4 text-sm font-medium text-emerald-600">Merci ! Votre message a bien été envoyé.</p>
          ) : null}
          {status === "err" ? (
            <p className="mt-4 text-sm text-red-600">Envoi impossible. Réessayez plus tard.</p>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            className={`mt-6 ${tarajiCtaClass("md", { fullWidth: true })}`}
          >
            {loading ? "Envoi…" : "Envoyer"}
          </button>
        </form>
      </div>
    </section>
  );
}
