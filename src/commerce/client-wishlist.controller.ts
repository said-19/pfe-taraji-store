import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AddWishlistDto } from './dto/add-wishlist.dto';
import { WishlistService } from './wishlist.service';

type AuthedReq = Request & {
  user: { userId: string; email: string; role: string };
};

@Controller('wishlist')
@UseGuards(JwtAuthGuard)
export class ClientWishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  list(@Req() req: AuthedReq) {
    return this.wishlist.listForUser(req.user.userId);
  }

  @Post()
  add(@Req() req: AuthedReq, @Body() dto: AddWishlistDto) {
    return this.wishlist.add(req.user.userId, dto.sku);
  }

  /** Retrait fiable (SKU avec caractères spéciaux / encodage URL). */
  @Post('remove')
  removeByBody(@Req() req: AuthedReq, @Body() dto: AddWishlistDto) {
    return this.wishlist.remove(req.user.userId, dto.sku);
  }

  @Delete(':sku')
  remove(@Req() req: AuthedReq, @Param('sku') sku: string) {
    return this.wishlist.remove(req.user.userId, decodeURIComponent(sku));
  }
}
