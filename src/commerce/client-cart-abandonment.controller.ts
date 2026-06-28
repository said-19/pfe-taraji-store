import { Body, Controller, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CartAbandonmentService } from './cart-abandonment.service';
import { SubmitCartAbandonmentDto } from './dto/submit-cart-abandonment.dto';

type MaybeAuthedReq = Request & {
  user?: { userId: string; email: string; role: string };
};

@Controller('orders')
export class ClientCartAbandonmentController {
  constructor(private readonly abandon: CartAbandonmentService) {}

  @Post('cart-abandonment-feedback')
  feedback(@Req() req: MaybeAuthedReq, @Body() body: SubmitCartAbandonmentDto) {
    return this.abandon.submit(
      req.user?.userId,
      req.user?.email ?? body.email ?? '',
      body,
    );
  }
}
