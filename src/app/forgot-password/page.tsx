import { ForgotPasswordForm } from "./forgot-password-form";
import { resolveAuthVitrine } from "../../lib/auth-vitrine";
import { fetchSiteLayoutPublic } from "../../lib/site-api";

export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const layout = await fetchSiteLayoutPublic();
  const sideImage = resolveAuthVitrine(layout.authVitrineImages, "forgotPassword");
  return <ForgotPasswordForm sideImage={sideImage} />;
}
