import { ResetPasswordPageClient } from "./reset-password-client";
import { resolveAuthVitrine } from "../../lib/auth-vitrine";
import { fetchSiteLayoutPublic } from "../../lib/site-api";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const layout = await fetchSiteLayoutPublic();
  const sideImage = resolveAuthVitrine(layout.authVitrineImages, "resetPassword");
  return <ResetPasswordPageClient sideImage={sideImage} />;
}
