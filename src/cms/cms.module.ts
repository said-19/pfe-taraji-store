import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProductsModule } from '../products/products.module';
import {
  ClientFeedback,
  ClientFeedbackSchema,
} from './schemas/client-feedback.schema';
import {
  ClientGlobalNotification,
  ClientGlobalNotificationSchema,
} from './schemas/client-global-notification.schema';
import {
  NewsletterSubscriber,
  NewsletterSubscriberSchema,
} from './schemas/newsletter-subscriber.schema';
import {
  SiteBestsellers,
  SiteBestsellersSchema,
} from './schemas/site-bestsellers.schema';
import { SiteFooter, SiteFooterSchema } from './schemas/site-footer.schema';
import { SiteLayout, SiteLayoutSchema } from './schemas/site-layout.schema';
import { CmsService } from './cms.service';
import { MeController } from './me.controller';
import { SiteController } from './site.controller';
import { AuthModule } from '../auth/auth.module';
import { CommerceModule } from '../commerce/commerce.module';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    CommerceModule,
    UsersModule,
    MailModule,
    MongooseModule.forFeature([
      {
        name: ClientGlobalNotification.name,
        schema: ClientGlobalNotificationSchema,
      },
      { name: SiteFooter.name, schema: SiteFooterSchema },
      { name: SiteBestsellers.name, schema: SiteBestsellersSchema },
      { name: ClientFeedback.name, schema: ClientFeedbackSchema },
      { name: NewsletterSubscriber.name, schema: NewsletterSubscriberSchema },
      { name: SiteLayout.name, schema: SiteLayoutSchema },
    ]),
    AuthModule,
    ProductsModule,
  ],
  controllers: [MeController, SiteController],
  providers: [CmsService],
  exports: [CmsService],
})
export class CmsModule {}
