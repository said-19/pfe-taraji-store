import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'product_collections' })
export class ProductCollection {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({
    required: true,
    unique: true,
    index: true,
    trim: true,
    lowercase: true,
  })
  slug: string;

  @Prop({ default: '' })
  description: string;

  /** Chemin image (ex. /uploads/...) */
  @Prop({ default: '' })
  imageUrl: string;

  @Prop({ type: [String], default: [] })
  skus: string[];

  @Prop({ default: true })
  visible: boolean;
}

export type ProductCollectionDocument = HydratedDocument<ProductCollection>;
export const ProductCollectionSchema =
  SchemaFactory.createForClass(ProductCollection);
