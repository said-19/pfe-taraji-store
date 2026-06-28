import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'site_bestsellers', timestamps: true })
export class SiteBestsellers {
  @Prop({ required: true, unique: true, default: 'default' })
  key: string;

  /** SKU dans l’ordre d’affichage « plus vendus » (choix admin). */
  @Prop({ type: [String], default: [] })
  skus: string[];
}

export type SiteBestsellersDocument = HydratedDocument<SiteBestsellers>;
export const SiteBestsellersSchema =
  SchemaFactory.createForClass(SiteBestsellers);
