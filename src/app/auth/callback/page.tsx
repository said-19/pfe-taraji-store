"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "../../../contexts/auth-context";

function Inner() {
  const router = useRouter();
  const params = useSearchParams();
  const { refreshUser } = useAuth();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setErr("Jeton manquant.");
      return;
    }
    window.localStorage.setItem("taraji_access_token", decodeURIComponent(token));
    void (async () => {
      try {
        await refreshUser();
        router.replace("/");
      } catch {
        setErr("Session invalide.");
      }
    })();
  }, [params, refreshUser, router]);

  if (err) {
    return <p className="p-8 text-center text-red-600">{err}</p>;
  }
  return <p className="p-8 text-center text-zinc-500">Connexion…</p>;
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center">Chargement…</p>}>
      <Inner />
    </Suspense>
  );
}
