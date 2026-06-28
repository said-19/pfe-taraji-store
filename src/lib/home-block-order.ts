export const HOME_BLOCK_CAROUSEL = "carousel";
export const HOME_BLOCK_MATCH_EVENT = "match_event";

export function heroHomeBlockId(slideId: string): string {
  return `hero:${slideId}`;
}

export function isHeroHomeBlockId(id: string): boolean {
  return id.startsWith("hero:");
}

export function defaultHomeBlockOrder(heroSlideIds: string[]): string[] {
  return [
    HOME_BLOCK_MATCH_EVENT,
    HOME_BLOCK_CAROUSEL,
    ...heroSlideIds.map(heroHomeBlockId),
  ];
}

export function normalizeHomeBlockOrder(
  order: string[] | undefined,
  heroSlideIds: string[],
): string[] {
  const heroes = heroSlideIds.map(heroHomeBlockId);
  const known = new Set([HOME_BLOCK_CAROUSEL, HOME_BLOCK_MATCH_EVENT, ...heroes]);

  const cleaned: string[] = [];
  const seen = new Set<string>();

  if (Array.isArray(order)) {
    for (const raw of order) {
      const id = String(raw ?? "").trim();
      if (!id || !known.has(id) || seen.has(id)) continue;
      seen.add(id);
      cleaned.push(id);
    }
  }

  if (!seen.has(HOME_BLOCK_MATCH_EVENT)) {
    cleaned.unshift(HOME_BLOCK_MATCH_EVENT);
    seen.add(HOME_BLOCK_MATCH_EVENT);
  }
  if (!seen.has(HOME_BLOCK_CAROUSEL)) {
    const mi = cleaned.indexOf(HOME_BLOCK_MATCH_EVENT);
    cleaned.splice(mi >= 0 ? mi + 1 : 0, 0, HOME_BLOCK_CAROUSEL);
    seen.add(HOME_BLOCK_CAROUSEL);
  }
  for (const h of heroes) {
    if (!seen.has(h)) {
      cleaned.push(h);
      seen.add(h);
    }
  }

  return cleaned;
}

export function syncHeroOrderInHomeBlocks(
  homeBlockOrder: string[],
  heroSlideIds: string[],
): string[] {
  const normalized = normalizeHomeBlockOrder(homeBlockOrder, heroSlideIds);
  const heroes = heroSlideIds.map(heroHomeBlockId);
  const firstHeroIdx = normalized.findIndex(isHeroHomeBlockId);
  if (firstHeroIdx < 0) {
    return [...normalized.filter((id) => !isHeroHomeBlockId(id)), ...heroes];
  }
  const before = normalized.slice(0, firstHeroIdx).filter((id) => !isHeroHomeBlockId(id));
  const after = normalized.slice(firstHeroIdx).filter((id) => !isHeroHomeBlockId(id));
  return [...before, ...heroes, ...after];
}

export function placeHomeBlockAt(
  order: string[],
  blockId: string,
  index: number,
  heroSlideIds: string[],
): string[] {
  const normalized = normalizeHomeBlockOrder(order, heroSlideIds);
  const without = normalized.filter((id) => id !== blockId);
  const clamped = Math.max(0, Math.min(index, without.length));
  without.splice(clamped, 0, blockId);
  return without;
}

export function removeHomeBlock(
  order: string[],
  blockId: string,
  heroSlideIds: string[],
): string[] {
  return normalizeHomeBlockOrder(
    order.filter((id) => id !== blockId),
    heroSlideIds,
  );
}

export function homeBlockLabel(
  blockId: string,
  heroTitleById: Map<string, string>,
): string {
  if (blockId === HOME_BLOCK_CAROUSEL) return "Carrousel ambiance";
  if (blockId === HOME_BLOCK_MATCH_EVENT) return "Bannière événement match";
  if (isHeroHomeBlockId(blockId)) {
    const id = blockId.slice(5);
    const title = heroTitleById.get(id)?.trim();
    return title ? `Bannière — ${title}` : "Bannière section";
  }
  return blockId;
}
