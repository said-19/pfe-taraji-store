import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { StockSnapshotDto } from './dto/stock-snapshot.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @Header('Cache-Control', 'no-store, must-revalidate')
  findAll() {
    return this.products.findAll();
  }

  @Get('menu')
  menu() {
    return this.products.getMenu();
  }

  @Get('by-path/:pathSlug')
  @Header('Cache-Control', 'no-store, must-revalidate')
  findByPath(@Param('pathSlug') pathSlug: string) {
    return this.products.findByPathSlug(pathSlug);
  }

  /** Stocks lus directement depuis MongoDB (SKU du panier), sans cache. */
  @Post('stock-snapshot')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store, must-revalidate')
  stockSnapshot(@Body() body: StockSnapshotDto) {
    return this.products.findStockSnapshot(body.skus ?? []);
  }

  @Post('sku/:sku/view')
  recordView(@Param('sku') sku: string) {
    return this.products
      .recordProductView(decodeURIComponent(sku))
      .then(() => ({
        ok: true,
      }));
  }
}
