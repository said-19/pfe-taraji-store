import { notFound } from "next/navigation";
import { ProductDetail } from "../../../components/product-detail";
import type { PublicProduct } from "../../../lib/products-api";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function fetchJson<T>(path: string): Promise<T | null> {
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001";
  try {
    const res = await fetch(`${base}${path}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await fetchJson<PublicProduct>(
    `/products/by-path/${encodeURIComponent(slug)}`,
  );
  if (!product) notFound();

  const all = (await fetchJson<PublicProduct[]>("/products")) ?? [];
  const related = all.filter(
    (p) =>
      p.subCategory === product.subCategory && p.pathSlug !== product.pathSlug,
  );

  return <ProductDetail product={product} relatedProducts={related} />;
}
