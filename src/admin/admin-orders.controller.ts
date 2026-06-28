import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Patch,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CmsService } from '../cms/cms.service';
import { CheckoutSettingsDto } from '../cms/dto/checkout-settings.dto';
import { OrdersService } from '../commerce/orders.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminOrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly cms: CmsService,
  ) {}

  @Get('checkout-settings')
  checkoutSettingsGet() {
    return this.cms.getCheckoutSettingsAdmin();
  }

  @Patch('checkout-settings')
  checkoutSettingsPatch(@Body() dto: CheckoutSettingsDto) {
    return this.cms.updateCheckoutSettings(dto);
  }

  @Get('recent')
  recent() {
    return this.orders.findRecent(30);
  }

  @Get(':orderNumber')
  one(@Param('orderNumber') orderNumber: string) {
    return this.orders.findOneByOrderNumber(orderNumber).then((doc) => {
      if (!doc) throw new NotFoundException('Commande introuvable.');
      return doc;
    });
  }

  @Post()
  create(
    @Body()
    body: {
      items: { sku: string; qty: number }[];
      email?: string;
      userId?: string;
      note?: string;
    },
  ) {
    return this.orders.createManualOrder(body);
  }

  @Patch(':orderNumber/status')
  updateStatus(
    @Param('orderNumber') orderNumber: string,
    @Body()
    body: {
      status:
        | 'confirmed'
        | 'preparing'
        | 'shipped'
        | 'out_for_delivery'
        | 'delivered';
      notifyBySms?: boolean;
      note?: string;
    },
  ) {
    const next = body.status;
    const allowed = [
      'confirmed',
      'preparing',
      'shipped',
      'out_for_delivery',
      'delivered',
    ] as const;
    if (!allowed.includes(next)) {
      throw new BadRequestException('Statut de suivi invalide.');
    }
    return this.orders.updateOrderTrackingStatus(
      orderNumber,
      next,
      body.note,
      body.notifyBySms !== false,
    );
  }
}
