"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/auth-context";
import { authApi } from "../../lib/api";
import { tarajiCtaClass } from "../../lib/taraji-cta";

const inputClass =
  "mt-1 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-zinc-900 shadow-sm outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50";

export function RegisterForm() {
  const { register } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleReady, setGoogleReady] = useState<boolean | null>(null);

  useEffect(() => {
    void authApi
      .oauthConfig()
      .then((c) => setGoogleReady(c.googleOAuthReady))
      .catch(() => setGoogleReady(false));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await register({ firstName, lastName, email, password });
      setDone(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l’inscription.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
        {done}{" "}
        <Link href="/login" className="font-semibold underline">
          Connexion
        </Link>
      </p>
    );
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="firstName" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Prénom
          </label>
          <input
            id="firstName"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="lastName" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Nom
          </label>
          <input
            id="lastName"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          E-mail
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Mot de passe (8 caractères min.)
        </label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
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
        {submitting ? "Envoi…" : "S’inscrire"}
      </button>
      {googleReady === true ? (
        <a
          href={authApi.googleUrl()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white py-3 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
        >
          S&apos;inscrire avec Google
        </a>
      ) : null}
      <p className="text-center text-sm text-zinc-600">
        Déjà inscrit ?{" "}
        <Link href="/login" className="font-semibold text-red-700 underline">
          Connexion
        </Link>
      </p>
    </form>
  );
}
