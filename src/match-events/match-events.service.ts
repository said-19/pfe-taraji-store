import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { OrderDocument, OrderLine } from '../commerce/schemas/order.schema';
import {
  ProductCollection,
  ProductCollectionDocument,
} from '../products/schemas/product-collection.schema';
import {
  MatchEventEntry,
  MatchEventEntryDocument,
} from './schemas/match-event-entry.schema';
import {
  MatchEventOrder,
  MatchEventOrderDocument,
} from './schemas/match-event-order.schema';
import { MatchEvent, MatchEventDocument } from './schemas/match-event.schema';

const COUNTABLE_ORDER_STATUSES = [
  'paid',
  'pending',
  'confirmed',
  'preparing',
  'shipped',
  'out_for_delivery',
  'delivered',
] as const;

export type MatchEventPhase = 'upcoming' | 'live' | 'ended';

export type MatchEventDto = {
  _id: string;
  name: string;
  opponent: string;
  competition: string;
  preMatchStartsAt: string;
  kickoffAt: string;
  postMatchEndsAt: string;
  pointsMultiplier: number;
  prizeDescription: string;
  collectionSlug: string;
  opponentCrestUrl: string;
  bannerImageUrl: string;
  isActive: boolean;
  phase: MatchEventPhase;
  collectionName?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type LeaderboardRow = {
  rank: number;
  name: string;
  points: number;
  totalSpentTnd: number;
  orderCount: number;
};

@Injectable()
export class MatchEventsService {
  constructor(
    @InjectModel(MatchEvent.name)
    private readonly eventModel: Model<MatchEventDocument>,
    @InjectModel(MatchEventEntry.name)
    private readonly entryModel: Model<MatchEventEntryDocument>,
    @InjectModel(MatchEventOrder.name)
    private readonly orderLogModel: Model<MatchEventOrderDocument>,
    @InjectModel(ProductCollection.name)
    private readonly collectionModel: Model<ProductCollectionDocument>,
  ) {}

  private resolvePhase(
    event: Pick<
      MatchEvent,
      'preMatchStartsAt' | 'kickoffAt' | 'postMatchEndsAt'
    >,
    now = new Date(),
  ): MatchEventPhase {
    if (now < event.preMatchStartsAt) return 'upcoming';
    if (now > event.postMatchEndsAt) return 'ended';
    return 'live';
  }

  private toDto(
    doc: MatchEventDocument | Record<string, unknown>,
    extra?: { collectionName?: string },
  ): MatchEventDto {
    const raw = doc as MatchEvent & { _id: Types.ObjectId };
    return {
      _id: String(raw._id),
      name: raw.name,
      opponent: raw.opponent,
      competition: raw.competition ?? '',
      preMatchStartsAt: new Date(raw.preMatchStartsAt).toISOString(),
      kickoffAt: new Date(raw.kickoffAt).toISOString(),
      postMatchEndsAt: new Date(raw.postMatchEndsAt).toISOString(),
      pointsMultiplier: Number(raw.pointsMultiplier) || 1,
      prizeDescription: raw.prizeDescription ?? '',
      collectionSlug: raw.collectionSlug,
      opponentCrestUrl: raw.opponentCrestUrl ?? '',
      bannerImageUrl: raw.bannerImageUrl ?? '',
      isActive: raw.isActive !== false,
      phase: this.resolvePhase(raw),
      collectionName: extra?.collectionName,
      createdAt: (doc as { createdAt?: Date }).createdAt?.toISOString(),
      updatedAt: (doc as { updatedAt?: Date }).updatedAt?.toISOString(),
    };
  }

  private parseDate(value: string, label: string): Date {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException(`Date invalide : ${label}.`);
    }
    return d;
  }

  private async collectionNameForSlug(
    slug: string,
  ): Promise<string | undefined> {
    const col = await this.collectionModel
      .findOne({ slug: slug.trim().toLowerCase() })
      .lean()
      .exec();
    return col?.name;
  }

  async listAdmin(): Promise<MatchEventDto[]> {
    const rows = await this.eventModel
      .find()
      .sort({ kickoffAt: -1 })
      .lean()
      .exec();
    const slugs = [...new Set(rows.map((r) => r.collectionSlug))];
    const cols = await this.collectionModel
      .find({ slug: { $in: slugs } })
      .lean()
      .exec();
    const nameBySlug = new Map(cols.map((c) => [c.slug, c.name]));
    return rows.map((r) =>
      this.toDto(r, { collectionName: nameBySlug.get(r.collectionSlug) }),
    );
  }

  async getOneAdmin(id: string): Promise<MatchEventDto> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Événement introuvable.');
    }
    const doc = await this.eventModel.findById(id).lean().exec();
    if (!doc) throw new NotFoundException('Événement introuvable.');
    const collectionName = await this.collectionNameForSlug(doc.collectionSlug);
    return this.toDto(doc, { collectionName });
  }

  async create(body: {
    name: string;
    opponent: string;
    competition?: string;
    preMatchStartsAt: string;
    kickoffAt: string;
    postMatchEndsAt: string;
    pointsMultiplier?: number;
    prizeDescription?: string;
    collectionSlug: string;
    opponentCrestUrl?: string;
    bannerImageUrl?: string;
    isActive?: boolean;
  }): Promise<MatchEventDto> {
    const name = body.name?.trim();
    const opponent = body.opponent?.trim();
    const collectionSlug = body.collectionSlug?.trim().toLowerCase();
    if (!name) throw new BadRequestException('Nom de l’événement requis.');
    if (!opponent) throw new BadRequestException('Adversaire requis.');
    if (!collectionSlug) {
      throw new BadRequestException('Collection liée requise.');
    }
    const col = await this.collectionModel
      .findOne({ slug: collectionSlug })
      .exec();
    if (!col) {
      throw new BadRequestException(
        'Collection introuvable. Créez-la d’abord dans Collections.',
      );
    }
    const preMatchStartsAt = this.parseDate(
      body.preMatchStartsAt,
      'début pré-match',
    );
    const kickoffAt = this.parseDate(body.kickoffAt, 'coup d’envoi');
    const postMatchEndsAt = this.parseDate(
      body.postMatchEndsAt,
      'fin post-match',
    );
    if (preMatchStartsAt >= postMatchEndsAt) {
      throw new BadRequestException(
        'La fin post-match doit être après le début pré-match.',
      );
    }
    const multiplier = Math.max(
      1,
      Math.floor(Number(body.pointsMultiplier) || 1),
    );
    const doc = await this.eventModel.create({
      name,
      opponent,
      competition: (body.competition ?? '').trim(),
      preMatchStartsAt,
      kickoffAt,
      postMatchEndsAt,
      pointsMultiplier: multiplier,
      prizeDescription: (body.prizeDescription ?? '').trim(),
      collectionSlug,
      opponentCrestUrl: (body.opponentCrestUrl ?? '').trim(),
      bannerImageUrl: (body.bannerImageUrl ?? '').trim(),
      isActive: body.isActive !== false,
    });
    return this.toDto(doc.toObject(), { collectionName: col.name });
  }

  async update(
    id: string,
    body: Partial<{
      name: string;
      opponent: string;
      competition: string;
      preMatchStartsAt: string;
      kickoffAt: string;
      postMatchEndsAt: string;
      pointsMultiplier: number;
      prizeDescription: string;
      collectionSlug: string;
      opponentCrestUrl: string;
      bannerImageUrl: string;
      isActive: boolean;
    }>,
  ): Promise<MatchEventDto> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Événement introuvable.');
    }
    const doc = await this.eventModel.findById(id).exec();
    if (!doc) throw new NotFoundException('Événement introuvable.');

    if (body.name !== undefined) doc.name = body.name.trim();
    if (body.opponent !== undefined) doc.opponent = body.opponent.trim();
    if (body.competition !== undefined) {
      doc.competition = body.competition.trim();
    }
    if (body.preMatchStartsAt !== undefined) {
      doc.preMatchStartsAt = this.parseDate(
        body.preMatchStartsAt,
        'début pré-match',
      );
    }
    if (body.kickoffAt !== undefined) {
      doc.kickoffAt = this.parseDate(body.kickoffAt, 'coup d’envoi');
    }
    if (body.postMatchEndsAt !== undefined) {
      doc.postMatchEndsAt = this.parseDate(
        body.postMatchEndsAt,
        'fin post-match',
      );
    }
    if (body.pointsMultiplier !== undefined) {
      doc.pointsMultiplier = Math.max(
        1,
        Math.floor(Number(body.pointsMultiplier) || 1),
      );
    }
    if (body.prizeDescription !== undefined) {
      doc.prizeDescription = body.prizeDescription.trim();
    }
    if (body.collectionSlug !== undefined) {
      const slug = body.collectionSlug.trim().toLowerCase();
      if (!slug) throw new BadRequestException('Collection invalide.');
      const col = await this.collectionModel.findOne({ slug }).exec();
      if (!col) throw new BadRequestException('Collection introuvable.');
      doc.collectionSlug = slug;
    }
    if (body.opponentCrestUrl !== undefined) {
      doc.opponentCrestUrl = body.opponentCrestUrl.trim();
    }
    if (body.bannerImageUrl !== undefined) {
      doc.bannerImageUrl = body.bannerImageUrl.trim();
    }
    if (body.isActive !== undefined) doc.isActive = body.isActive;

    if (doc.preMatchStartsAt >= doc.postMatchEndsAt) {
      throw new BadRequestException(
        'La fin post-match doit être après le début pré-match.',
      );
    }

    await doc.save();
    const collectionName = await this.collectionNameForSlug(doc.collectionSlug);
    return this.toDto(doc.toObject(), { collectionName });
  }

  async remove(id: string): Promise<{ ok: true }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Événement introuvable.');
    }
    const oid = new Types.ObjectId(id);
    const doc = await this.eventModel.findByIdAndDelete(oid).exec();
    if (!doc) throw new NotFoundException('Événement introuvable.');
    await this.entryModel.deleteMany({ eventId: oid }).exec();
    await this.orderLogModel.deleteMany({ eventId: oid }).exec();
    return { ok: true };
  }

  async getActivePublic(): Promise<MatchEventDto | null> {
    const now = new Date();
    const doc = await this.eventModel
      .findOne({
        isActive: true,
        preMatchStartsAt: { $lte: now },
        postMatchEndsAt: { $gte: now },
      })
      .sort({ kickoffAt: 1 })
      .lean()
      .exec();
    if (!doc) return null;
    const collectionName = await this.collectionNameForSlug(doc.collectionSlug);
    return this.toDto(doc, { collectionName });
  }

  async getOnePublic(id: string): Promise<MatchEventDto> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Événement introuvable.');
    }
    const doc = await this.eventModel
      .findOne({ _id: id, isActive: true })
      .lean()
      .exec();
    if (!doc) throw new NotFoundException('Événement introuvable.');
    const collectionName = await this.collectionNameForSlug(doc.collectionSlug);
    return this.toDto(doc, { collectionName });
  }

  async leaderboardPublic(
    eventId: string,
    limit = 20,
    options?: { admin?: boolean },
  ): Promise<{ event: MatchEventDto; leaders: LeaderboardRow[] }> {
    const event = options?.admin
      ? await this.getOneAdmin(eventId)
      : await this.getOnePublic(eventId);
    const oid = new Types.ObjectId(eventId);
    type Agg = {
      points: number;
      totalSpentTnd: number;
      orderCount: number;
      displayName?: string;
    };
    const rows = (await this.entryModel
      .aggregate([
        { $match: { eventId: oid, points: { $gt: 0 } } },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'u',
          },
        },
        {
          $addFields: {
            displayName: {
              $trim: {
                input: {
                  $concat: [
                    { $ifNull: [{ $arrayElemAt: ['$u.firstName', 0] }, ''] },
                    ' ',
                    { $ifNull: [{ $arrayElemAt: ['$u.lastName', 0] }, ''] },
                  ],
                },
              },
            },
          },
        },
        { $sort: { points: -1, totalSpentTnd: -1, orderCount: -1 } },
        { $limit: Math.min(100, Math.max(1, limit)) },
      ])
      .exec()) as Agg[];

    const leaders: LeaderboardRow[] = rows.map((r, i) => {
      const raw = String(r.displayName ?? '').trim();
      return {
        rank: i + 1,
        name: raw.slice(0, 120) || 'Supporter Taraji',
        points: Number(r.points) || 0,
        totalSpentTnd: Math.round(Number(r.totalSpentTnd) * 100) / 100,
        orderCount: Number(r.orderCount) || 0,
      };
    });

    return { event, leaders };
  }

  async formOptions(): Promise<{
    collections: { slug: string; name: string }[];
  }> {
    const cols = await this.collectionModel
      .find()
      .sort({ name: 1 })
      .select('slug name')
      .lean()
      .exec();
    return {
      collections: cols.map((c) => ({ slug: c.slug, name: c.name })),
    };
  }

  /** Attribue les points pour une commande éligible (idempotent). */
  async awardPointsFromOrder(order: OrderDocument): Promise<void> {
    if (!order.userId) return;
    if (
      !COUNTABLE_ORDER_STATUSES.includes(
        order.status as (typeof COUNTABLE_ORDER_STATUSES)[number],
      )
    ) {
      return;
    }

    const now = new Date();
    const events = await this.eventModel
      .find({
        isActive: true,
        preMatchStartsAt: { $lte: now },
        postMatchEndsAt: { $gte: now },
      })
      .lean()
      .exec();
    if (events.length === 0) return;

    const slugs = [...new Set(events.map((e) => e.collectionSlug))];
    const collections = await this.collectionModel
      .find({ slug: { $in: slugs } })
      .lean()
      .exec();
    const skuSetBySlug = new Map<string, Set<string>>();
    for (const col of collections) {
      skuSetBySlug.set(
        col.slug,
        new Set((col.skus ?? []).map((s) => s.trim().toUpperCase())),
      );
    }

    const userId = order.userId;
    const orderId = order._id;

    for (const event of events) {
      const skuSet = skuSetBySlug.get(event.collectionSlug);
      if (!skuSet || skuSet.size === 0) continue;

      const already = await this.orderLogModel.exists({
        eventId: event._id,
        orderId,
      });
      if (already) continue;

      let collectionSpentTnd = 0;
      for (const line of order.items ?? []) {
        const sku = String(line.sku ?? '')
          .trim()
          .toUpperCase();
        if (!skuSet.has(sku)) continue;
        const qty = Math.max(0, Number(line.qty) || 0);
        const unit = Number(line.unitPrice) || 0;
        collectionSpentTnd += unit * qty;
      }
      collectionSpentTnd = Math.round(collectionSpentTnd * 100) / 100;
      if (collectionSpentTnd <= 0) continue;

      const basePoints = Math.floor(collectionSpentTnd);
      const points = basePoints * (Number(event.pointsMultiplier) || 1);
      if (points <= 0) continue;

      try {
        await this.orderLogModel.create({
          eventId: event._id,
          orderId,
          userId,
          points,
          collectionSpentTnd,
        });
      } catch {
        continue;
      }

      await this.entryModel.findOneAndUpdate(
        { eventId: event._id, userId },
        {
          $inc: {
            points,
            totalSpentTnd: collectionSpentTnd,
            orderCount: 1,
          },
        },
        { upsert: true, new: true },
      );
    }
  }
}
