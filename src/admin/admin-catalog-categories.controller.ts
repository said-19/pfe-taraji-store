import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CatalogCategoriesService } from '../products/catalog-categories.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/catalog-categories')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminCatalogCategoriesController {
  constructor(private readonly catalog: CatalogCategoriesService) {}

  @Get()
  list() {
    return this.catalog.listAll();
  }
}
