import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  ProductCollection,
  ProductCollectionDocument,
} from './schemas/product-collection.schema';
import { ProductsService } from './products.service';

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class CollectionsService {
  constructor(
    @InjectModel(ProductCollection.name)
    private readonly collectionModel: Model<ProductCollectionDocument>,
    private readonly products: ProductsService,
  ) {}

  async listAdmin() {
    return this.collectionModel.find().sort({ updatedAt: -1 }).lean().exec();
  }

  async create(data: {
    name: string;
    description?: string;
    imageUrl?: string;
    visible?: boolean;
    skus?: string[];
  }) {
    const slug = slugify(data.name);
    if (!slug) {
      throw new BadRequestException(
        'Nom invalide : utilisez des lettres ou des chiffres pour former l’adresse de la page.',
      );
    }
    const exists = await this.collectionModel.exists({ slug });
    if (exists) {
      throw new ConflictException(
        'Une collection avec ce nom existe déjà (même adresse de page).',
      );
    }
    const skus = await this.resolveSkuList(data.skus ?? []);
    const doc = await this.collectionModel.create({
      name: data.name.trim(),
      slug,
      description: (data.description ?? '').trim(),
      imageUrl: (data.imageUrl ?? '').trim(),
      skus,
      visible: data.visible !== false,
    });
    return doc.toObject();
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      imageUrl: string;
      visible: boolean;
      skus: string[];
    }>,
  ) {
    const set: Record<string, unknown> = {};
    if (data.name !== undefined) {
      const name = data.name.trim();
      set.name = name;
      const newSlug = slugify(name);
      if (!newSlug) {
        throw new BadRequestException(
          'Nom invalide : utilisez des lettres ou des chiffres pour former l’adresse de la page.',
        );
      }
      const other = await this.collectionModel
        .findOne({ slug: newSlug, _id: { $ne: id } })
        .lean()
        .exec();
      if (other) {
        throw new ConflictException(
          'Une autre collection utilise déjà un nom menant à la même URL.',
        );
      }
      set.slug = newSlug;
    }
    if (data.description !== undefined)
      set.description = data.description.trim();
    if (data.imageUrl !== undefined) set.imageUrl = data.imageUrl.trim();
    if (data.visible !== undefined) set.visible = data.visible;
    if (data.skus !== undefined)
      set.skus = await this.resolveSkuList(data.skus);
    if (Object.keys(set).length === 0) {
      return this.getOneAdmin(id);
    }
    const doc = await this.collectionModel
      .findByIdAndUpdate(id, { $set: set }, { new: true })
      .lean()
      .exec();
    if (!doc) throw new NotFoundException();
    return doc;
  }

  async remove(id: string) {
    const r = await this.collectionModel.deleteOne({ _id: id }).exec();
    if (r.deletedCount === 0) throw new NotFoundException();
    return { ok: true as const };
  }

  async addSku(id: string, sku: string) {
    const s = sku.trim();
    if (!s) throw new NotFoundException('SKU vide');
    const canonical = await this.products.resolveCanonicalSku(s);
    if (!canonical) {
      throw new NotFoundException(`Produit inconnu : ${s}`);
    }
    const r = await this.collectionModel
      .updateOne({ _id: id }, { $addToSet: { skus: canonical } })
      .exec();
    if (r.matchedCount === 0) throw new NotFoundException();
    return this.getOneAdmin(id);
  }

  async removeSku(id: string, sku: string) {
    const s = sku.trim();
    if (!s) throw new NotFoundException('SKU vide');
    const canonical = await this.products.resolveCanonicalSku(s);
    const toRemove = [...new Set([s, ...(canonical ? [canonical] : [])])];
    const r = await this.collectionModel
      .updateOne({ _id: id }, { $pullAll: { skus: toRemove } })
      .exec();
    if (r.matchedCount === 0) throw new NotFoundException();
    return this.getOneAdmin(id);
  }

  async getOneAdmin(id: string) {
    const doc = await this.collectionModel.findById(id).lean().exec();
    if (!doc) throw new NotFoundException();
    return doc;
  }

  /** Aperçus pour la page d’accueil (sans produits). */
  async listPublicSummaries() {
    /** `$ne: false` inclut les docs sans champ `visible` (legacy / import), comme le défaut Mongoose `true`. */
    const docs = await this.collectionModel
      .find({ visible: { $ne: false } })
      .sort({ updatedAt: -1 })
      .select('name slug description imageUrl skus visible')
      .lean()
      .exec();
    return docs.map((d) => ({
      name: d.name,
      slug: d.slug,
      description: d.description ?? '',
      imageUrl: d.imageUrl ?? '',
      productCount: Array.isArray(d.skus) ? d.skus.length : 0,
    }));
  }

  /** Listes déroulantes admin (promos ciblant une collection). */
  async listSlugsForAdmin(): Promise<{ slug: string; name: string }[]> {
    const docs = await this.collectionModel
      .find()
      .select('slug name')
      .sort({ name: 1 })
      .lean()
      .exec();
    return docs.map((d) => ({
      slug: d.slug,
      name: d.name,
    }));
  }

  async slugExists(slug: string): Promise<boolean> {
    const s = slug?.trim().toLowerCase();
    if (!s) return false;
    const n = await this.collectionModel.countDocuments({ slug: s }).exec();
    return n > 0;
  }

  private async resolveSkuList(raw: string[]): Promise<string[]> {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
      const trimmed = String(item ?? '').trim();
      if (!trimmed) continue;
      const canonical = await this.products.resolveCanonicalSku(trimmed);
      const sku = canonical ?? trimmed.toUpperCase();
      if (seen.has(sku)) continue;
      if (!canonical) {
        throw new NotFoundException(`Produit inconnu : ${trimmed}`);
      }
      seen.add(sku);
      out.push(sku);
    }
    return out;
  }

  async findPublicBySlug(slug: string) {
    const doc = await this.collectionModel
      .findOne({
        slug: slug.trim().toLowerCase(),
        visible: { $ne: false },
      })
      .lean()
      .exec();
    if (!doc) throw new NotFoundException();
    const products = await this.products.findPublicBySkusOrdered(
      doc.skus ?? [],
    );
    return {
      name: doc.name,
      description: doc.description,
      imageUrl: doc.imageUrl,
      products,
    };
  }
}
