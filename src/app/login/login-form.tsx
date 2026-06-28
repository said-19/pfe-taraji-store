"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/auth-context";
import { authApi } from "../../lib/api";
import { tarajiCtaClass } from "../../lib/taraji-cta";

const inputClass =
  "mt-1 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-zinc-900 shadow-sm outline-none ring-red-600/0 transition focus:border-red-600 focus:ring-4 focus:ring-red-600/15 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleReady, setGoogleReady] = useState<boolean | null>(null);

  useEffect(() => {
    void authApi
      .oauthConfig()
      .then((c) => setGoogleReady(c.googleOAuthReady))
      .catch(() => setGoogleReady(false));
  }, []);

  const verified = searchParams.get("verified");
  const verifiedOk = verified === "1";
  const verifiedBad = verified === "0";
  const oauthErr = searchParams.get("oauth") === "error";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      const next = searchParams.get("redirect");
      router.push(next?.startsWith("/") ? next : "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de la connexion.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {verifiedOk ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
          Votre adresse e-mail est confirmée. Vous pouvez vous connecter.
        </p>
      ) : null}
      {verifiedBad ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Le lien de confirmation est invalide ou expiré.
        </p>
      ) : null}
      {oauthErr ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          La connexion Google a échoué. Vérifiez la configuration (identifiants Google, URL de callback sur le
          backend) ou réessayez.
        </p>
      ) : null}

      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="email" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            E-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="password" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Mot de passe
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </div>
        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={submitting}
          className={tarajiCtaClass("md", { fullWidth: true })}
        >
          {submitting ? "Connexion…" : "Se connecter"}
        </button>
      </form>

      {googleReady === true ? (
        <a
          href={authApi.googleUrl()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white py-3 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
        >
          Continuer avec Google
        </a>
      ) : null}

      <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
        Pas encore de compte ?{" "}
        <Link href="/register" className="font-semibold text-red-700 hover:underline dark:text-red-400">
          S&apos;inscrire
        </Link>
      </p>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="text-zinc-600 hover:text-red-700 dark:text-zinc-400">
          Mot de passe oublié ?
        </Link>
      </p>
    </div>
  );
}
