import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { CmsModule } from '../cms/cms.module';
import { CommerceModule } from '../commerce/commerce.module';
import { MailModule } from '../mail/mail.module';
import { Promo, PromoSchema } from '../products/schemas/promo.schema';
import { MatchEventsModule } from '../match-events/match-events.module';
import { N8nModule } from '../n8n/n8n.module';
import { ProductsModule } from '../products/products.module';
import { UsersModule } from '../users/users.module';
import { AdminBootstrapService } from './admin-bootstrap.service';
import { AdminCatalogCategoriesController } from './admin-catalog-categories.controller';
import { AdminCartAbandonmentController } from './admin-cart-abandonment.controller';
import { AdminDashboardController } from './admin-dashboard.controller';
import { AdminNotificationsController } from './admin-notifications.controller';
import { AdminOrdersController } from './admin-orders.controller';
import { AdminProductsController } from './admin-products.controller';
import { AdminPromosController } from './admin-promos.controller';
import { AdminCollectionsController } from './admin-collections.controller';
import { AdminMatchEventsController } from './admin-match-events.controller';
import { AdminUploadController } from './admin-upload.controller';
import { AdminFeedbackController } from './admin-feedback.controller';
import { AdminNewsletterController } from './admin-newsletter.controller';
import { AdminSiteBestsellersController } from './admin-site-bestsellers.controller';
import { AdminSiteFooterController } from './admin-site-footer.controller';
import { AdminSiteLayoutController } from './admin-site-layout.controller';
import { AdminStockController } from './admin-stock.controller';
import { AdminUsersController } from './admin-users.controller';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    ProductsModule,
    CommerceModule,
    CmsModule,
    MailModule,
    MatchEventsModule,
    N8nModule,
    MongooseModule.forFeature([{ name: Promo.name, schema: PromoSchema }]),
  ],
  controllers: [
    AdminDashboardController,
    AdminCatalogCategoriesController,
    AdminCartAbandonmentController,
    AdminUsersController,
    AdminPromosController,
    AdminOrdersController,
    AdminStockController,
    AdminNotificationsController,
    AdminProductsController,
    AdminSiteFooterController,
    AdminSiteLayoutController,
    AdminSiteBestsellersController,
    AdminFeedbackController,
    AdminNewsletterController,
    AdminCollectionsController,
    AdminMatchEventsController,
    AdminUploadController,
  ],
  providers: [RolesGuard, AdminBootstrapService],
})
export class AdminModule {}
