import type { AuthVitrineImages } from "./site-api";

export type AuthVitrineKey = keyof AuthVitrineImages;

export const AUTH_VITRINE_DEFAULTS: Record<AuthVitrineKey, string> = {
  login: "/vitrine/slide-3.png",
  register: "/vitrine/slide-4.png",
  forgotPassword: "/vitrine/slide-1.png",
  resetPassword: "/vitrine/slide-5.png",
};

export function resolveAuthVitrine(
  images: AuthVitrineImages | undefined,
  key: AuthVitrineKey,
): string {
  const url = images?.[key]?.trim();
  return url || AUTH_VITRINE_DEFAULTS[key];
}
