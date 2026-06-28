import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CollectionsService } from '../products/collections.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/collections')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminCollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  list() {
    return this.collections.listAdmin();
  }

  @Get(':id')
  one(@Param('id') id: string) {
    return this.collections.getOneAdmin(id);
  }

  @Post()
  create(
    @Body()
    body: {
      name: string;
      description?: string;
      imageUrl?: string;
      visible?: boolean;
      skus?: string[];
    },
  ) {
    return this.collections.create(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body()
    body: Partial<{
      name: string;
      description: string;
      imageUrl: string;
      visible: boolean;
      skus: string[];
    }>,
  ) {
    return this.collections.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.collections.remove(id);
  }

  @Post(':id/skus')
  addSku(@Param('id') id: string, @Body() body: { sku: string }) {
    return this.collections.addSku(id, body.sku);
  }

  @Delete(':id/skus')
  removeSku(@Param('id') id: string, @Query('sku') sku: string) {
    return this.collections.removeSku(id, sku);
  }
}
