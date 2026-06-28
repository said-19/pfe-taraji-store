"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "../../components/auth-shell";
import { authApi } from "../../lib/api";
import { tarajiCtaClass } from "../../lib/taraji-cta";

type Props = { sideImage: string };

export function ForgotPasswordForm({ sideImage }: Props) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const r = await authApi.forgotPassword(email);
      setMsg(r.message);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Mot de passe oublié"
      subtitle="Nous vous enverrons un lien par e-mail."
      sideImage={sideImage}
    >
      {msg ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm">{msg}</p>
      ) : (
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="E-mail"
            className="w-full rounded-xl border border-zinc-300 px-4 py-3 dark:border-zinc-600 dark:bg-zinc-900"
          />
          {err ? <p className="text-sm text-red-600">{err}</p> : null}
          <button
            type="submit"
            disabled={loading}
            className={tarajiCtaClass("md", { fullWidth: true })}
          >
            Envoyer
          </button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="underline">
          Retour connexion
        </Link>
      </p>
    </AuthShell>
  );
}
