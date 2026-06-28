import { Suspense } from "react";
import { AuthShell } from "../../components/auth-shell";
import { resolveAuthVitrine } from "../../lib/auth-vitrine";
import { fetchSiteLayoutPublic } from "../../lib/site-api";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const layout = await fetchSiteLayoutPublic();
  const sideImage = resolveAuthVitrine(layout.authVitrineImages, "login");

  return (
    <AuthShell title="Connexion" subtitle="" sideImage={sideImage}>
      <Suspense
        fallback={<p className="text-sm text-zinc-500">Chargement du formulaire…</p>}
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
