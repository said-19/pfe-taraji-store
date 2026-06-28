"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell } from "../../components/auth-shell";
import { authApi } from "../../lib/api";
import { tarajiCtaClass } from "../../lib/taraji-cta";

type Props = { sideImage: string };

function ResetPasswordFormInner({ sideImage }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setErr("Lien invalide.");
      return;
    }
    setErr(null);
    setLoading(true);
    try {
      await authApi.resetPassword({ token, newPassword: password });
      router.replace("/login");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Nouveau mot de passe" sideImage={sideImage}>
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Nouveau mot de passe"
          className="w-full rounded-xl border border-zinc-300 px-4 py-3 dark:border-zinc-600 dark:bg-zinc-900"
        />
        {err ? <p className="text-sm text-red-600">{err}</p> : null}
        <button
          type="submit"
          disabled={loading}
          className={tarajiCtaClass("md", { fullWidth: true })}
        >
          Mettre à jour
        </button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="underline">
          Connexion
        </Link>
      </p>
    </AuthShell>
  );
}

export function ResetPasswordPageClient({ sideImage }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Chargement…</p>}>
      <ResetPasswordFormInner sideImage={sideImage} />
    </Suspense>
  );
}
