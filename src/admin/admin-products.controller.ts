import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { N8nWebhookService } from '../n8n/n8n-webhook.service';
import { ProductsService } from '../products/products.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';
import { UpdateProductSizeStockDto } from './dto/update-product-size-stock.dto';

type AdminProductBody = Partial<{
  sku: string;
  title: string;
  slug: string;
  pathSlug: string;
  description: string;
  longDescription: string;
  price: number;
  currency: string;
  mainCategory: string;
  subCategory: string;
  brand: string;
  isFeatured: boolean;
  isNew: boolean;
  visible: boolean;
  availableFrom?: string;
  tags: string[];
  sizes: string[];
  colors: string[];
  stock: number;
  sizeStock: { size: string; stock: number }[];
  players: string[];
  flocageImageUrl: string;
  imageUrl: string;
  imageGalleryUrls: string[];
  imagesByColor: Record<string, string[]>;
  colorVariations: {
    color: string;
    stock: number;
    sizeStock: { size: string; stock: number }[];
  }[];
  compositionCare: string[];
  sizeFitLabel: string;
  sizeFitText: string;
  legacyId: string;
  reference: string;
}>;

@Controller('admin/products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly n8nWebhook: N8nWebhookService,
  ) {}

  @Get('index')
  index() {
    return this.products.adminProductIndex();
  }

  @Get('search')
  search() {
    return this.products.adminProductSearch('', 300);
  }

  @Get(':sku')
  detail(@Param('sku') sku: string) {
    return this.products.adminProductDetail(sku);
  }

  @Patch('size-stock')
  async patchSizeStock(@Body() dto: UpdateProductSizeStockDto) {
    await this.products.updateProductSizeStock(dto.sku, dto.sizeStock);
    return { ok: true as const };
  }

  @Patch(':sku/details')
  patchDetails(@Param('sku') sku: string, @Body() body: AdminProductBody) {
    return this.products.adminUpdateProductDetail(sku, body);
  }

  @Post()
  async create(@Body() body: AdminProductBody) {
    const product = await this.products.adminCreateProduct(body);
    this.n8nWebhook.notifyProductCreated(product);
    return product;
  }

  @Delete(':sku')
  remove(@Param('sku') sku: string) {
    return this.products.adminDeleteProduct(sku);
  }
}
