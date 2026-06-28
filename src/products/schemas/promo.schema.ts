import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PromoScope = 'product' | 'subcategory' | 'collection';

@Schema({ timestamps: true, collection: 'promotions' })
export class Promo {
  /** Cible : un SKU, une sous-catégorie catalogue, ou une collection (slug). */
  @Prop({ type: String, default: 'product' })
  scope: PromoScope;

  /** Produit unique (scope product), ou absent pour les autres portées. */
  @Prop({ index: true, sparse: true })
  sku?: string;

  @Prop({ index: true, sparse: true })
  subCategoryKey?: string;

  @Prop({ index: true, sparse: true })
  collectionSlug?: string;

  @Prop({ default: true })
  active: boolean;

  @Prop()
  label: string;

  @Prop()
  percentOff: number;

  @Prop()
  fixedOff: number;

  @Prop()
  startsAt: Date;

  @Prop()
  endsAt: Date;
}

export type PromoDocument = HydratedDocument<Promo>;
export const PromoSchema = SchemaFactory.createForClass(Promo);
