/**
 * Client IA — navigateur : `/api/ia/*` → Flask.
 * SSR : `AI_SERVICE_URL` directement.
 */

export type AiProductCard = {
  sku: string;
  title: string;
  pathSlug: string;
  price: number;
  currency: string;
  mainCategory: string;
  subCategory: string;
  imageUrl?: string;
  tags: string[];
  colors?: string[];
  sizes?: string[];
  stock?: number;
  relevance_score?: number;
  score?: number;
  reason?: string;
  below_threshold?: boolean;
};

export type AiCouponCode = {
  code: string;
  discountTnd?: number;
  discountPercent?: number;
  targetSkus?: string[];
  targetMainCategories?: string[];
  targetSubCategories?: string[];
};

export type AiCatalogPromotion = {
  scope?: string;
  sku?: string;
  subCategoryKey?: string;
  collectionSlug?: string;
  label?: string;
  percentOff?: number;
  fixedOff?: number;
};

export type AiPromotionsPayload = {
  catalog_promotions?: AiCatalogPromotion[];
  coupon_codes?: AiCouponCode[];
  cart_goal?: {
    enabled?: boolean;
    type?: string;
    targetTnd?: number;
    rewardLabel?: string;
    rewardValue?: string;
  };
};

export type ChatResponse = {
  reply: string;
  intro?: string;
  products: AiProductCard[];
  sources?: {
    sku: string;
    score: number;
    title: string;
    below_threshold?: boolean;
  }[];
  intent?: string;
  mode?: string;
  order?: { orderNumber: string; status: string; statusLabel?: string } | null;
  personalized?: boolean;
  promotions?: AiPromotionsPayload;
  ollama_available: boolean;
  min_score_applied?: number;
  used_fallback?: boolean;
  query_expanded?: string;
  detected_category?: string | null;
};

export type IaChatOptions = {
  history?: { role: string; content: string }[];
  top_k?: number;
  userId?: string;
  email?: string;
  orderNumber?: string;
  order_number?: string;
  token?: string | null;
};

export type RecommendResponse = {
  items: AiProductCard[];
  strategy: string;
  anchor_sku?: string;
  count: number;
};

export type SearchResponse = {
  query: string;
  results: AiProductCard[];
  count: number;
  semantic: boolean;
};

function iaBase(): string {
  if (typeof window !== "undefined") return "/api/ia";
  return (process.env.AI_SERVICE_URL ?? "http://127.0.0.1:5001").replace(/\/$/, "");
}

function readBrowserToken(override?: string | null): string | null {
  if (override !== undefined) return override;
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("taraji_access_token");
}

async function iaPost<T>(
  path: string,
  body: Record<string, unknown>,
  options?: { token?: string | null },
): Promise<T> {
  const isBrowser = typeof window !== "undefined";
  const urls = isBrowser
    ? [`/api/ia/${path}`, `/api/ai/${path}`]
    : [`${iaBase()}/${path}`];

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const token = readBrowserToken(options?.token);
  if (token) headers.Authorization = `Bearer ${token}`;

  let lastError = "Erreur IA";
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (res.ok) return data;
      lastError =
        typeof data === "object" && data && "error" in data
          ? String(data.error)
          : `Erreur IA (${res.status})`;
    } catch (e) {
      lastError = e instanceof Error ? e.message : "Service IA injoignable";
    }
  }
  throw new Error(lastError);
}

export function aiChat(message: string, options?: IaChatOptions): Promise<ChatResponse> {
  const { token, orderNumber, order_number, userId, email, ...rest } = options ?? {};
  return iaPost(
    "chat",
    {
      message,
      ...rest,
      ...(userId ? { userId, user_id: userId } : {}),
      ...(email ? { email } : {}),
      ...(orderNumber || order_number
        ? { orderNumber: orderNumber ?? order_number, order_number: order_number ?? orderNumber }
        : {}),
    },
    { token },
  );
}

export function aiTrackOrder(body: {
  orderNumber?: string;
  order_number?: string;
  email?: string;
  userId?: string;
  token?: string | null;
}): Promise<ChatResponse & { found?: boolean }> {
  const { token, ...payload } = body;
  return iaPost(
    "order/track",
    {
      ...payload,
      orderNumber: body.orderNumber ?? body.order_number,
      order_number: body.order_number ?? body.orderNumber,
      ...(body.userId ? { userId: body.userId, user_id: body.userId } : {}),
    },
    { token },
  );
}

export function aiRecommend(
  body: {
    sku?: string;
    query?: string;
    main_category?: string;
    max_price?: number;
    limit?: number;
    personalized?: boolean;
    userId?: string;
    email?: string;
    token?: string | null;
  },
): Promise<RecommendResponse | ChatResponse> {
  const { token, userId, email, ...rest } = body;
  return iaPost(
    "recommend",
    {
      ...rest,
      ...(userId ? { userId, user_id: userId } : {}),
      ...(email ? { email } : {}),
    },
    { token },
  );
}

export function aiSearch(body: {
  query: string;
  limit?: number;
  main_category?: string;
  max_price?: number;
}): Promise<SearchResponse> {
  return iaPost("search", body);
}

export function aiReindex(force = true): Promise<{ status: string; indexed_count: number }> {
  return iaPost("reindex", { force });
}
