import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrdersService } from './orders.service';

type AuthedReq = Request & {
  user: { userId: string; email: string; role: string };
};

@Controller('orders')
export class ClientOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('checkout')
  @UseGuards(JwtAuthGuard)
  checkout(
    @Req() req: AuthedReq,
    @Body()
    body: {
      items: {
        sku: string;
        qty: number;
        size?: string;
        color?: string;
        flocage?: { mode: 'player' | 'custom'; name: string; number: string };
      }[];
      paymentMethod: 'online_products_cod_8' | 'cash_on_delivery';
      deliveryFullName: string;
      deliveryPhone: string;
      deliveryAddressLine: string;
      deliveryCity: string;
      email?: string;
      /** Finalisation immédiate du paiement en ligne. */
      simulateOnlineCard?: boolean;
      couponCode?: string;
    },
  ) {
    return this.orders.checkoutClient(
      req.user.userId,
      {
        ...body,
        email: body.email?.trim() || req.user.email,
      },
      req.user.role,
    );
  }

  @Post('guest-checkout')
  guestCheckout(
    @Body()
    body: {
      items: {
        sku: string;
        qty: number;
        size?: string;
        color?: string;
        flocage?: { mode: 'player' | 'custom'; name: string; number: string };
      }[];
      paymentMethod: 'online_products_cod_8' | 'cash_on_delivery';
      deliveryFullName: string;
      deliveryPhone: string;
      deliveryAddressLine: string;
      deliveryCity: string;
      email?: string;
      simulateOnlineCard?: boolean;
      couponCode?: string;
    },
  ) {
    return this.orders.checkoutClient(
      undefined,
      {
        ...body,
        email: body.email?.trim() || undefined,
      },
      undefined,
    );
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  mine(@Req() req: AuthedReq) {
    return this.orders.findForUser(req.user.userId);
  }

  @Get(':orderNumber')
  @UseGuards(JwtAuthGuard)
  one(@Req() req: AuthedReq, @Param('orderNumber') orderNumber: string) {
    return this.orders.findOneForUser(req.user.userId, orderNumber);
  }

  @Post(':orderNumber/complete-clicpay')
  @UseGuards(JwtAuthGuard)
  completeClicpay(
    @Req() req: AuthedReq,
    @Param('orderNumber') orderNumber: string,
  ) {
    return this.orders.completeClicToPay(req.user.userId, orderNumber);
  }
}
