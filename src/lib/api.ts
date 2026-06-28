/**
 * Navigateur → `/api/...` (rewrite) → Nest. SSR → `BACKEND_INTERNAL_URL`.
 */

export const getApiBaseUrl = (): string => {
  if (typeof window !== "undefined") {
    return "/api";
  }
  return (
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001"
  );
};

function parseErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const message = (data as { message?: unknown }).message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) {
    return message
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "constraints" in item) {
          const c = (item as { constraints?: Record<string, string> }).constraints;
          return c ? Object.values(c).join(", ") : "";
        }
        return String(item);
      })
      .filter(Boolean)
      .join(" ");
  }
  return fallback;
}

export type RoleType = "CLIENT" | "ADMIN";

export type AuthUser = {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  role: RoleType;
  emailVerified: boolean;
  avatarUrl?: string;
};

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token: tokenOverride, ...init } = options;
  const headers = new Headers(init.headers);
  if (
    !headers.has("Content-Type") &&
    init.method !== "GET" &&
    init.body &&
    !(init.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }
  const token =
    tokenOverride !== undefined
      ? tokenOverride
      : typeof window !== "undefined"
        ? window.localStorage.getItem("taraji_access_token")
        : null;
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const url = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers,
      ...(typeof window === "undefined" ? { cache: "no-store" as RequestCache } : {}),
    });
  } catch (e) {
    throw new Error(
      `Réseau : impossible d’appeler ${url}. ` +
        (e instanceof Error ? e.message : String(e)),
    );
  }

  let text: string;
  try {
    text = await res.text();
  } catch {
    throw new Error("Corps de réponse illisible.");
  }

  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      throw new Error(text.slice(0, 200) || res.statusText || "Réponse non JSON.");
    }
  }

  if (!res.ok) {
    throw new Error(parseErrorMessage(data, res.statusText || "Une erreur est survenue."));
  }
  return data as T;
}

export const authApi = {
  register: (body: {
    firstName?: string;
    lastName?: string;
    email: string;
    password: string;
  }) =>
    apiFetch<{ message: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        firstName: body.firstName,
        lastName: body.lastName,
        email: body.email,
        password: body.password,
      }),
      token: null,
    }),

  login: (body: { email: string; password: string }) =>
    apiFetch<{ access_token: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: body.email, password: body.password }),
      token: null,
    }),

  me: (token: string) => apiFetch<AuthUser>("/auth/me", { method: "GET", token }),

  patchMe: (body: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    currentPassword?: string;
    newPassword?: string;
  }) =>
    apiFetch<AuthUser>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  logout: () => apiFetch<{ message: string }>("/auth/logout", { method: "POST" }),

  forgotPassword: (email: string) =>
    apiFetch<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
      token: null,
    }),

  resetPassword: (body: { token: string; newPassword: string }) =>
    apiFetch<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token: body.token, newPassword: body.newPassword }),
      token: null,
    }),

  /** URL absolue du backend si NEXT_PUBLIC_AUTH_BACKEND_URL est défini (évite le proxy si besoin). */
  googleUrl: () => {
    if (typeof window !== "undefined") {
      const pub = process.env.NEXT_PUBLIC_AUTH_BACKEND_URL?.replace(/\/$/, "");
      if (pub) return `${pub}/auth/google`;
    }
    return `${getApiBaseUrl()}/auth/google`;
  },

  oauthConfig: () =>
    apiFetch<{
      googleOAuthReady: boolean;
      backendPublicUrl?: string;
      googleCallbackUrl?: string;
    }>("/auth/oauth-config", { method: "GET", token: null }),
};
