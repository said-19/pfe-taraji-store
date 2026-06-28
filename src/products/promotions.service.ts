import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  ProductCollection,
  ProductCollectionDocument,
} from './schemas/product-collection.schema';
import { Promo, PromoDocument, PromoScope } from './schemas/promo.schema';

export type PromoApplied = {
  label?: string;
  percentOff?: number;
  fixedOff?: number;
  priceAfter: number;
  savings: number;
};

/** Contexte préchargé pour résoudre la promo applicable à un produit. */
export type PromoResolutionContext = {
  bySku: Map<string, PromoDocument>;
  bySubCategory: Map<string, PromoDocument>;
  /** sku en minuscules → promo issue d’une collection */
  skuFromCollectionPromo: Map<string, PromoDocument>;
};

@Injectable()
export class PromotionsService {
  constructor(
    @InjectModel(Promo.name) private readonly promoModel: Model<PromoDocument>,
    @InjectModel(ProductCollection.name)
    private readonly collectionModel: Model<ProductCollectionDocument>,
  ) {}

  private nowInRange(p: Pick<PromoDocument, 'startsAt' | 'endsAt'>): boolean {
    const t = Date.now();
    if (p.startsAt && new Date(p.startsAt).getTime() > t) return false;
    if (p.endsAt && new Date(p.endsAt).getTime() < t) return false;
    return true;
  }

  private inferScope(p: PromoDocument): PromoScope {
    if (p.scope === 'subcategory') return 'subcategory';
    if (p.scope === 'collection') return 'collection';
    if (p.scope === 'product') return 'product';
    if (p.collectionSlug?.trim()) return 'collection';
    if (p.subCategoryKey?.trim()) return 'subcategory';
    return 'product';
  }

  /**
   * Promos actives → index pour {@link resolvePromoForProduct}.
   * - Sous-catégorie : clé `subCategory` des documents `products` (comparaison insensible à la casse).
   * - Collection : slug de `product_collections` ; les SKU du tableau `skus` du document héritent de la promo.
   */
  async activeResolutionContext(): Promise<PromoResolutionContext> {
    const promos = await this.promoModel
      .find({ active: true })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();

    const bySku = new Map<string, PromoDocument>();
    const bySubCategory = new Map<string, PromoDocument>();
    const skuFromCollectionPromo = new Map<string, PromoDocument>();

    const timed = promos.filter((p) => this.nowInRange(p as PromoDocument));

    for (const raw of timed) {
      const p = raw as unknown as PromoDocument;
      const scope = this.inferScope(p);
      if (scope === 'collection') continue;
      if (scope === 'product') {
        const sk = p.sku?.trim().toLowerCase();
        if (sk && !bySku.has(sk)) bySku.set(sk, p);
      } else if (scope === 'subcategory') {
        const k = p.subCategoryKey?.trim().toLowerCase();
        if (k && !bySubCategory.has(k)) bySubCategory.set(k, p);
      }
    }

    const collectionScoped = timed.filter((raw) => {
      const p = raw as unknown as PromoDocument;
      return this.inferScope(p) === 'collection' && p.collectionSlug?.trim();
    }) as PromoDocument[];

    if (collectionScoped.length > 0) {
      const slugs = [
        ...new Set(
          collectionScoped.map((p) => p.collectionSlug!.trim().toLowerCase()),
        ),
      ];
      const cols = await this.collectionModel
        .find({ slug: { $in: slugs } })
        .select('slug skus')
        .lean()
        .exec();
      const slugToCol = new Map(
        cols.map((c) => [String(c.slug).toLowerCase(), c] as const),
      );
      for (const p of collectionScoped) {
        const slug = p.collectionSlug!.trim().toLowerCase();
        const col = slugToCol.get(slug);
        if (!col) continue;
        for (const rawSku of (col as { skus?: string[] }).skus ?? []) {
          const key = String(rawSku).trim().toLowerCase();
          if (key && !skuFromCollectionPromo.has(key)) {
            skuFromCollectionPromo.set(key, p);
          }
        }
      }
    }

    return { bySku, bySubCategory, skuFromCollectionPromo };
  }

  /** @deprecated logique interne — préférer activeResolutionContext + resolvePromoForProduct */
  async activeBySkuMap(): Promise<Map<string, PromoDocument>> {
    const ctx = await this.activeResolutionContext();
    return ctx.bySku;
  }

  private computeApplied(
    basePrice: number,
    p: PromoDocument,
  ): PromoApplied | null {
    let after = basePrice;
    let savings = 0;
    if (p.percentOff != null && p.percentOff > 0) {
      savings = Math.round(basePrice * (p.percentOff / 100) * 100) / 100;
      after = Math.max(0, Math.round((basePrice - savings) * 100) / 100);
    } else if (p.fixedOff != null && p.fixedOff > 0) {
      savings = Math.min(p.fixedOff, basePrice);
      after = Math.max(0, Math.round((basePrice - savings) * 100) / 100);
    } else {
      return null;
    }
    return {
      label: p.label,
      percentOff: p.percentOff,
      fixedOff: p.fixedOff,
      priceAfter: after,
      savings,
    };
  }

  resolvePromoForProduct(
    sku: string,
    basePrice: number,
    opts: { subCategory?: string },
    ctx: PromoResolutionContext,
  ): PromoApplied | null {
    if (!Number.isFinite(basePrice)) return null;
    const skuKey = sku?.trim().toLowerCase();
    const subKey = opts.subCategory?.trim().toLowerCase();

    let p: PromoDocument | undefined;
    if (skuKey && ctx.bySku.has(skuKey)) {
      p = ctx.bySku.get(skuKey);
    } else if (subKey && ctx.bySubCategory.has(subKey)) {
      p = ctx.bySubCategory.get(subKey);
    } else if (skuKey) {
      p = ctx.skuFromCollectionPromo.get(skuKey);
    }

    if (!p) return null;
    return this.computeApplied(basePrice, p);
  }

  applyToPrice(
    sku: string,
    basePrice: number,
    map: Map<string, PromoDocument>,
  ): PromoApplied | null {
    const p = map.get(sku);
    if (!p) return null;
    return this.computeApplied(basePrice, p);
  }
}
