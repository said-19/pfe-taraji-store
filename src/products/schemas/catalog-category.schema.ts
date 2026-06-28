import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ _id: false })
export class CatalogSubcategory {
  @Prop({ required: true, trim: true })
  key: string;

  @Prop({ required: true, trim: true })
  label: string;

  @Prop({ default: true })
  visible: boolean;

  @Prop({ default: 0 })
  sortOrder: number;
}

export const CatalogSubcategorySchema =
  SchemaFactory.createForClass(CatalogSubcategory);

@Schema({ timestamps: true, collection: 'catalog_categories' })
export class CatalogCategory {
  @Prop({ required: true, unique: true, index: true, trim: true })
  key: string;

  @Prop({ required: true, trim: true })
  label: string;

  @Prop({ default: true })
  visible: boolean;

  @Prop({ default: 0 })
  sortOrder: number;

  @Prop({ type: [CatalogSubcategorySchema], default: [] })
  subcategories: CatalogSubcategory[];
}

export type CatalogCategoryDocument = HydratedDocument<CatalogCategory>;
export const CatalogCategorySchema =
  SchemaFactory.createForClass(CatalogCategory);
