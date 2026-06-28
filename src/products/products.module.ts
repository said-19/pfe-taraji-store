import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CatalogCategoriesService } from './catalog-categories.service';
import { CollectionsPublicController } from './collections-public.controller';
import { CollectionsService } from './collections.service';
import {
  CatalogCategory,
  CatalogCategorySchema,
} from './schemas/catalog-category.schema';
import {
  ProductCollection,
  ProductCollectionSchema,
} from './schemas/product-collection.schema';
import { Product, ProductSchema } from './schemas/product.schema';
import { Promo, PromoSchema } from './schemas/promo.schema';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { ProductsSyncService } from './products-sync.service';
import { PromotionsService } from './promotions.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Promo.name, schema: PromoSchema },
      { name: ProductCollection.name, schema: ProductCollectionSchema },
      { name: CatalogCategory.name, schema: CatalogCategorySchema },
    ]),
  ],
  controllers: [ProductsController, CollectionsPublicController],
  providers: [
    ProductsService,
    ProductsSyncService,
    PromotionsService,
    CollectionsService,
    CatalogCategoriesService,
  ],
  exports: [
    ProductsService,
    PromotionsService,
    CollectionsService,
    CatalogCategoriesService,
    MongooseModule,
  ],
})
export class ProductsModule {}
