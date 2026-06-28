export function slugifyAsciiPathKey(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

export function normalizePathKey(path: string): string {
  return path.normalize('NFC').trim();
}

export function slugToSegment(slug: string): string {
  const parts = slug.split('/').filter(Boolean);
  const last = parts[parts.length - 1];
  return last ? slugifyAsciiPathKey(last) : slugifyAsciiPathKey(slug);
}
