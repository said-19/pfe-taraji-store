import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { Model } from 'mongoose';
import { colorVariationsFromJsonInput } from './color-variations.util';
import { CatalogJsonFile } from './products-json.types';
import { slugifyAsciiPathKey, slugToSegment } from './products-slug.util';
import { Product } from './schemas/product.schema';
import type { ProductDocument } from './schemas/product.schema';

@Injectable()
export class ProductsSyncService implements OnModuleInit {
  private readonly logger = new Logger(ProductsSyncService.name);

  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const existing = await this.productModel.estimatedDocumentCount().exec();
      if (existing > 0) {
        this.logger.log(
          `Sync auto ignorée (catalogue déjà présent en base: ${existing}).`,
        );
        return;
      }
      await this.syncFromJsonIfPresent();
    } catch (e) {
      this.logger.warn(`Sync produits au démarrage ignorée : ${String(e)}`);
    }
  }

  async syncFromJsonIfPresent(): Promise<number> {
    const path = join(process.cwd(), 'data', 'products.json');
    if (!existsSync(path)) {
      this.logger.warn(`Fichier absent : ${path} (sync ignorée).`);
      return 0;
    }
    let raw: CatalogJsonFile;
    try {
      raw = JSON.parse(readFileSync(path, 'utf8')) as CatalogJsonFile;
    } catch (e) {
      this.logger.error(`Lecture products.json impossible : ${String(e)}`);
      return 0;
    }
    const items = raw.items ?? [];
    let n = 0;
    for (const item of items) {
      if (!item.sku?.trim()) continue;
      const pathSlugRaw =
        item.pathSlug?.trim() || slugToSegment(item.slug ?? '');
      const pathSlug = slugifyAsciiPathKey(pathSlugRaw);
      const sizeStock = (item.sizeStock ?? [])
        .map((x) => ({
          size: String(x.size ?? '')
            .trim()
            .replace(/\s+/g, ' '),
          stock: Math.max(0, Math.floor(Number(x.stock) || 0)),
        }))
        .filter((x) => x.size);
      const stockFromSizes = sizeStock.reduce((a, x) => a + x.stock, 0);
      const stock =
        sizeStock.length > 0
          ? stockFromSizes
          : Math.max(0, Math.floor(Number(item.stock) || 0));
      const colors = item.colors ?? [];
      const colorVariations = colorVariationsFromJsonInput(
        item.colorVariations,
        colors,
        sizeStock,
      );
      await this.productModel.updateOne(
        { sku: item.sku },
        {
          $set: {
            sku: item.sku,
            title: item.title,
            slug: item.slug ?? '',
            pathSlug,
            description: item.description ?? '',
            longDescription: item.longDescription ?? item.description ?? '',
            compositionCare: item.compositionCare ?? [],
            sizeFitLabel: item.sizeFitLabel ?? '',
            sizeFitText: item.sizeFitText ?? '',
            price: Number(item.price) || 0,
            currency: item.currency ?? 'TND',
            mainCategory: item.mainCategory,
            subCategory: item.subCategory,
            sizes: item.sizes ?? [],
            colors,
            colorVariations,
            stock,
            brand: item.brand,
            isFeatured: !!item.isFeatured,
            isNew: !!item.isNew,
            visible: true,
            tags: item.tags ?? [],
            sizeStock,
            legacyId: item.id,
            reference: String(item.reference ?? '').trim(),
            players: item.player ?? [],
          },
          $setOnInsert: {
            imageUrl: '',
            imageGalleryUrls: [],
            imagesByColor: {},
          },
        },
        { upsert: true },
      );
      n += 1;
    }
    this.logger.log(`Sync produits depuis JSON : ${n} article(s).`);
    return n;
  }
}
