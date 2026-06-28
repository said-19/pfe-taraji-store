"use client";

import { useState } from "react";
import { submitSiteNewsletter } from "../lib/site-api";

type Props = {
  title: string;
  consentText: string;
};

export function FooterNewsletter({ title, consentText }: Props) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "ok" | "err">("idle");
  const [errDetail, setErrDetail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) {
      setStatus("err");
      setErrDetail("Cochez la case d’acceptation pour vous inscrire.");
      return;
    }
    setLoading(true);
    setStatus("idle");
    setErrDetail(null);
    try {
      await submitSiteNewsletter({ email: email.trim(), consent: true });
      setStatus("ok");
      setEmail("");
      setConsent(false);
    } catch (err) {
      setStatus("err");
      setErrDetail(err instanceof Error ? err.message : "Inscription impossible pour le moment.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-transparent">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-100">Découvrez les dernières nouveautés</p>
      <h3 className="mt-2 text-sm font-semibold text-[#f5a623] md:text-base">{title}</h3>
      <form onSubmit={(e) => void onSubmit(e)} className="mt-4">
        <label className="flex items-center border-b border-white/20 pb-1.5">
          <span className="sr-only">E-mail</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="E-mail"
            className="min-w-0 flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-500 outline-none"
          />
          <button
            type="submit"
            disabled={loading || !consent}
            className="shrink-0 p-1.5 text-zinc-100 transition hover:text-white disabled:opacity-40"
            aria-label="S&apos;inscrire à la newsletter"
          >
            <span className="text-lg leading-none">→</span>
          </button>
        </label>
        <label className="mt-3 flex cursor-pointer gap-2 text-left">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-zinc-400/70 bg-transparent text-zinc-100 focus:ring-zinc-300"
          />
          <span className="text-[10px] leading-snug text-zinc-400 md:text-[11px]">
            {consentText.split("\n").map((line, i) => (
              <span key={i} className="mb-1.5 block last:mb-0">
                {line}
              </span>
            ))}
          </span>
        </label>
        {status === "ok" ? (
          <p className="mt-3 text-[11px] font-medium text-emerald-400/90">
            Merci — vous recevrez nos actualités Taraji Store.
          </p>
        ) : null}
        {status === "err" ? (
          <p className="mt-3 text-[11px] text-red-400" role="alert">
            {errDetail ?? "Inscription impossible pour le moment."}
          </p>
        ) : null}
      </form>
    </div>
  );
}
