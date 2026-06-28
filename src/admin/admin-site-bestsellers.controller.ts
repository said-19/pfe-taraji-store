import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CmsService } from '../cms/cms.service';
import { UpdateSiteBestsellersDto } from '../cms/dto/site-bestsellers.dto';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/site/bestsellers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminSiteBestsellersController {
  constructor(private readonly cms: CmsService) {}

  @Get()
  get() {
    return this.cms.getBestsellerSkus().then((skus) => ({ skus }));
  }

  @Put()
  put(@Body() dto: UpdateSiteBestsellersDto) {
    return this.cms.updateBestsellers(dto).then((skus) => ({ skus }));
  }
}
