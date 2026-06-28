import { apiFetch } from "./api";

export async function adminGet<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: "GET", cache: "no-store" });
}

export async function adminPost<T>(path: string, body?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: "POST",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export async function adminPut<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function adminPatch<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function adminDelete<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: "DELETE" });
}

export async function adminDeleteQuery<T>(
  path: string,
  query: Record<string, string>,
): Promise<T> {
  const qs = new URLSearchParams(query).toString();
  const p = path.includes("?") ? `${path}&${qs}` : `${path}?${qs}`;
  return apiFetch<T>(p, { method: "DELETE" });
}

export async function adminUploadImage(
  file: File,
  folder: "collections" | "boutiques" | "home" | "product-images" | "match-events",
): Promise<{ url: string }> {
  const fd = new FormData();
  fd.append("file", file);
  return apiFetch<{ url: string }>(`/admin/upload/image/${folder}`, {
    method: "POST",
    body: fd,
  });
}
