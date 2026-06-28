import { Body, Controller, Get, Header, Post } from '@nestjs/common';
import { OrdersService } from '../commerce/orders.service';
import { CollectionsService } from '../products/collections.service';
import { CmsService } from './cms.service';
import { SubscribeNewsletterDto } from './dto/subscribe-newsletter.dto';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { ValidateCouponDto } from './dto/validate-coupon.dto';

@Controller('site')
export class SiteController {
  constructor(
    private readonly cms: CmsService,
    private readonly orders: OrdersService,
    private readonly collections: CollectionsService,
  ) {}

  @Get('layout')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  layout() {
    return this.cms.getPublicSiteLayout();
  }

  @Post('validate-coupon')
  validateCoupon(@Body() dto: ValidateCouponDto) {
    return this.cms.validateCouponForCart(dto);
  }

  @Get('footer')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  footer() {
    return this.cms.getPublicFooter();
  }

  @Get('legal')
  legal() {
    return this.cms.getPublicLegal();
  }

  @Get('bestsellers')
  bestsellers() {
    return this.cms.getPublicBestsellers();
  }

  @Get('collections')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  collectionsList() {
    return this.collections.listPublicSummaries();
  }

  @Get('spending-leaders')
  spendingLeaders() {
    return this.orders.spendingLeadersPublic(12);
  }

  @Post('feedback')
  feedback(@Body() dto: SubmitFeedbackDto) {
    return this.cms.submitFeedback(dto);
  }

  @Post('newsletter')
  newsletter(@Body() dto: SubscribeNewsletterDto) {
    return this.cms.subscribeNewsletter(dto);
  }
}
