import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({
  timestamps: true,
  collection: 'products',
  /** Champ métier `isNew` (nouveauté catalogue) — évite l’avertissement Mongoose sur pathname réservé. */
  suppressReservedKeysWarning: true,
})
export class Product {
  @Prop({ required: true, unique: true, index: true })
  sku: string;

  @Prop({ required: true })
  title: string;

  @Prop()
  slug: string;

  @Prop({ required: true, index: true })
  pathSlug: string;

  @Prop()
  description: string;

  @Prop()
  longDescription: string;

  @Prop({ type: [String], default: [] })
  compositionCare: string[];

  @Prop()
  sizeFitLabel: string;

  @Prop()
  sizeFitText: string;

  @Prop({ required: true })
  price: number;

  @Prop({ default: 'TND' })
  currency: string;

  @Prop({ required: true, index: true })
  mainCategory: string;

  @Prop({ required: true, index: true })
  subCategory: string;

  @Prop({ type: [String], default: [] })
  sizes: string[];

  @Prop({ type: [String], default: [] })
  colors: string[];

  @Prop({ default: 0 })
  stock: number;

  @Prop()
  brand: string;

  @Prop({ default: false })
  isFeatured: boolean;

  @Prop({ default: false })
  isNew: boolean;

  @Prop({ default: true, index: true })
  visible: boolean;

  /** Date/heure de publication automatique (si dans le futur, caché côté public). */
  @Prop()
  availableFrom?: Date;

  @Prop({ type: [String], default: [] })
  tags: string[];

  /** Chemin stockage type `assets/product-images/...` */
  @Prop()
  imageUrl: string;

  @Prop({ type: [String], default: [] })
  imageGalleryUrls: string[];

  /** Galerie explicitement liée à chaque couleur (`colors[]`). */
  @Prop({ type: Object, default: {} })
  imagesByColor: Record<string, string[]>;

  @Prop({
    type: [{ size: String, stock: Number }],
    default: [],
  })
  sizeStock: { size: string; stock: number }[];

  /** Stock par couleur (variations) : pour chaque couleur, total + détail par taille. */
  @Prop({
    type: [
      {
        color: String,
        stock: Number,
        sizeStock: [{ size: String, stock: Number }],
      },
    ],
    default: [],
  })
  colorVariations: {
    color: string;
    stock: number;
    sizeStock: { size: string; stock: number }[];
  }[];

  /** Entrées catalogue type `"10 Nom Prénom"` pour le flocage joueur. */
  @Prop({ type: [String], default: [] })
  players: string[];

  /** Image choisie par l'admin pour l'aperçu de flocage (doit exister dans la galerie). */
  @Prop()
  flocageImageUrl?: string;

  @Prop({ default: 0 })
  viewCount: number;

  @Prop({ default: 0 })
  soldCount: number;

  @Prop()
  legacyId: string;

  /** Correspond à `reference` du fichier `products.json` (clé longue / import). */
  @Prop()
  reference: string;
}

export type ProductDocument = HydratedDocument<Product>;
export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ mainCategory: 1, subCategory: 1, title: 1 });
