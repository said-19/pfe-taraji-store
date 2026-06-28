import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CatalogCategoriesService } from './catalog-categories.service';
import { mainCategoryLabel, subCategoryLabel } from './product-catalog.labels';
import type { PromoResolutionContext } from './promotions.service';
import { imageStoredToUrlPath } from './products-image.util';
import {
  normalizePathKey,
  slugToSegment,
  slugifyAsciiPathKey,
} from './products-slug.util';
import {
  ProductCollection,
  ProductCollectionDocument,
} from './schemas/product-collection.schema';
import { Product, ProductDocument } from './schemas/product.schema';
import { PromotionsService } from './promotions.service';
import { ProductsSyncService } from './products-sync.service';
import { splitSizeStockByColors } from './color-variations.util';
import {
  FLOCAGE_SUPPLEMENT_TND,
  isFlocageOfferedToClient,
  parseCatalogPlayerLine,
} from './jersey-flocage.util';

const MAIN_CATEGORY_ORDER = [
  'tenues_de_match',
  'team_wear',
  'mode',
  'enfants_bebes',
  'accessoires',
];

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(ProductCollection.name)
    private readonly productCollectionModel: Model<ProductCollectionDocument>,
    private readonly sync: ProductsSyncService,
    private readonly promotions: PromotionsService,
    private readonly catalogCategories: CatalogCategoriesService,
  ) {}

  private publicVisibilityFilter(now = new Date()): Record<string, unknown> {
    return {
      visible: { $ne: false },
      $or: [
        { availableFrom: { $exists: false } },
        { availableFrom: null },
        { availableFrom: { $lte: now } },
      ],
    };
  }

  private async collectionMetaForSku(
    sku: string,
  ): Promise<{ name: string } | null> {
    if (!sku?.trim()) return null;
    const esc = sku.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const doc = await this.productCollectionModel
      .findOne({ skus: new RegExp(`^${esc}$`, 'i') })
      .select('name')
      .lean()
      .exec();
    if (!doc) return null;
    return { name: doc.name };
  }

  private normalizeColorVariations(
    raw: unknown,
    colors: string[],
    sizeStock: { size: string; stock: number }[],
    fallbackTotalStock: number,
  ): {
    color: string;
    stock: number;
    sizeStock: { size: string; stock: number }[];
  }[] {
    const colorList = colors.map((c) => String(c ?? '').trim()).filter(Boolean);
    if (!Array.isArray(raw) || colorList.length === 0) {
      return splitSizeStockByColors(colorList, sizeStock);
    }
    const byAggSize = new Map(
      sizeStock.map((r) => [
        String(r.size ?? '')
          .trim()
          .replace(/\s+/g, ' '),
        Math.max(0, Math.floor(Number(r.stock) || 0)),
      ]),
    );
    const normalized = raw
      .filter((row) => row && typeof row === 'object')
      .map((row) => {
        const o = row as Record<string, unknown>;
        const color = String(o.color ?? '').trim();
        const rowsRaw = Array.isArray(o.sizeStock) ? o.sizeStock : [];
        const rows = rowsRaw
          .filter((it) => it && typeof it === 'object')
          .map((it) => {
            const x = it as Record<string, unknown>;
            return {
              size: String(x.size ?? '')
                .trim()
                .replace(/\s+/g, ' '),
              stock: Math.max(0, Math.floor(Number(x.stock) || 0)),
            };
          })
          .filter((x) => x.size);
        const stock = Math.max(
          0,
          Math.floor(
            Number(
              o.stock != null ? o.stock : rows.reduce((a, x) => a + x.stock, 0),
            ) || 0,
          ),
        );
        return { color, stock, sizeStock: rows };
      })
      .filter((r) => r.color);

    const byColor = new Map(normalized.map((r) => [r.color, r]));
    const ordered = colorList.map((c) => byColor.get(c)).filter(Boolean) as {
      color: string;
      stock: number;
      sizeStock: { size: string; stock: number }[];
    }[];
    if (ordered.length !== colorList.length) {
      throw new BadRequestException(
        'stock par couleur invalide : chaque couleur doit être renseignée.',
      );
    }
    const totalFromColors = ordered.reduce((a, r) => a + r.stock, 0);
    const aggregateTotal =
      sizeStock.length > 0
        ? sizeStock.reduce((a, r) => a + r.stock, 0)
        : Math.max(0, Math.floor(Number(fallbackTotalStock) || 0));
    if (totalFromColors !== aggregateTotal) {
      throw new BadRequestException(
        'stock par couleur invalide : la somme des couleurs doit être égale au stock total.',
      );
    }
    for (const [size, maxStock] of byAggSize.entries()) {
      const sum = ordered.reduce((a, row) => {
        const hit = row.sizeStock.find((s) => s.size === size);
        return a + (hit ? hit.stock : 0);
      }, 0);
      if (sum !== maxStock) {
        throw new BadRequestException(
          `stock par couleur invalide : la taille ${size} doit correspondre exactement au stock par taille.`,
        );
      }
    }
    return ordered.map((r) => ({
      color: r.color,
      stock: r.sizeStock.length
        ? r.sizeStock.reduce((a, x) => a + x.stock, 0)
        : r.stock,
      sizeStock: r.sizeStock,
    }));
  }

  private toPublic(
    doc: Record<string, unknown>,
    promoCtx?: PromoResolutionContext,
  ) {
    const gal = (doc.imageGalleryUrls as string[]) ?? [];
    const rawImagesByColor =
      doc.imagesByColor && typeof doc.imagesByColor === 'object'
        ? (doc.imagesByColor as Record<string, unknown>)
        : {};
    const imagesByColor = Object.fromEntries(
      Object.entries(rawImagesByColor).map(([key, value]) => [
        key,
        Array.isArray(value)
          ? value.map((u) => imageStoredToUrlPath(String(u))).filter(Boolean)
          : [],
      ]),
    );
    const rawPath =
      (typeof doc.pathSlug === 'string' && doc.pathSlug.trim()
        ? doc.pathSlug
        : slugToSegment(doc.slug as string)) ?? '';
    const sku = doc.sku as string;
    const price = Number(doc.price);
    const base: Record<string, unknown> = {
      ...doc,
      pathSlug: slugifyAsciiPathKey(rawPath),
      imageUrl: imageStoredToUrlPath(doc.imageUrl as string | undefined),
      imageGalleryUrls: gal.map((u) => imageStoredToUrlPath(u)),
      flocageImageUrl: imageStoredToUrlPath(
        doc.flocageImageUrl as string | undefined,
      ),
      imagesByColor,
    };
    if (promoCtx && sku && Number.isFinite(price)) {
      const applied = this.promotions.resolvePromoForProduct(
        sku,
        price,
        {
          subCategory:
            typeof doc.subCategory === 'string' ? doc.subCategory : undefined,
        },
        promoCtx,
      );
      if (applied) {
        base.promoLabel = applied.label;
        base.promoPrice = applied.priceAfter;
        base.promoSavings = applied.savings;
        base.promoPercentOff = applied.percentOff;
      }
    }
    return base;
  }

  private async withPromoMap(
    doc: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const ctx = await this.promotions.activeResolutionContext();
    return this.toPublic(doc, ctx);
  }

  async findAll(): Promise<unknown[]> {
    const docs = await this.productModel
      .find(this.publicVisibilityFilter())
      .sort({ mainCategory: 1, subCategory: 1, title: 1 })
      .lean()
      .exec();
    const promoCtx = await this.promotions.activeResolutionContext();
    const colDocs = await this.productCollectionModel
      .find()
      .select('name skus')
      .lean()
      .exec();
    const skuToCollectionName = new Map<string, string>();
    for (const c of colDocs) {
      const name = (c as { name?: string }).name;
      if (!name) continue;
      for (const raw of (c as { skus?: string[] }).skus ?? []) {
        const key = String(raw).trim().toLowerCase();
        if (key && !skuToCollectionName.has(key)) {
          skuToCollectionName.set(key, name);
        }
      }
    }
    return docs.map((d) => {
      const row = this.toPublic(
        d as unknown as Record<string, unknown>,
        promoCtx,
      );
      const skuKey = String((d as { sku?: string }).sku ?? '')
        .trim()
        .toLowerCase();
      const colName = skuKey ? skuToCollectionName.get(skuKey) : undefined;
      if (colName) row.collection = { name: colName };
      const createdAt = (d as { createdAt?: Date | string }).createdAt;
      if (createdAt instanceof Date) row.createdAt = createdAt.toISOString();
      else if (typeof createdAt === 'string' && createdAt.trim())
        row.createdAt = createdAt;
      return row;
    });
  }

  async findBySku(sku: string): Promise<unknown> {
    const doc = await this.productModel.findOne({ sku }).lean().exec();
    if (!doc) throw new NotFoundException(`Produit ${sku} introuvable`);
    return this.withPromoMap(doc as unknown as Record<string, unknown>);
  }

  /** SKU tel qu’enregistré en catalogue (entrée insensible à la casse). */
  async resolveCanonicalSku(input: string): Promise<string | null> {
    const s = input.trim();
    if (!s) return null;
    const esc = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const doc = await this.productModel
      .findOne({ sku: new RegExp(`^${esc}$`, 'i') })
      .select('sku')
      .lean()
      .exec();
    return doc?.sku ?? null;
  }

  /** Produits publics dans l’ordre des SKU (ignore les SKU inconnus). Correspondance insensible à la casse. */
  async findPublicBySkusOrdered(skus: string[]): Promise<unknown[]> {
    if (!skus.length) return [];
    const uniq = [...new Set(skus.map((s) => s.trim()).filter(Boolean))];
    if (!uniq.length) return [];
    const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const docs = await this.productModel
      .find({
        ...this.publicVisibilityFilter(),
        $or: uniq.map((s) => ({
          sku: new RegExp(`^${escapeRegex(s)}$`, 'i'),
        })),
      })
      .lean()
      .exec();
    const promoCtx = await this.promotions.activeResolutionContext();
    const byLower = new Map<string, unknown>();
    for (const d of docs) {
      const row = d as unknown as Record<string, unknown>;
      const key = typeof row.sku === 'string' ? row.sku.toLowerCase() : '';
      byLower.set(key, this.toPublic(row, promoCtx));
    }
    return uniq.map((sku) => byLower.get(sku.toLowerCase())).filter(Boolean);
  }

  async findByPathSlug(pathSlug: string): Promise<unknown> {
    const asciiKey = slugifyAsciiPathKey(pathSlug);
    const legacyNfcKey = normalizePathKey(pathSlug);

    let hit = await this.productModel
      .findOne({ pathSlug: asciiKey })
      .lean()
      .exec();

    if (!hit && legacyNfcKey !== asciiKey) {
      hit = await this.productModel
        .findOne({ pathSlug: legacyNfcKey })
        .lean()
        .exec();
    }

    if (!hit && /^SKU-/i.test(asciiKey)) {
      hit = await this.productModel
        .findOne({ sku: asciiKey.toUpperCase() })
        .lean()
        .exec();
    }

    if (!hit || (hit as { visible?: boolean }).visible === false) {
      throw new NotFoundException(`Produit introuvable (${pathSlug})`);
    }
    const availableFrom = (hit as { availableFrom?: Date | string | null })
      .availableFrom;
    if (availableFrom) {
      const t = new Date(availableFrom).getTime();
      if (Number.isFinite(t) && t > Date.now()) {
        throw new NotFoundException(`Produit introuvable (${pathSlug})`);
      }
    }
    const base = await this.withPromoMap(
      hit as unknown as Record<string, unknown>,
    );
    const col = await this.collectionMetaForSku(hit.sku);
    return col ? { ...base, collection: col } : base;
  }

  async recordProductView(sku: string): Promise<void> {
    await this.productModel
      .updateOne({ sku }, { $inc: { viewCount: 1 } })
      .exec();
  }

  async getCatalogLine(
    sku: string,
  ): Promise<{ sku: string; title: string; price: number } | null> {
    const doc = await this.productModel
      .findOne({ sku })
      .select('sku title price')
      .lean()
      .exec();
    if (!doc) return null;
    return { sku: doc.sku, title: doc.title, price: doc.price };
  }

  async getCatalogLineForOrder(
    sku: string,
    opts?: { size?: string },
  ): Promise<{
    sku: string;
    title: string;
    unitPrice: number;
    stock: number;
  } | null> {
    const doc = await this.productModel
      .findOne({ sku })
      .select('sku title price stock sizeStock')
      .lean()
      .exec();
    if (!doc) return null;
    const promoCtx = await this.promotions.activeResolutionContext();
    const applied = this.promotions.resolvePromoForProduct(
      doc.sku,
      doc.price,
      {
        subCategory:
          typeof doc.subCategory === 'string' ? doc.subCategory : undefined,
      },
      promoCtx,
    );
    const unitPrice =
      applied != null
        ? Math.round(applied.priceAfter * 100) / 100
        : Math.round(doc.price * 100) / 100;

    const rawRows = doc.sizeStock ?? [];
    const rows = rawRows
      .map((r) => ({
        size: String((r as { size?: string }).size ?? '')
          .trim()
          .replace(/\s+/g, ' '),
        stock: Math.max(
          0,
          Math.floor(Number((r as { stock?: number }).stock) || 0),
        ),
      }))
      .filter((r) => r.size);

    let available = doc.stock ?? 0;
    if (rows.length > 0) {
      const want = opts?.size?.trim().replace(/\s+/g, ' ');
      if (want) {
        const row = rows.find((r) => r.size === want);
        available = row != null ? row.stock : 0;
      } else {
        available = rows.reduce((a, r) => a + r.stock, 0);
      }
    }

    return {
      sku: doc.sku,
      title: doc.title,
      unitPrice,
      stock: available,
    };
  }

  /**
   * Met à jour le stock par taille. Recalcule `stock` (total) comme somme des lignes.
   */
  async updateProductSizeStock(
    sku: string,
    rows: { size: string; stock: number }[],
  ): Promise<void> {
    const doc = await this.productModel.findOne({ sku }).lean().exec();
    if (!doc) throw new NotFoundException(`SKU ${sku}`);

    const normalized = rows
      .map((r) => ({
        size: String(r.size ?? '')
          .trim()
          .replace(/\s+/g, ' '),
        stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
      }))
      .filter((r) => r.size);

    const dedupe = new Map<string, number>();
    for (const r of normalized) {
      dedupe.set(r.size, r.stock);
    }

    const sizeList = (doc as { sizes?: string[] }).sizes ?? [];
    let sizeStock: { size: string; stock: number }[];
    if (sizeList.length > 0) {
      sizeStock = sizeList
        .map((s) => {
          const key = String(s ?? '')
            .trim()
            .replace(/\s+/g, ' ');
          return {
            size: key,
            stock: key ? (dedupe.get(key) ?? 0) : 0,
          };
        })
        .filter((r) => r.size);
      for (const [size, stock] of dedupe) {
        if (!sizeStock.some((r) => r.size === size)) {
          sizeStock.push({ size, stock });
        }
      }
    } else {
      sizeStock = [...dedupe.entries()].map(([size, stock]) => ({
        size,
        stock,
      }));
    }

    const total = sizeStock.reduce((a, r) => a + r.stock, 0);
    const colors = (doc as { colors?: string[] }).colors ?? [];
    const colorVariations = splitSizeStockByColors(colors, sizeStock);

    await this.productModel
      .updateOne(
        { sku },
        { $set: { sizeStock, stock: total, colorVariations } },
      )
      .exec();
  }

  async applySale(
    sku: string,
    qty: number,
    opts?: { size?: string },
  ): Promise<void> {
    const q = Math.max(0, Math.floor(Number(qty)));
    if (!q) return;

    const doc = await this.productModel.findOne({ sku }).lean().exec();
    if (!doc) throw new NotFoundException(`SKU ${sku}`);

    const rawRows = doc.sizeStock ?? [];
    const sizeStock = rawRows
      .map((r) => ({
        size: String((r as { size?: string }).size ?? '')
          .trim()
          .replace(/\s+/g, ' '),
        stock: Math.max(
          0,
          Math.floor(Number((r as { stock?: number }).stock) || 0),
        ),
      }))
      .filter((r) => r.size);

    if (sizeStock.length > 0) {
      const rows = [...sizeStock];
      if (opts?.size?.trim()) {
        const want = opts.size.trim().replace(/\s+/g, ' ');
        const idx = rows.findIndex((r) => r.size === want);
        if (idx < 0) {
          throw new BadRequestException(
            `Taille inconnue pour la référence ${sku}.`,
          );
        }
        if (rows[idx].stock < q) {
          throw new BadRequestException('Stock insuffisant pour cette taille.');
        }
        rows[idx] = { ...rows[idx], stock: rows[idx].stock - q };
      } else {
        let remaining = q;
        for (let i = 0; i < rows.length && remaining > 0; i++) {
          const take = Math.min(rows[i].stock, remaining);
          rows[i] = { ...rows[i], stock: rows[i].stock - take };
          remaining -= take;
        }
        if (remaining > 0) {
          throw new BadRequestException('Stock insuffisant.');
        }
      }
      const total = rows.reduce((a, r) => a + r.stock, 0);
      const colors = (doc as { colors?: string[] }).colors ?? [];
      const colorVariations = splitSizeStockByColors(colors, rows);
      await this.productModel
        .updateOne(
          { sku },
          {
            $set: { sizeStock: rows, stock: total, colorVariations },
            $inc: { soldCount: q },
          },
        )
        .exec();
      return;
    }

    await this.productModel
      .updateOne({ sku }, { $inc: { soldCount: q, stock: -q } })
      .exec();
  }

  async topViewed(limit = 10): Promise<unknown[]> {
    return this.productModel
      .find()
      .sort({ viewCount: -1 })
      .limit(limit)
      .select('sku title viewCount soldCount stock pathSlug price legacyId')
      .lean()
      .exec();
  }

  /** Titres catalogue pour une liste de SKU (ex. top ventes admin). */
  async getSkuTitleMap(skus: string[]): Promise<Map<string, string>> {
    const uniq = [
      ...new Set(skus.map((s) => String(s ?? '').trim()).filter(Boolean)),
    ];
    if (!uniq.length) return new Map();
    const docs = await this.productModel
      .find({ sku: { $in: uniq } })
      .select('sku title')
      .lean()
      .exec();
    const m = new Map<string, string>();
    for (const d of docs) m.set(d.sku, String(d.title ?? d.sku));
    return m;
  }

  async adminProductIndex(): Promise<unknown[]> {
    const docs = await this.productModel
      .find()
      .select(
        'sku title description longDescription stock sizes sizeStock viewCount soldCount pathSlug price legacyId mainCategory subCategory brand isFeatured isNew visible availableFrom',
      )
      .sort({ title: 1 })
      .lean()
      .exec();

    return docs.map((doc) => {
      const d = doc as unknown as Record<string, unknown>;
      const rawSizes = d.sizes;
      const sizes = Array.isArray(rawSizes)
        ? rawSizes
            .map((x) =>
              String(x ?? '')
                .trim()
                .replace(/\s+/g, ' '),
            )
            .filter(Boolean)
        : [];

      const rawSizeStock = d.sizeStock;
      const sizeStock: { size: string; stock: number }[] = [];
      if (Array.isArray(rawSizeStock)) {
        for (const item of rawSizeStock) {
          if (item == null || typeof item !== 'object') continue;
          const o = item as Record<string, unknown>;
          const sz =
            typeof o.size === 'string'
              ? o.size.trim().replace(/\s+/g, ' ')
              : '';
          if (!sz) continue;
          sizeStock.push({
            size: sz,
            stock: Math.max(0, Math.floor(Number(o.stock) || 0)),
          });
        }
      }

      return {
        sku: d.sku,
        title: d.title,
        description: d.description,
        longDescription: d.longDescription,
        price: d.price,
        stock: Math.max(0, Math.floor(Number(d.stock) || 0)),
        sizes,
        sizeStock,
        viewCount: d.viewCount ?? 0,
        soldCount: d.soldCount ?? 0,
        pathSlug: d.pathSlug,
        legacyId: d.legacyId,
        mainCategory: d.mainCategory,
        subCategory: d.subCategory,
        brand: d.brand,
        isFeatured: Boolean(d.isFeatured),
        isNew: Boolean(d.isNew),
        visible: d.visible !== false,
        availableFrom:
          d.availableFrom instanceof Date
            ? d.availableFrom.toISOString()
            : typeof d.availableFrom === 'string'
              ? d.availableFrom
              : undefined,
      };
    });
  }

  async adminProductSearch(
    q?: string,
    limit = 30,
  ): Promise<
    {
      sku: string;
      title: string;
      mainCategory: string;
      collectionName?: string;
    }[]
  > {
    const all = (await this.adminProductIndex()) as {
      sku: string;
      title: string;
      mainCategory: string;
    }[];
    const term = String(q ?? '')
      .trim()
      .toLowerCase();
    const rows = term
      ? all.filter(
          (p) =>
            p.sku.toLowerCase().includes(term) ||
            p.title.toLowerCase().includes(term),
        )
      : all;
    const colDocs = await this.productCollectionModel
      .find()
      .select('name skus')
      .lean()
      .exec();
    const skuToCollectionName = new Map<string, string>();
    for (const c of colDocs) {
      for (const raw of c.skus ?? []) {
        const key = String(raw).trim().toLowerCase();
        if (key && !skuToCollectionName.has(key)) {
          skuToCollectionName.set(key, c.name);
        }
      }
    }
    return rows.slice(0, limit).map((p) => ({
      sku: p.sku,
      title: p.title,
      mainCategory: p.mainCategory,
      collectionName: skuToCollectionName.get(p.sku.toLowerCase()),
    }));
  }

  async adminProductDetail(sku: string): Promise<unknown> {
    const key = String(sku ?? '').trim();
    if (!key) throw new NotFoundException(`SKU ${sku}`);
    const doc = await this.productModel.findOne({ sku: key }).lean().exec();
    if (!doc) throw new NotFoundException(`SKU ${sku}`);
    const d = doc as unknown as Record<string, unknown>;
    return {
      _id: String(d._id),
      sku: d.sku,
      legacyId: d.legacyId ?? '',
      reference: String((d as { reference?: string }).reference ?? ''),
      title: d.title,
      slug: d.slug ?? '',
      pathSlug: d.pathSlug,
      description: d.description ?? '',
      longDescription: d.longDescription ?? '',
      price: Number(d.price) || 0,
      currency: d.currency ?? 'TND',
      mainCategory: d.mainCategory,
      subCategory: d.subCategory,
      brand: d.brand ?? '',
      isFeatured: !!d.isFeatured,
      isNew: !!d.isNew,
      visible: d.visible !== false,
      availableFrom:
        (d as { availableFrom?: Date | string | null }).availableFrom instanceof
        Date
          ? (
              (d as { availableFrom?: Date }).availableFrom as Date
            ).toISOString()
          : typeof (d as { availableFrom?: unknown }).availableFrom === 'string'
            ? String((d as { availableFrom?: string }).availableFrom)
            : undefined,
      tags: Array.isArray(d.tags) ? d.tags : [],
      sizes: Array.isArray(d.sizes) ? d.sizes : [],
      colors: Array.isArray(d.colors) ? d.colors : [],
      stock: Math.max(0, Math.floor(Number(d.stock) || 0)),
      sizeStock: Array.isArray(d.sizeStock) ? d.sizeStock : [],
      colorVariations: Array.isArray(
        (d as { colorVariations?: unknown }).colorVariations,
      )
        ? (
            d as {
              colorVariations: {
                color: string;
                stock: number;
                sizeStock: { size: string; stock: number }[];
              }[];
            }
          ).colorVariations
        : [],
      players: Array.isArray(d.players) ? d.players : [],
      flocageImageUrl: String(
        (d as { flocageImageUrl?: string }).flocageImageUrl ?? '',
      ),
      imageUrl: d.imageUrl ?? '',
      imageGalleryUrls: Array.isArray(d.imageGalleryUrls)
        ? d.imageGalleryUrls
        : [],
      imagesByColor:
        d.imagesByColor && typeof d.imagesByColor === 'object'
          ? (d.imagesByColor as Record<string, string[]>)
          : {},
      compositionCare: Array.isArray(d.compositionCare)
        ? d.compositionCare
        : [],
      sizeFitLabel: d.sizeFitLabel ?? '',
      sizeFitText: d.sizeFitText ?? '',
      viewCount: d.viewCount ?? 0,
      soldCount: d.soldCount ?? 0,
    };
  }

  async adminUpdateProductDetail(
    sku: string,
    body: Partial<{
      title: string;
      slug: string;
      pathSlug: string;
      description: string;
      longDescription: string;
      price: number;
      currency: string;
      mainCategory: string;
      subCategory: string;
      brand: string;
      isFeatured: boolean;
      isNew: boolean;
      visible: boolean;
      availableFrom?: string;
      tags: string[];
      sizes: string[];
      colors: string[];
      stock: number;
      sizeStock: { size: string; stock: number }[];
      players: string[];
      flocageImageUrl: string;
      imageUrl: string;
      imageGalleryUrls: string[];
      imagesByColor: Record<string, string[]>;
      colorVariations: {
        color: string;
        stock: number;
        sizeStock: { size: string; stock: number }[];
      }[];
      compositionCare: string[];
      sizeFitLabel: string;
      sizeFitText: string;
      legacyId: string;
      reference: string;
    }>,
  ): Promise<unknown> {
    const key = String(sku ?? '').trim();
    if (!key) throw new NotFoundException(`SKU ${sku}`);
    const set: Record<string, unknown> = {};
    if (body.title !== undefined) set.title = String(body.title).trim();
    if (body.slug !== undefined) set.slug = String(body.slug).trim();
    if (body.pathSlug !== undefined)
      set.pathSlug = slugifyAsciiPathKey(
        String(body.pathSlug).trim() || slugToSegment(String(body.slug ?? '')),
      );
    if (body.description !== undefined)
      set.description = String(body.description).trim();
    if (body.longDescription !== undefined)
      set.longDescription = String(body.longDescription).trim();
    if (body.price !== undefined)
      set.price = Math.max(0, Number(body.price) || 0);
    if (body.currency !== undefined)
      set.currency = String(body.currency).trim().slice(0, 8) || 'TND';
    if (body.mainCategory !== undefined)
      set.mainCategory = String(body.mainCategory).trim();
    if (body.subCategory !== undefined)
      set.subCategory = String(body.subCategory).trim();
    if (body.brand !== undefined) set.brand = String(body.brand).trim();
    if (body.isFeatured !== undefined)
      set.isFeatured = Boolean(body.isFeatured);
    if (body.isNew !== undefined) set.isNew = Boolean(body.isNew);
    if (body.visible !== undefined) set.visible = Boolean(body.visible);
    if (body.availableFrom !== undefined) {
      const raw = String(body.availableFrom ?? '').trim();
      if (!raw) set.availableFrom = undefined;
      else {
        const dt = new Date(raw);
        if (!Number.isFinite(dt.getTime())) {
          throw new BadRequestException('Date de publication invalide.');
        }
        set.availableFrom = dt;
      }
    }
    if (body.legacyId !== undefined)
      set.legacyId = String(body.legacyId).trim();
    if (body.reference !== undefined)
      set.reference = String(body.reference).trim();
    if (body.tags !== undefined)
      set.tags = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t).trim()).filter(Boolean)
        : [];
    if (body.sizes !== undefined)
      set.sizes = Array.isArray(body.sizes)
        ? body.sizes.map((t) => String(t).trim()).filter(Boolean)
        : [];
    if (body.colors !== undefined)
      set.colors = Array.isArray(body.colors)
        ? body.colors.map((t) => String(t).trim()).filter(Boolean)
        : [];
    if (body.stock !== undefined)
      set.stock = Math.max(0, Math.floor(Number(body.stock) || 0));
    if (body.sizeStock !== undefined && Array.isArray(body.sizeStock)) {
      set.sizeStock = body.sizeStock.map((r) => ({
        size: String(r.size ?? '')
          .trim()
          .replace(/\s+/g, ' '),
        stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
      }));
      if (body.stock !== undefined) {
        const sumSizes = (
          set.sizeStock as { size: string; stock: number }[]
        ).reduce((a, r) => a + r.stock, 0);
        const requestedTotal = Math.max(0, Math.floor(Number(body.stock) || 0));
        if (sumSizes !== requestedTotal) {
          throw new BadRequestException(
            'stock invalide : le stock total doit être égal à la somme du stock par taille.',
          );
        }
      }
    }
    if (body.colorVariations !== undefined) {
      const nextColors =
        body.colors !== undefined
          ? Array.isArray(body.colors)
            ? body.colors.map((t) => String(t).trim()).filter(Boolean)
            : []
          : undefined;
      const nextSizeStock =
        body.sizeStock !== undefined && Array.isArray(body.sizeStock)
          ? body.sizeStock.map((r) => ({
              size: String(r.size ?? '')
                .trim()
                .replace(/\s+/g, ' '),
              stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
            }))
          : undefined;
      const existingForValidation =
        nextColors === undefined || nextSizeStock === undefined
          ? await this.productModel.findOne({ sku: key }).lean().exec()
          : null;
      if (
        (nextColors === undefined || nextSizeStock === undefined) &&
        !existingForValidation
      ) {
        throw new NotFoundException(`SKU ${sku}`);
      }
      const colorsForValidation =
        nextColors ??
        (existingForValidation as { colors?: string[] })?.colors ??
        [];
      const sizeStockForValidation =
        nextSizeStock ??
        (
          existingForValidation as {
            sizeStock?: { size: string; stock: number }[];
          }
        )?.sizeStock ??
        [];
      set.colorVariations = this.normalizeColorVariations(
        body.colorVariations,
        colorsForValidation,
        sizeStockForValidation,
        body.stock ?? 0,
      );
    }
    if (body.players !== undefined)
      set.players = Array.isArray(body.players)
        ? body.players.map((t) => String(t).trim()).filter(Boolean)
        : [];
    if (body.flocageImageUrl !== undefined)
      set.flocageImageUrl = String(body.flocageImageUrl).trim();
    if (body.imageUrl !== undefined)
      set.imageUrl = String(body.imageUrl).trim();
    if (body.imageGalleryUrls !== undefined)
      set.imageGalleryUrls = Array.isArray(body.imageGalleryUrls)
        ? body.imageGalleryUrls.map((u) => String(u).trim()).filter(Boolean)
        : [];
    if (body.imagesByColor !== undefined) {
      const map =
        body.imagesByColor && typeof body.imagesByColor === 'object'
          ? (body.imagesByColor as Record<string, unknown>)
          : {};
      const normalized: Record<string, string[]> = {};
      for (const [key, value] of Object.entries(map)) {
        const k = String(key ?? '').trim();
        if (!k) continue;
        const urls = Array.isArray(value)
          ? value.map((u) => String(u).trim()).filter(Boolean)
          : [];
        normalized[k] = urls;
      }
      set.imagesByColor = normalized;
    }
    if (body.compositionCare !== undefined)
      set.compositionCare = Array.isArray(body.compositionCare)
        ? body.compositionCare.map((t) => String(t).trim()).filter(Boolean)
        : [];
    if (body.sizeFitLabel !== undefined)
      set.sizeFitLabel = String(body.sizeFitLabel).trim();
    if (body.sizeFitText !== undefined)
      set.sizeFitText = String(body.sizeFitText).trim();
    if (body.colors !== undefined || body.sizeStock !== undefined) {
      const existing = await this.productModel
        .findOne({ sku: key })
        .lean()
        .exec();
      if (!existing) throw new NotFoundException(`SKU ${sku}`);
      const ex = existing as unknown as {
        colors?: string[];
        sizeStock?: { size: string; stock: number }[];
      };
      const nextColors =
        set.colors !== undefined ? (set.colors as string[]) : (ex.colors ?? []);
      const nextSizeStock =
        set.sizeStock !== undefined
          ? (set.sizeStock as { size: string; stock: number }[])
          : (ex.sizeStock ?? []);
      if (body.colorVariations === undefined) {
        if (nextColors.length > 0) {
          throw new BadRequestException(
            'stock par couleur requis : renseignez les variations couleur.',
          );
        }
        set.colorVariations = [];
      }
    }
    if (Object.keys(set).length === 0) return this.adminProductDetail(key);
    const doc = await this.productModel
      .findOneAndUpdate({ sku: key }, { $set: set }, { new: true })
      .lean()
      .exec();
    if (!doc) throw new NotFoundException(`SKU ${sku}`);
    return this.adminProductDetail(key);
  }

  async adminCreateProduct(
    body: Partial<{
      sku: string;
      title: string;
      slug: string;
      pathSlug: string;
      description: string;
      longDescription: string;
      price: number;
      currency: string;
      mainCategory: string;
      subCategory: string;
      brand: string;
      isFeatured: boolean;
      isNew: boolean;
      visible: boolean;
      tags: string[];
      sizes: string[];
      colors: string[];
      stock: number;
      sizeStock: { size: string; stock: number }[];
      players: string[];
      flocageImageUrl: string;
      imageUrl: string;
      imageGalleryUrls: string[];
      imagesByColor: Record<string, string[]>;
      colorVariations: {
        color: string;
        stock: number;
        sizeStock: { size: string; stock: number }[];
      }[];
      compositionCare: string[];
      sizeFitLabel: string;
      sizeFitText: string;
      legacyId: string;
      reference: string;
    }>,
  ): Promise<unknown> {
    const sku = String(body.sku ?? '')
      .trim()
      .toUpperCase();
    const title = String(body.title ?? '').trim();
    const mainCategory = String(body.mainCategory ?? '').trim();
    const subCategory = String(body.subCategory ?? '').trim();
    if (!sku) throw new BadRequestException('SKU requis.');
    if (!title) throw new BadRequestException('Titre requis.');
    if (!mainCategory) throw new BadRequestException('mainCategory requis.');
    if (!subCategory) throw new BadRequestException('subCategory requis.');

    const exists = await this.productModel.exists({ sku });
    if (exists) throw new BadRequestException(`SKU déjà existant: ${sku}`);

    const slug =
      String(body.slug ?? '').trim() ||
      slugToSegment(title) ||
      sku.toLowerCase();
    const pathSlug = slugifyAsciiPathKey(
      String(body.pathSlug ?? '').trim() || slugToSegment(slug),
    );
    const rawSizeStock = Array.isArray(body.sizeStock) ? body.sizeStock : [];
    const sizeStock = rawSizeStock
      .map((r) => ({
        size: String(r.size ?? '')
          .trim()
          .replace(/\s+/g, ' '),
        stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
      }))
      .filter((r) => r.size);
    const stock =
      sizeStock.length > 0
        ? sizeStock.reduce((a, r) => a + r.stock, 0)
        : Math.max(0, Math.floor(Number(body.stock) || 0));
    if (sizeStock.length > 0) {
      const requestedTotal = Math.max(0, Math.floor(Number(body.stock) || 0));
      if (requestedTotal !== stock) {
        throw new BadRequestException(
          'stock invalide : le stock total doit être égal à la somme du stock par taille.',
        );
      }
    }

    const imagesByColorInput =
      body.imagesByColor && typeof body.imagesByColor === 'object'
        ? body.imagesByColor
        : {};
    const imagesByColor: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(imagesByColorInput)) {
      const k = String(key ?? '').trim();
      if (!k) continue;
      imagesByColor[k] = Array.isArray(value)
        ? value.map((u) => String(u).trim()).filter(Boolean)
        : [];
    }

    const colorsList = Array.isArray(body.colors)
      ? body.colors.map((x) => String(x).trim()).filter(Boolean)
      : [];
    if (
      colorsList.length > 0 &&
      (!Array.isArray(body.colorVariations) ||
        body.colorVariations.length === 0)
    ) {
      throw new BadRequestException(
        'stock par couleur requis : renseignez les variations couleur.',
      );
    }
    const colorVariations = this.normalizeColorVariations(
      body.colorVariations,
      colorsList,
      sizeStock,
      stock,
    );

    const doc = await this.productModel.create({
      sku,
      title,
      slug,
      pathSlug,
      description: String(body.description ?? '').trim(),
      longDescription: String(body.longDescription ?? '').trim(),
      compositionCare: Array.isArray(body.compositionCare)
        ? body.compositionCare.map((x) => String(x).trim()).filter(Boolean)
        : [],
      sizeFitLabel: String(body.sizeFitLabel ?? '').trim(),
      sizeFitText: String(body.sizeFitText ?? '').trim(),
      price: Math.max(0, Number(body.price) || 0),
      currency:
        String(body.currency ?? 'TND')
          .trim()
          .slice(0, 8) || 'TND',
      mainCategory,
      subCategory,
      sizes: Array.isArray(body.sizes)
        ? body.sizes.map((x) => String(x).trim()).filter(Boolean)
        : [],
      colors: colorsList,
      colorVariations,
      stock,
      brand: String(body.brand ?? '').trim(),
      isFeatured: Boolean(body.isFeatured),
      isNew: Boolean(body.isNew),
      visible: body.visible !== false,
      availableFrom:
        String(
          (body as { availableFrom?: string }).availableFrom ?? '',
        ).trim() || undefined,
      tags: Array.isArray(body.tags)
        ? body.tags.map((x) => String(x).trim()).filter(Boolean)
        : [],
      imageUrl: String(body.imageUrl ?? '').trim(),
      imageGalleryUrls: Array.isArray(body.imageGalleryUrls)
        ? body.imageGalleryUrls.map((x) => String(x).trim()).filter(Boolean)
        : [],
      imagesByColor,
      sizeStock,
      players: Array.isArray(body.players)
        ? body.players.map((x) => String(x).trim()).filter(Boolean)
        : [],
      flocageImageUrl: String(body.flocageImageUrl ?? '').trim(),
      legacyId: String(body.legacyId ?? '').trim(),
      reference: String(body.reference ?? '').trim(),
    });
    return this.adminProductDetail(String(doc.sku));
  }

  async adminDeleteProduct(sku: string): Promise<{ ok: true }> {
    const key = String(sku ?? '').trim();
    if (!key) throw new NotFoundException(`SKU ${sku}`);
    const res = await this.productModel.deleteOne({ sku: key }).exec();
    if (res.deletedCount === 0) throw new NotFoundException(`SKU ${sku}`);
    return { ok: true as const };
  }

  async skusByMainCategory(mainCategory: string): Promise<string[]> {
    const key = String(mainCategory ?? '').trim();
    if (!key) return [];
    const rows = await this.productModel
      .find({ mainCategory: key })
      .select('sku')
      .lean()
      .exec();
    return rows.map((r) => r.sku).filter(Boolean);
  }

  async skusByCollectionSlugOrName(value: string): Promise<string[]> {
    const raw = String(value ?? '').trim();
    if (!raw) return [];
    const low = raw.toLowerCase();
    const docs = await this.productCollectionModel
      .find({
        $or: [
          { slug: low },
          {
            name: new RegExp(
              `^${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
              'i',
            ),
          },
        ],
      })
      .select('skus')
      .lean()
      .exec();
    const out = new Set<string>();
    for (const d of docs) {
      for (const sku of d.skus ?? []) {
        if (String(sku).trim()) out.add(String(sku).trim());
      }
    }
    return [...out];
  }

  async listPromoFactsForSkus(
    skus: string[],
  ): Promise<
    Map<
      string,
      { mainCategory: string; subCategory: string; collectionSlug?: string }
    >
  > {
    const uniq = [
      ...new Set(skus.map((s) => String(s ?? '').trim()).filter(Boolean)),
    ];
    const out = new Map<
      string,
      { mainCategory: string; subCategory: string; collectionSlug?: string }
    >();
    if (!uniq.length) return out;
    const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const docs = await this.productModel
      .find({
        $or: uniq.map((s) => ({
          sku: new RegExp(`^${escapeRegex(s)}$`, 'i'),
        })),
      })
      .select('sku mainCategory subCategory')
      .lean()
      .exec();
    const colDocs = await this.productCollectionModel
      .find()
      .select('slug skus name')
      .lean()
      .exec();
    const skuToCollectionSlug = new Map<string, string>();
    for (const c of colDocs) {
      const slug =
        String((c as { slug?: string }).slug ?? '')
          .trim()
          .toLowerCase() ||
        slugifyAsciiPathKey(String((c as { name?: string }).name ?? ''));
      if (!slug) continue;
      for (const raw of (c as { skus?: string[] }).skus ?? []) {
        const key = String(raw).trim().toUpperCase();
        if (key && !skuToCollectionSlug.has(key))
          skuToCollectionSlug.set(key, slug);
      }
    }
    for (const d of docs) {
      const sku = String(d.sku ?? '')
        .trim()
        .toUpperCase();
      if (!sku) continue;
      out.set(sku, {
        mainCategory: String(d.mainCategory ?? '').trim(),
        subCategory: String(
          (d as { subCategory?: string }).subCategory ?? '',
        ).trim(),
        collectionSlug: skuToCollectionSlug.get(sku),
      });
    }
    return out;
  }

  /**
   * Stocks tels qu’en base MongoDB pour les SKU demandés (panier / validation).
   */
  async findStockSnapshot(skus: string[]): Promise<
    {
      sku: string;
      stock: number;
      sizeStock: { size: string; stock: number }[];
    }[]
  > {
    const uniq = [...new Set(skus.map((s) => s.trim()).filter(Boolean))];
    if (!uniq.length) return [];
    const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const docs = await this.productModel
      .find({
        $or: uniq.map((s) => ({
          sku: new RegExp(`^${escapeRegex(s)}$`, 'i'),
        })),
      })
      .select('sku stock sizeStock')
      .lean()
      .exec();

    return docs.map((doc) => {
      const rawSizeStock = doc.sizeStock ?? [];
      const sizeStock: { size: string; stock: number }[] = [];
      if (Array.isArray(rawSizeStock)) {
        for (const item of rawSizeStock) {
          if (item == null || typeof item !== 'object') continue;
          const o = item as Record<string, unknown>;
          const sz =
            typeof o.size === 'string'
              ? o.size.trim().replace(/\s+/g, ' ')
              : '';
          if (!sz) continue;
          sizeStock.push({
            size: sz,
            stock: Math.max(0, Math.floor(Number(o.stock) || 0)),
          });
        }
      }
      return {
        sku: doc.sku,
        stock: Math.max(0, Math.floor(Number(doc.stock) || 0)),
        sizeStock,
      };
    });
  }

  async setStock(sku: string, stock: number): Promise<void> {
    const doc = await this.productModel
      .findOne({ sku })
      .select('sizeStock')
      .lean()
      .exec();
    if (!doc) throw new NotFoundException(`SKU ${sku}`);
    const rows = (doc as { sizeStock?: unknown[] }).sizeStock ?? [];
    if (rows.length > 0) {
      throw new BadRequestException(
        'Stock géré par taille : utilisez la fiche produits (admin) pour modifier les quantités par taille.',
      );
    }
    await this.productModel
      .updateOne({ sku }, { $set: { stock: Math.max(0, Math.floor(stock)) } })
      .exec();
  }

  async resyncFromFile(): Promise<{ imported: number }> {
    const imported = await this.sync.syncFromJsonIfPresent();
    return { imported };
  }

  /**
   * Valide et normalise le flocage pour une ligne de commande.
   * Retourne undefined si aucun flocage demandé.
   */
  async resolveFlocageForOrder(
    sku: string,
    raw?: { mode?: string; name?: string; number?: string },
  ): Promise<
    | {
        flocageName: string;
        flocageNumber: string;
        flocageMode: 'player' | 'custom';
        flocageFeeTnd: number;
      }
    | undefined
  > {
    if (!raw) return undefined;
    const nameIn = (raw.name ?? '').trim();
    const numberIn = (raw.number ?? '').trim();
    if (!nameIn && !numberIn) return undefined;
    if (!nameIn || !numberIn) {
      throw new BadRequestException(
        'Flocage incomplet : renseignez le nom et le numéro.',
      );
    }
    if (raw.mode !== 'player' && raw.mode !== 'custom') {
      throw new BadRequestException('Mode de flocage invalide.');
    }
    const doc = await this.productModel
      .findOne({ sku })
      .select('sku mainCategory subCategory title players flocageImageUrl')
      .lean()
      .exec();
    if (!doc) {
      throw new BadRequestException(`Produit inconnu : ${sku}`);
    }
    if (
      !isFlocageOfferedToClient({
        players: doc.players,
        flocageImageUrl: doc.flocageImageUrl,
      })
    ) {
      throw new BadRequestException(
        'La personnalisation (flocage) n’est pas disponible pour cet article.',
      );
    }
    const numDigits = numberIn.replace(/\D/g, '').slice(0, 2);
    const n = parseInt(numDigits, 10);
    if (!Number.isFinite(n) || n < 1 || n > 99 || !numDigits) {
      throw new BadRequestException('Numéro de flocage invalide (1–99).');
    }
    const numNorm = String(n);
    const nameNorm = nameIn
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z\s\-']/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 24);
    if (!nameNorm.length) {
      throw new BadRequestException('Nom de flocage invalide.');
    }
    if (raw.mode === 'player') {
      const players = doc.players ?? [];
      const ok = players.some((line) => {
        const p = parseCatalogPlayerLine(line);
        return p != null && parseInt(p.number, 10) === n && p.name === nameNorm;
      });
      if (!ok) {
        throw new BadRequestException(
          'Joueur ou numéro non reconnu pour ce maillot.',
        );
      }
    }
    return {
      flocageName: nameNorm,
      flocageNumber: numNorm,
      flocageMode: raw.mode,
      flocageFeeTnd: FLOCAGE_SUPPLEMENT_TND,
    };
  }

  async getMenu() {
    const products = await this.productModel
      .find(this.publicVisibilityFilter())
      .select('sku title slug pathSlug mainCategory subCategory')
      .lean()
      .exec();

    type P = (typeof products)[number];
    const byMain = new Map<string, Map<string, P[]>>();

    for (const p of products) {
      if (!byMain.has(p.mainCategory)) byMain.set(p.mainCategory, new Map());
      const subMap = byMain.get(p.mainCategory)!;
      if (!subMap.has(p.subCategory)) subMap.set(p.subCategory, []);
      subMap.get(p.subCategory)!.push(p);
    }

    const mapProducts = (items: P[]) =>
      items
        .sort((x, y) => x.title.localeCompare(y.title))
        .map((x) => {
          const row = x as typeof x & { pathSlug?: string };
          const seg =
            (row.pathSlug?.trim() && slugifyAsciiPathKey(row.pathSlug)) ||
            slugifyAsciiPathKey(slugToSegment(x.slug));
          return {
            sku: x.sku,
            title: x.title,
            pathSlug: seg,
          };
        });

    const catalogRows = await this.catalogCategories.listAll();
    if (catalogRows.length > 0) {
      return {
        categories: catalogRows.map((cat) => ({
          key: cat.key,
          label: cat.label,
          subcategories: cat.subcategories.map((sub) => ({
            key: sub.key,
            label: sub.label,
            products: mapProducts(byMain.get(cat.key)?.get(sub.key) ?? []),
          })),
        })),
      };
    }

    const sortMain = (a: string, b: string) => {
      const ia = MAIN_CATEGORY_ORDER.indexOf(a);
      const ib = MAIN_CATEGORY_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    };

    const categories = [...byMain.keys()].sort(sortMain).map((mainKey) => {
      const subMap = byMain.get(mainKey)!;
      const subcategories = [...subMap.keys()]
        .sort((a, b) => a.localeCompare(b))
        .map((subKey) => ({
          key: subKey,
          label: subCategoryLabel(subKey),
          products: mapProducts(subMap.get(subKey) ?? []),
        }));
      return {
        key: mainKey,
        label: mainCategoryLabel(mainKey),
        subcategories,
      };
    });

    return { categories };
  }

  /** Sous-catégories du catalogue (table admin + menu + produits). */
  async listDistinctSubCategoriesForAdmin(): Promise<
    { key: string; label: string }[]
  > {
    const byKey = new Map<string, string>();

    for (const row of await this.catalogCategories.listSubCategoriesForAdmin()) {
      const label = row.mainLabel
        ? `${row.label} — ${row.mainLabel}`
        : row.label;
      byKey.set(row.key, label);
    }

    const menu = await this.getMenu();
    for (const cat of menu.categories) {
      for (const sub of cat.subcategories) {
        if (!sub.key || byKey.has(sub.key)) continue;
        byKey.set(
          sub.key,
          cat.label ? `${sub.label} — ${cat.label}` : sub.label,
        );
      }
    }

    const keys = await this.productModel.distinct('subCategory', {
      subCategory: { $exists: true, $nin: [null, ''] },
    });
    for (const key of keys) {
      const k = String(key).trim();
      if (!k || byKey.has(k)) continue;
      byKey.set(k, subCategoryLabel(k));
    }

    return [...byKey.entries()]
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  }

  async subCategoryHasProducts(key: string): Promise<boolean> {
    const k = key?.trim();
    if (!k) return false;
    if (await this.catalogCategories.subCategoryExists(k)) return true;
    const n = await this.productModel.countDocuments({ subCategory: k }).exec();
    return n > 0;
  }
}
