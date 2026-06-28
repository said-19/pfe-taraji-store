import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { MatchEventsModule } from '../match-events/match-events.module';
import { ProductsModule } from '../products/products.module';
import { UsersModule } from '../users/users.module';
import { CartAbandonmentService } from './cart-abandonment.service';
import { ClientCartAbandonmentController } from './client-cart-abandonment.controller';
import { ClientOrdersController } from './client-orders.controller';
import { ClientWishlistController } from './client-wishlist.controller';
import {
  CartAbandonmentFeedback,
  CartAbandonmentFeedbackSchema,
} from './schemas/cart-abandonment.schema';
import {
  SiteLayout,
  SiteLayoutSchema,
} from '../cms/schemas/site-layout.schema';
import { Order, OrderSchema } from './schemas/order.schema';
import {
  WishlistItem,
  WishlistItemSchema,
} from './schemas/wishlist-item.schema';
import { OrdersService } from './orders.service';
import { SmsService } from './sms.service';
import { WishlistService } from './wishlist.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SiteLayout.name, schema: SiteLayoutSchema },
      { name: Order.name, schema: OrderSchema },
      { name: WishlistItem.name, schema: WishlistItemSchema },
      {
        name: CartAbandonmentFeedback.name,
        schema: CartAbandonmentFeedbackSchema,
      },
    ]),
    AuthModule,
    MailModule,
    MatchEventsModule,
    ProductsModule,
    UsersModule,
  ],
  controllers: [
    ClientOrdersController,
    ClientWishlistController,
    ClientCartAbandonmentController,
  ],
  providers: [
    OrdersService,
    WishlistService,
    SmsService,
    CartAbandonmentService,
  ],
  exports: [OrdersService, WishlistService, CartAbandonmentService],
})
export class CommerceModule {}
