import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type OrderLine = {
  sku: string;
  title: string;
  qty: number;
  unitPrice: number;
  size?: string;
  color?: string;
  flocageName?: string;
  flocageNumber?: string;
  flocageMode?: 'player' | 'custom';
  /** Supplément unitaire flocage (TND), inclus dans unitPrice si présent. */
  flocageFeeTnd?: number;
};

@Schema({ timestamps: true, collection: 'orders' })
export class Order {
  @Prop({
    required: true,
    unique: true,
    default: () => new Types.ObjectId().toHexString(),
  })
  orderNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId?: Types.ObjectId;

  @Prop({ trim: true, lowercase: true })
  email?: string;

  @Prop({
    type: [
      {
        sku: { type: String, required: true },
        title: { type: String, required: true },
        qty: { type: Number, required: true },
        unitPrice: { type: Number, required: true },
        size: { type: String },
        color: { type: String },
        flocageName: { type: String },
        flocageNumber: { type: String },
        flocageMode: { type: String, enum: ['player', 'custom'] },
        flocageFeeTnd: { type: Number },
      },
    ],
    required: true,
  })
  items: OrderLine[];

  @Prop()
  subtotalTnd?: number;

  /** Réduction code promo (TND), déjà déduite de `subtotalTnd` enregistré. */
  @Prop({ default: 0 })
  couponDiscountTnd?: number;

  @Prop({ trim: true })
  couponCode?: string;

  @Prop({ default: false })
  freeShippingApplied?: boolean;

  @Prop({ default: 0 })
  shippingFeeTnd?: number;

  @Prop({ required: true })
  totalTnd: number;

  /**
   * - online_products_cod_8 : articles payés en ligne, 8 TND au livreur à la livraison
   * - cash_on_delivery : total (articles + livraison) au livreur
   * - clic_to_pay : ancien mode tout en ligne (rétrocompatibilité)
   */
  @Prop({
    enum: [
      'online_products_cod_8',
      'cash_on_delivery',
      'clic_to_pay',
      'manual',
    ],
  })
  paymentMethod?: string;

  /** Montant à régler en ligne (hors espèces livreur). */
  @Prop()
  onlineCheckoutTnd?: number;

  /** Montant à remettre au livreur en espèces à la livraison. */
  @Prop()
  courierCashDueTnd?: number;

  @Prop({ trim: true })
  deliveryFullName?: string;

  @Prop({ trim: true })
  deliveryPhone?: string;

  @Prop({ trim: true })
  deliveryAddressLine?: string;

  @Prop({ trim: true })
  deliveryCity?: string;

  @Prop({
    default: 'pending',
    enum: [
      'pending',
      'awaiting_payment',
      'paid',
      'confirmed',
      'preparing',
      'shipped',
      'out_for_delivery',
      'delivered',
      'cancelled',
    ],
  })
  status: string;

  @Prop({ trim: true })
  note?: string;
}

export type OrderDocument = HydratedDocument<Order>;
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ createdAt: -1 });
