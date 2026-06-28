import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { MailService } from '../mail/mail.service';
import { MatchEventsService } from '../match-events/match-events.service';
import { ProductsService } from '../products/products.service';
import {
  SiteLayout,
  SiteLayoutDocument,
} from '../cms/schemas/site-layout.schema';
import {
  computeGoalDiscountTnd,
  computeShippingFeeTnd,
  payloadToCheckoutConfig,
  resolveCouponDiscountTnd,
} from './checkout-layout.util';
import { Order, OrderDocument, OrderLine } from './schemas/order.schema';
import { SmsService } from './sms.service';

export const COD_DELIVERY_FEE_TND = 8;

const SITE_LAYOUT_KEY = 'default';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(SiteLayout.name)
    private readonly siteLayoutModel: Model<SiteLayoutDocument>,
    private readonly products: ProductsService,
    private readonly mail: MailService,
    private readonly sms: SmsService,
    private readonly matchEvents: MatchEventsService,
  ) {}

  private async readCheckoutLayoutConfig() {
    const doc = await this.siteLayoutModel
      .findOne({ key: SITE_LAYOUT_KEY })
      .lean()
      .exec();
    const raw = doc?.payload as Record<string, unknown> | undefined;
    return payloadToCheckoutConfig(raw);
  }

  private async consumePromoCode(code: string): Promise<void> {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;
    await this.siteLayoutModel
      .updateOne(
        { key: SITE_LAYOUT_KEY },
        { $pull: { 'payload.promoCodes': { code: normalized } } },
      )
      .exec();
  }

  async createManualOrder(body: {
    items: { sku: string; qty: number }[];
    email?: string;
    userId?: string;
    note?: string;
  }): Promise<OrderDocument> {
    const lines: OrderLine[] = [];
    let total = 0;
    for (const row of body.items) {
      const line = await this.products.getCatalogLine(row.sku);
      if (!line) continue;
      const qty = Math.max(1, Math.floor(row.qty));
      lines.push({
        sku: line.sku,
        title: line.title,
        qty,
        unitPrice: line.price,
      });
      total += line.price * qty;
    }
    if (lines.length === 0) {
      throw new BadRequestException(
        'Aucune ligne valide (SKU inconnus ou quantités invalides).',
      );
    }
    const subtotal = Math.round(total * 100) / 100;
    const userOid =
      body.userId && Types.ObjectId.isValid(body.userId)
        ? new Types.ObjectId(body.userId)
        : undefined;
    const doc = await this.orderModel.create({
      userId: userOid,
      email: body.email?.toLowerCase().trim(),
      items: lines,
      subtotalTnd: subtotal,
      shippingFeeTnd: 0,
      totalTnd: subtotal,
      paymentMethod: 'manual',
      status: 'paid',
      note: body.note,
    });

    for (const line of lines) {
      await this.products.applySale(line.sku, line.qty);
    }
    return doc;
  }

  /** Finalise le paiement en ligne des articles (statut confirmé, e-mail client). Le stock est déjà décrémenté à la création. */
  private async applyOnlineArticlesPayment(
    doc: OrderDocument,
    options?: { simulatedCard?: boolean },
  ): Promise<void> {
    if (
      doc.paymentMethod !== 'clic_to_pay' &&
      doc.paymentMethod !== 'online_products_cod_8'
    ) {
      throw new BadRequestException(
        'Cette commande n’est pas en paiement en ligne.',
      );
    }
    if (doc.status !== 'awaiting_payment') {
      throw new BadRequestException(`Statut incompatible (${doc.status}).`);
    }
    doc.status = 'confirmed';
    await doc.save();
    void this.matchEvents.awardPointsFromOrder(doc);

    const email = doc.email?.trim();
    if (email) {
      const linesText = this.mail.orderLinesText(doc.items);
      const linesHtml = this.mail.orderLinesHtml(doc.items);
      const sub = doc.subtotalTnd ?? 0;
      const ship = doc.shippingFeeTnd ?? 0;
      const courierNote =
        doc.paymentMethod === 'online_products_cod_8'
          ? `\n\nRappel : à la livraison, remettez ${ship.toFixed(2)} TND en espèces au livreur (frais de livraison).`
          : '';
      const simLine = options?.simulatedCard
        ? '\n\nPaiement en ligne : traité et validé.'
        : '';
      const simHtml = options?.simulatedCard
        ? `<p><strong>Paiement en ligne :</strong> accepté et validé.</p>`
        : '';
      const text = `Bonjour,\n\nVotre commande est confirmée.\nPaiement en ligne des articles : OK.${simLine}\n\nArticles :\n${linesText}\n\nArticles payés en ligne : ${sub.toFixed(2)} TND${courierNote}\n\nMerci pour votre confiance.\n\n— Taraji Store`;
      const htmlCourier =
        doc.paymentMethod === 'online_products_cod_8'
          ? `<p><strong>Rappel :</strong> à la livraison, <strong>${ship.toFixed(2)} TND</strong> en espèces au livreur (livraison).</p>`
          : '';
      const html = `<p>Bonjour,</p><p>Votre commande est <strong>confirmée</strong>.</p>${simHtml}<p><strong>Paiement en ligne des articles</strong> : enregistré.</p><table style="width:100%;border-collapse:collapse;margin:12px 0">${linesHtml}</table><p>Articles réglés en ligne : <strong>${sub.toFixed(2)} TND</strong></p>${htmlCourier}<p>Merci pour votre confiance.<br/>— Taraji Store</p>`;
      void this.mail.sendOrderMail(
        email,
        options?.simulatedCard
          ? 'Taraji Store — Commande confirmée (paiement validé)'
          : 'Taraji Store — Commande confirmée (paiement en ligne)',
        text,
        html,
      );
    }
  }

  async checkoutClient(
    userId: string | undefined,
    body: {
      items: {
        sku: string;
        qty: number;
        size?: string;
        color?: string;
        flocage?: { mode: 'player' | 'custom'; name: string; number: string };
      }[];
      paymentMethod: 'online_products_cod_8' | 'cash_on_delivery';
      deliveryFullName: string;
      deliveryPhone: string;
      deliveryAddressLine: string;
      deliveryCity: string;
      email?: string;
      /** Si true avec paiement en ligne : finalise tout de suite. */
      simulateOnlineCard?: boolean;
      couponCode?: string;
    },
    role?: string,
  ): Promise<OrderDocument> {
    if (role === 'ADMIN') {
      throw new ForbiddenException(
        'Les comptes administrateur ne peuvent pas passer commande sur la boutique.',
      );
    }
    if (!body.items?.length) {
      throw new BadRequestException('Panier vide.');
    }
    if (
      body.paymentMethod !== 'online_products_cod_8' &&
      body.paymentMethod !== 'cash_on_delivery'
    ) {
      throw new BadRequestException('Mode de paiement invalide.');
    }
    const uid =
      userId && Types.ObjectId.isValid(userId)
        ? new Types.ObjectId(userId)
        : undefined;
    const lines: OrderLine[] = [];
    let subtotal = 0;

    for (const row of body.items) {
      const cat = await this.products.getCatalogLineForOrder(row.sku, {
        size: row.size,
      });
      if (!cat) {
        throw new BadRequestException(`Produit inconnu : ${row.sku}`);
      }
      const qty = Math.max(1, Math.floor(Number(row.qty)));
      if (qty > cat.stock) {
        throw new BadRequestException(
          `Stock insuffisant pour ${cat.title} (${cat.sku}).`,
        );
      }
      const flocage = await this.products.resolveFlocageForOrder(
        row.sku,
        row.flocage,
      );
      const unitPrice = flocage
        ? Math.round((cat.unitPrice + flocage.flocageFeeTnd) * 100) / 100
        : cat.unitPrice;
      lines.push({
        sku: cat.sku,
        title: cat.title,
        qty,
        unitPrice,
        size: row.size?.trim() || undefined,
        color: row.color?.trim() || undefined,
        ...(flocage
          ? {
              flocageName: flocage.flocageName,
              flocageNumber: flocage.flocageNumber,
              flocageMode: flocage.flocageMode,
              flocageFeeTnd: flocage.flocageFeeTnd,
            }
          : {}),
      });
      subtotal += unitPrice * qty;
    }

    subtotal = Math.round(subtotal * 100) / 100;
    const layoutCfg = await this.readCheckoutLayoutConfig();
    const couponRaw = body.couponCode?.trim() ?? '';
    let targetedSubtotal = 0;
    if (couponRaw) {
      const codeUp = couponRaw.toUpperCase();
      const row = layoutCfg.promoCodes.find(
        (x) => x.active !== false && x.code === codeUp,
      );
      if (row) {
        const hasTargets =
          (row.targetSkus?.length ?? 0) > 0 ||
          (row.targetMainCategories?.length ?? 0) > 0 ||
          (row.targetSubCategories?.length ?? 0) > 0 ||
          (row.targetCollections?.length ?? 0) > 0;
        if (hasTargets) {
          const facts = await this.products.listPromoFactsForSkus(
            lines.map((l) => l.sku),
          );
          const skuSet = new Set(
            (row.targetSkus ?? []).map((x) => x.toUpperCase()),
          );
          const mainSet = new Set(row.targetMainCategories ?? []);
          const subSet = new Set(row.targetSubCategories ?? []);
          const colSet = new Set(
            (row.targetCollections ?? []).map((x) => x.toLowerCase()),
          );
          for (const line of lines) {
            const fact = facts.get(String(line.sku).trim().toUpperCase());
            if (!fact) continue;
            const matched =
              skuSet.has(String(line.sku).trim().toUpperCase()) ||
              (fact.mainCategory ? mainSet.has(fact.mainCategory) : false) ||
              (fact.subCategory ? subSet.has(fact.subCategory) : false) ||
              (fact.collectionSlug
                ? colSet.has(fact.collectionSlug.toLowerCase())
                : false);
            if (matched) targetedSubtotal += line.unitPrice * line.qty;
          }
          targetedSubtotal = Math.round(targetedSubtotal * 100) / 100;
        }
      }
    }
    const { discountTnd: couponDiscountTnd, matchedCode: couponCodeStored } =
      resolveCouponDiscountTnd(
        subtotal,
        couponRaw || undefined,
        layoutCfg.promoCodes,
        targetedSubtotal,
      );
    if (couponRaw && !couponCodeStored) {
      const codeUp = couponRaw.toUpperCase();
      const row = layoutCfg.promoCodes.find(
        (x) => x.active !== false && x.code === codeUp,
      );
      if (row) {
        const hasTargets =
          (row.targetSkus?.length ?? 0) > 0 ||
          (row.targetMainCategories?.length ?? 0) > 0 ||
          (row.targetSubCategories?.length ?? 0) > 0 ||
          (row.targetCollections?.length ?? 0) > 0;
        if (!hasTargets) {
          throw new BadRequestException(
            'Ce code promo doit cibler des produits ou catégories.',
          );
        }
        if (targetedSubtotal <= 0) {
          throw new BadRequestException(
            'Aucun article éligible dans votre panier pour ce code promo.',
          );
        }
      }
    }
    if (couponRaw && !couponCodeStored) {
      throw new BadRequestException('Code promo invalide ou inactif.');
    }
    if (couponCodeStored) {
      const normalizedEmail = body.email?.trim().toLowerCase();
      if (normalizedEmail) {
        const alreadyUsedByClient = await this.orderModel.exists({
          email: normalizedEmail,
          couponCode: couponCodeStored,
        });
        if (alreadyUsedByClient) {
          throw new BadRequestException(
            'Code promo déjà utilisé pour ce client.',
          );
        }
      }
    }
    const subtotalAfterCoupon =
      Math.round((subtotal - couponDiscountTnd) * 100) / 100;
    const { goalDiscountTnd, goalDiscountApplied } = computeGoalDiscountTnd(
      subtotalAfterCoupon,
      layoutCfg,
    );
    const subtotalAfterGoal =
      Math.round((subtotalAfterCoupon - goalDiscountTnd) * 100) / 100;
    const { shippingFeeTnd, freeShippingApplied } = computeShippingFeeTnd(
      subtotalAfterGoal,
      layoutCfg,
      COD_DELIVERY_FEE_TND,
    );
    const totalTnd =
      Math.round((subtotalAfterGoal + shippingFeeTnd) * 100) / 100;
    const isOnlineProducts = body.paymentMethod === 'online_products_cod_8';
    const status = isOnlineProducts ? 'awaiting_payment' : 'pending';
    const onlineCheckoutTnd = isOnlineProducts ? subtotalAfterGoal : 0;
    const courierCashDueTnd = isOnlineProducts ? shippingFeeTnd : totalTnd;

    const normalizedDeliveryPhone = this.normalizeDeliveryPhone(
      body.deliveryPhone.trim(),
    );
    const publicOrderNumber = new Types.ObjectId().toHexString();
    const doc = await this.orderModel.create({
      orderNumber: publicOrderNumber,
      ...(uid ? { userId: uid } : {}),
      email: body.email?.toLowerCase().trim(),
      items: lines,
      subtotalTnd: subtotalAfterGoal,
      couponDiscountTnd:
        couponDiscountTnd + goalDiscountTnd > 0
          ? couponDiscountTnd + goalDiscountTnd
          : undefined,
      couponCode: couponCodeStored,
      freeShippingApplied,
      shippingFeeTnd,
      totalTnd,
      paymentMethod: body.paymentMethod,
      onlineCheckoutTnd,
      courierCashDueTnd,
      deliveryFullName: body.deliveryFullName.trim(),
      deliveryPhone: normalizedDeliveryPhone,
      deliveryAddressLine: body.deliveryAddressLine.trim(),
      deliveryCity: body.deliveryCity.trim(),
      status,
    });
    if (couponCodeStored) {
      await this.consumePromoCode(couponCodeStored);
    }

    for (const line of lines) {
      await this.products.applySale(line.sku, line.qty, { size: line.size });
    }

    if (body.paymentMethod === 'cash_on_delivery') {
      doc.status = 'confirmed';
      await doc.save();
      void this.matchEvents.awardPointsFromOrder(doc);
    }

    if (isOnlineProducts && body.simulateOnlineCard === true) {
      const reloaded = await this.orderModel.findById(doc._id).exec();
      if (reloaded) {
        await this.applyOnlineArticlesPayment(reloaded, {
          simulatedCard: true,
        });
      }
    }

    const email = body.email?.trim();
    if (email) {
      const linesText = this.mail.orderLinesText(doc.items);
      const linesHtml = this.mail.orderLinesHtml(doc.items);
      const addr = [doc.deliveryFullName, doc.deliveryPhone, doc.deliveryCity]
        .filter(Boolean)
        .join(' — ');
      const couponTxt =
        couponDiscountTnd > 0
          ? `\nSous-total catalogue : ${subtotal.toFixed(2)} TND\nCode promo ${couponCodeStored ?? ''} : -${couponDiscountTnd.toFixed(2)} TND`
          : '';
      const couponHtml =
        couponDiscountTnd > 0
          ? `<p>Sous-total catalogue : <strong>${subtotal.toFixed(2)} TND</strong><br/>Code promo <strong>${couponCodeStored ?? ''}</strong> : <strong>-${couponDiscountTnd.toFixed(2)} TND</strong></p>`
          : '';
      const goalTxt =
        goalDiscountApplied && goalDiscountTnd > 0
          ? `\nRemise objectif atteint : -${goalDiscountTnd.toFixed(2)} TND`
          : '';
      const goalHtml =
        goalDiscountApplied && goalDiscountTnd > 0
          ? `<p>Remise objectif atteint : <strong>-${goalDiscountTnd.toFixed(2)} TND</strong></p>`
          : '';
      const shipTxt =
        freeShippingApplied && shippingFeeTnd <= 0
          ? '\nFrais de livraison : offerts (objectif atteint)'
          : `\nFrais de livraison : ${shippingFeeTnd.toFixed(2)} TND`;
      const shipHtml =
        freeShippingApplied && shippingFeeTnd <= 0
          ? '<p>Frais de livraison : <strong>offerts</strong> (objectif atteint)</p>'
          : `<p>Frais de livraison : <strong>${shippingFeeTnd.toFixed(2)} TND</strong></p>`;
      if (body.paymentMethod === 'cash_on_delivery') {
        const text = `Bonjour,\n\nVotre commande est confirmée.\nMode : vous réglez au livreur le montant total (articles + livraison).\n\nLivraison : ${addr}\n\nArticles :\n${linesText}${couponTxt}${goalTxt}\nMontant articles : ${subtotalAfterGoal.toFixed(2)} TND${shipTxt}\nTotal à remettre au livreur : ${totalTnd.toFixed(2)} TND\n\n— Taraji Store`;
        const html = `<p>Bonjour,</p><p>Votre commande est <strong>confirmée</strong>.</p><p><strong>Paiement intégral au livreur</strong> à la réception (articles + livraison).</p><p><strong>Livraison :</strong> ${addr}</p><table style="width:100%;border-collapse:collapse;margin:12px 0">${linesHtml}</table>${couponHtml}${goalHtml}<p>Montant articles : <strong>${subtotalAfterGoal.toFixed(2)} TND</strong></p>${shipHtml}<p>Total au livreur : <strong>${totalTnd.toFixed(2)} TND</strong></p><p>— Taraji Store</p>`;
        void this.mail.sendOrderMail(
          email,
          'Taraji Store — Commande confirmée (paiement au livreur)',
          text,
          html,
        );
      } else if (!body.simulateOnlineCard) {
        const ref = doc.orderNumber?.trim() || '';
        const text = `Bonjour,\n\nVotre commande est enregistrée.\nRéférence : ${ref}\nMode : paiement en ligne des articles à finaliser, puis ${shippingFeeTnd.toFixed(2)} TND en espèces au livreur à la livraison.\n\nLivraison : ${addr}\n\nArticles :\n${linesText}${couponTxt}${goalTxt}\nMontant articles (à régler en ligne) : ${subtotalAfterGoal.toFixed(2)} TND${shipTxt}\nTotal commande : ${totalTnd.toFixed(2)} TND\n\nFinalisez le paiement des articles depuis « Mes commandes » sur votre compte, ou contactez-nous avec cette référence.\n\n— Taraji Store`;
        const html = `<p>Bonjour,</p><p>Votre commande est <strong>enregistrée</strong> (réf. <strong>${ref}</strong>).</p><p>Les articles doivent encore être <strong>payés en ligne</strong> ; à la livraison vous remettrez <strong>${shippingFeeTnd.toFixed(2)} TND</strong> en espèces au livreur.</p><p><strong>Livraison :</strong> ${addr}</p><table style="width:100%;border-collapse:collapse;margin:12px 0">${linesHtml}</table>${couponHtml}${goalHtml}<p>Montant articles (en ligne) : <strong>${subtotalAfterGoal.toFixed(2)} TND</strong></p>${shipHtml}<p>Total : <strong>${totalTnd.toFixed(2)} TND</strong></p><p>Finalisez le paiement depuis votre espace client (« Mes commandes ») ou en nous indiquant cette référence.</p><p>— Taraji Store</p>`;
        void this.mail.sendOrderMail(
          email,
          'Taraji Store — Commande enregistrée (paiement en ligne à finaliser)',
          text,
          html,
        );
      }
    }

    return ((await this.orderModel.findById(doc._id).exec()) ??
      doc) as OrderDocument;
  }

  async completeClicToPay(
    userId: string,
    orderIdentifier: string,
  ): Promise<OrderDocument> {
    const uid = new Types.ObjectId(userId);
    const doc = await this.findByIdentifier(orderIdentifier);
    if (!doc) throw new NotFoundException('Commande introuvable.');
    if (!this.orderOwnedByUser(doc, uid)) {
      throw new ForbiddenException('Accès refusé.');
    }
    await this.applyOnlineArticlesPayment(doc, { simulatedCard: false });
    const updated = await this.orderModel.findById(doc._id).exec();
    return updated ?? doc;
  }

  async findForUser(userId: string, limit = 40): Promise<OrderDocument[]> {
    const uid = new Types.ObjectId(userId);
    return this.orderModel
      .find({ userId: uid })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec() as Promise<OrderDocument[]>;
  }

  async findOneForUser(
    userId: string,
    orderIdentifier: string,
  ): Promise<OrderDocument> {
    const uid = new Types.ObjectId(userId);
    const doc = await this.findByIdentifier(orderIdentifier, { lean: true });
    if (!doc) throw new NotFoundException('Commande introuvable.');
    if (!this.orderOwnedByUser(doc, uid)) {
      throw new ForbiddenException('Accès refusé.');
    }
    return doc;
  }

  async findRecent(limit = 20): Promise<OrderDocument[]> {
    return this.orderModel
      .find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec() as Promise<OrderDocument[]>;
  }

  async findOneByOrderNumber(
    orderIdentifier: string,
  ): Promise<OrderDocument | null> {
    const doc = await this.findByIdentifier(orderIdentifier, { lean: true });
    return doc;
  }

  async revenueLastDays(days: number): Promise<number> {
    const since = new Date(Date.now() - days * 86400000);
    const agg = await this.orderModel
      .aggregate<{ _id: null; sum: number }>([
        {
          $match: {
            createdAt: { $gte: since },
            status: {
              $in: [
                'paid',
                'confirmed',
                'preparing',
                'shipped',
                'out_for_delivery',
                'delivered',
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            /** CA articles uniquement (hors livraison). */
            sum: {
              $sum: {
                $ifNull: [
                  '$subtotalTnd',
                  {
                    $subtract: [
                      '$totalTnd',
                      { $ifNull: ['$shippingFeeTnd', 0] },
                    ],
                  },
                ],
              },
            },
          },
        },
      ])
      .exec();
    return Math.round(Number(agg[0]?.sum ?? 0) * 100) / 100;
  }

  /** Série journalière du CA articles (hors livraison), pour graphiques admin. */
  async revenueSubtotalByDayLastDays(
    days: number,
  ): Promise<{ day: string; amountTnd: number }[]> {
    const since = new Date(Date.now() - days * 86400000);
    const rows = await this.orderModel
      .aggregate<{ _id: string; amountTnd: number }>([
        {
          $match: {
            createdAt: { $gte: since },
            status: {
              $in: [
                'paid',
                'confirmed',
                'preparing',
                'shipped',
                'out_for_delivery',
                'delivered',
              ],
            },
          },
        },
        {
          $addFields: {
            caArticles: {
              $ifNull: [
                '$subtotalTnd',
                {
                  $subtract: ['$totalTnd', { $ifNull: ['$shippingFeeTnd', 0] }],
                },
              ],
            },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            amountTnd: { $sum: '$caArticles' },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .exec();
    return rows.map((r) => ({
      day: r._id,
      amountTnd: Math.round(Number(r.amountTnd ?? 0) * 100) / 100,
    }));
  }

  /** Répartition des commandes par statut (période récente). */
  async orderStatusCountsLastDays(
    days = 30,
  ): Promise<{ status: string; count: number }[]> {
    const since = new Date(Date.now() - days * 86400000);
    const rows = await this.orderModel
      .aggregate<{
        _id: string;
        count: number;
      }>([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ])
      .exec();
    return rows.map((r) => ({
      status: r._id ?? '—',
      count: Number(r.count) || 0,
    }));
  }

  /**
   * Clients ayant le plus dépensé (commandes payées / expédiées / en attente livraison).
   * Noms : compte utilisateur (prénom + nom) ou nom de livraison pour invités.
   */
  async spendingLeadersPublic(limit = 10): Promise<{
    leaders: {
      name: string;
      totalSpent: number;
      orderCount: number;
      totalItems: number;
    }[];
  }> {
    type Agg = {
      displayName?: string;
      totalSpent: number;
      orderCount: number;
      totalItems: number;
    };
    const rows = (await this.orderModel
      .aggregate([
        {
          $match: {
            status: {
              $in: [
                'paid',
                'pending',
                'awaiting_payment',
                'confirmed',
                'preparing',
                'shipped',
                'out_for_delivery',
                'delivered',
              ],
            },
          },
        },
        {
          $addFields: {
            itemsQty: {
              $reduce: {
                input: { $ifNull: ['$items', []] },
                initialValue: 0,
                in: { $add: ['$$value', '$$this.qty'] },
              },
            },
          },
        },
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
              $cond: [
                { $gt: [{ $size: '$u' }, 0] },
                {
                  $trim: {
                    input: {
                      $concat: [
                        {
                          $ifNull: [{ $arrayElemAt: ['$u.firstName', 0] }, ''],
                        },
                        ' ',
                        { $ifNull: [{ $arrayElemAt: ['$u.lastName', 0] }, ''] },
                      ],
                    },
                  },
                },
                { $ifNull: ['$deliveryFullName', ''] },
              ],
            },
          },
        },
        {
          $group: {
            _id: {
              $cond: [
                { $ifNull: ['$userId', false] },
                { t: 'u', id: '$userId' },
                {
                  $cond: [
                    {
                      $gt: [{ $strLenCP: { $ifNull: ['$email', ''] } }, 0],
                    },
                    { t: 'e', id: { $toLower: '$email' } },
                    {
                      t: 'g',
                      id: {
                        $concat: [
                          { $ifNull: ['$deliveryFullName', ''] },
                          '|',
                          { $ifNull: ['$deliveryPhone', ''] },
                        ],
                      },
                    },
                  ],
                },
              ],
            },
            totalSpent: { $sum: '$totalTnd' },
            orderCount: { $sum: 1 },
            totalItems: { $sum: '$itemsQty' },
            displayName: { $first: '$displayName' },
          },
        },
        { $sort: { totalSpent: -1, totalItems: -1 } },
        { $limit: limit },
      ])
      .exec()) as Agg[];

    const leaders = rows.map((r) => {
      const raw = String(r.displayName ?? '').trim();
      const name = raw.slice(0, 120) || 'Supporter Taraji';
      return {
        name,
        totalSpent: Math.round(Number(r.totalSpent) * 100) / 100,
        orderCount: Number(r.orderCount) || 0,
        totalItems: Number(r.totalItems) || 0,
      };
    });

    return { leaders };
  }

  async bestSellingSkus(
    limit = 10,
  ): Promise<{ sku: string; qty: number; title: string }[]> {
    const since = new Date(Date.now() - 90 * 86400000);
    const rows = await this.orderModel
      .aggregate<{ _id: string; qty: number }>([
        {
          $match: {
            createdAt: { $gte: since },
            status: {
              $in: [
                'paid',
                'confirmed',
                'preparing',
                'shipped',
                'out_for_delivery',
                'delivered',
              ],
            },
          },
        },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.sku',
            qty: { $sum: '$items.qty' },
          },
        },
        { $sort: { qty: -1 } },
        { $limit: limit },
      ])
      .exec();
    const skus = rows.map((r) => r._id).filter(Boolean);
    const titles = await this.products.getSkuTitleMap(skus);
    return rows.map((r) => ({
      sku: r._id,
      qty: r.qty,
      title: titles.get(r._id) ?? r._id,
    }));
  }

  async userBehaviorFlags(userId: string): Promise<{
    hasRecentAbandonedCart: boolean;
    totalPaidTnd: number;
  }> {
    const uid = new Types.ObjectId(userId);
    const since = new Date(Date.now() - 72 * 60 * 60 * 1000);
    const [recentAwaitingCount, paidAgg] = await Promise.all([
      this.orderModel
        .countDocuments({
          userId: uid,
          status: 'awaiting_payment',
          createdAt: { $gte: since },
        })
        .exec(),
      this.orderModel
        .aggregate<{ sum?: number }>([
          {
            $match: {
              userId: uid,
              status: {
                $in: [
                  'paid',
                  'confirmed',
                  'preparing',
                  'shipped',
                  'out_for_delivery',
                  'delivered',
                ],
              },
            },
          },
          { $group: { _id: null, sum: { $sum: '$totalTnd' } } },
        ])
        .exec(),
    ]);
    return {
      hasRecentAbandonedCart: recentAwaitingCount > 0,
      totalPaidTnd: Math.round(Number(paidAgg[0]?.sum ?? 0) * 100) / 100,
    };
  }

  async updateOrderTrackingStatus(
    orderIdentifier: string,
    nextStatus:
      | 'confirmed'
      | 'preparing'
      | 'shipped'
      | 'out_for_delivery'
      | 'delivered',
    _note?: string,
    sendSms = true,
  ): Promise<OrderDocument> {
    const doc = await this.findByIdentifier(orderIdentifier);
    if (!doc) throw new NotFoundException('Commande introuvable.');
    if (doc.status === 'cancelled') {
      throw new BadRequestException('Commande annulée, statut non modifiable.');
    }
    if (doc.status === 'awaiting_payment') {
      throw new BadRequestException('Paiement en ligne non finalisé.');
    }
    doc.status = nextStatus;
    await doc.save();
    if (sendSms) {
      const statusLabel = this.orderTrackingStatusLabelFr(nextStatus);
      await this.sms.sendOrderStatusUpdateSms({
        to: doc.deliveryPhone ?? '',
        orderNumber: this.orderRef(doc),
        statusLabel,
      });
    }
    return doc;
  }

  private orderTrackingStatusLabelFr(
    status:
      | 'confirmed'
      | 'preparing'
      | 'shipped'
      | 'out_for_delivery'
      | 'delivered',
  ): string {
    if (status === 'confirmed') return 'confirmee';
    if (status === 'preparing') return 'en preparation';
    if (status === 'shipped') return 'expediee';
    if (status === 'out_for_delivery') return 'en cours de livraison';
    return 'livree';
  }

  async orderNotificationsForUser(
    userId: string,
  ): Promise<{ _id: string; title: string; body: string; createdAt: Date }[]> {
    const uid = new Types.ObjectId(userId);
    const docs = await this.orderModel
      .find({ userId: uid })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean()
      .exec();
    const rows: {
      _id: string;
      title: string;
      body: string;
      createdAt: Date;
    }[] = [];
    for (const d of docs) {
      const ref = String((d as { _id?: Types.ObjectId | string })._id ?? '');
      const orderNumber = String(
        (d as { orderNumber?: string }).orderNumber ?? ref,
      );
      const updatedAt = (d as { updatedAt?: Date }).updatedAt;
      const createdAtDoc = (d as { createdAt?: Date }).createdAt;
      const createdAt = updatedAt ?? createdAtDoc ?? new Date();
      rows.push({
        /** ID stable (ne pas inclure `Date.now()` : la liste serait injoignable depuis la page détail). */
        _id: `order:${ref}`,
        title: `Commande ${orderNumber}`,
        body: `Statut actuel : ${String(d.status ?? 'pending')}.`,
        createdAt,
      });
    }
    return rows
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 30);
  }

  private orderRef(doc: OrderDocument): string {
    return String(doc._id);
  }

  /** userId en lean peut être ObjectId ou chaîne selon le driver / version. */
  private orderOwnedByUser(
    doc: { userId?: Types.ObjectId | string | null },
    uid: Types.ObjectId,
  ): boolean {
    const raw = doc.userId;
    if (raw == null) return false;
    if (raw instanceof Types.ObjectId) return raw.equals(uid);
    const s = String(raw);
    if (Types.ObjectId.isValid(s) && s.length === 24) {
      try {
        return new Types.ObjectId(s).equals(uid);
      } catch {
        return false;
      }
    }
    return false;
  }

  private async findByIdentifier(
    id: string,
    opts?: { lean?: boolean },
  ): Promise<OrderDocument | null> {
    const trimmed = String(id ?? '').trim();
    if (!trimmed) return null;

    const or: Array<{ orderNumber: string } | { _id: Types.ObjectId }> = [
      { orderNumber: trimmed },
    ];
    if (Types.ObjectId.isValid(trimmed) && trimmed.length === 24) {
      try {
        or.push({ _id: new Types.ObjectId(trimmed) });
      } catch {
        /* ignore invalid ObjectId construction */
      }
    }
    const filter = { $or: or };
    const q = this.orderModel.findOne(filter);
    if (opts?.lean) {
      return (await q.lean().exec()) as OrderDocument | null;
    }
    return q.exec() as Promise<OrderDocument | null>;
  }

  private normalizeDeliveryPhone(input: string): string {
    const raw = String(input ?? '').trim();
    if (!raw) return '';
    const cleaned = raw.replace(/[^\d+]/g, '');
    if (cleaned.startsWith('+')) return cleaned;
    if (cleaned.startsWith('00') && cleaned.length > 4) {
      return `+${cleaned.slice(2)}`;
    }
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length === 8) return `+216${digits}`;
    if (digits.length === 9 && digits.startsWith('0')) {
      return `+216${digits.slice(1)}`;
    }
    return `+${digits}`;
  }
}
