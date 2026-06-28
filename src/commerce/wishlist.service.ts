import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ProductsService } from '../products/products.service';
import {
  WishlistItem,
  WishlistItemDocument,
} from './schemas/wishlist-item.schema';

@Injectable()
export class WishlistService {
  constructor(
    @InjectModel(WishlistItem.name)
    private readonly wishlistModel: Model<WishlistItemDocument>,
    private readonly products: ProductsService,
  ) {}

  async listForUser(userId: string): Promise<{ items: unknown[] }> {
    const oid = new Types.ObjectId(userId);
    const rows = await this.wishlistModel
      .find({ userId: oid })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    const skus = rows.map((r) => r.sku);
    const enriched = await this.products.findPublicBySkusOrdered(skus);
    return { items: enriched };
  }

  async add(userId: string, sku: string): Promise<{ ok: true }> {
    const clean = sku.trim();
    if (!clean) throw new BadRequestException('SKU invalide.');
    try {
      await this.products.findBySku(clean);
    } catch {
      throw new NotFoundException('Produit introuvable.');
    }
    const oid = new Types.ObjectId(userId);
    await this.wishlistModel.findOneAndUpdate(
      { userId: oid, sku: clean },
      { $setOnInsert: { userId: oid, sku: clean } },
      { upsert: true, new: true },
    );
    return { ok: true };
  }

  async remove(userId: string, sku: string): Promise<{ ok: true }> {
    const oid = new Types.ObjectId(userId);
    await this.wishlistModel.deleteOne({ userId: oid, sku: sku.trim() });
    return { ok: true };
  }

  async countForUser(userId: string): Promise<number> {
    const oid = new Types.ObjectId(userId);
    return this.wishlistModel.countDocuments({ userId: oid }).exec();
  }

  /** Liste pour l’admin : client + produit favori. */
  async listForAdmin(limit = 500): Promise<{
    rows: {
      id: string;
      createdAt: Date;
      sku: string;
      productTitle: string;
      userEmail: string;
      userName: string;
    }[];
  }> {
    const raw = await this.wishlistModel
      .find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate<{
        email?: string;
        firstName?: string;
        lastName?: string;
      }>('userId', 'email firstName lastName')
      .lean()
      .exec();

    const skus = [...new Set(raw.map((r) => r.sku))];
    const titles = new Map<string, string>();
    for (const s of skus) {
      try {
        const p = (await this.products.findBySku(s)) as { title?: string };
        titles.set(s, String(p.title ?? s));
      } catch {
        titles.set(s, s);
      }
    }

    type LeanWish = WishlistItem & {
      _id: Types.ObjectId;
      createdAt?: Date;
      userId: unknown;
    };
    const rows = (raw as LeanWish[]).map((r) => {
      const u = r.userId;
      const populated =
        u &&
        typeof u === 'object' &&
        u !== null &&
        'email' in u &&
        typeof (u as { email?: unknown }).email === 'string';
      const pu = populated
        ? (u as { email: string; firstName?: string; lastName?: string })
        : null;
      const userName = pu
        ? [pu.firstName, pu.lastName].filter(Boolean).join(' ').trim()
        : '';
      return {
        id: String(r._id),
        createdAt: r.createdAt ?? new Date(0),
        sku: r.sku,
        productTitle: titles.get(r.sku) ?? r.sku,
        userEmail: pu?.email ?? '—',
        userName: userName || '—',
      };
    });

    return { rows };
  }
}
