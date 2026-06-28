import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WishlistService } from '../commerce/wishlist.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/wishlist')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminWishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  list() {
    return this.wishlist.listForAdmin(800);
  }
}
