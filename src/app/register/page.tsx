import { AuthShell } from "../../components/auth-shell";
import { resolveAuthVitrine } from "../../lib/auth-vitrine";
import { fetchSiteLayoutPublic } from "../../lib/site-api";
import { RegisterForm } from "./register-form";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const layout = await fetchSiteLayoutPublic();
  const sideImage = resolveAuthVitrine(layout.authVitrineImages, "register");

  return (
    <AuthShell
      title="Créer un compte"
      subtitle="Rejoignez la communauté Taraji Store."
      sideImage={sideImage}
    >
      <RegisterForm />
    </AuthShell>
  );
}
