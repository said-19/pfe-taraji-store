import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ProductsService } from '../products/products.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/stock')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminStockController {
  constructor(private readonly products: ProductsService) {}

  @Post('set')
  setStock(@Body() body: { sku: string; stock: number }) {
    return this.products
      .setStock(body.sku, body.stock)
      .then(() => ({ ok: true }));
  }

  @Post('resync-json')
  resync() {
    return this.products.resyncFromFile();
  }
}
