import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { CmsService } from '../cms/cms.service';
import { UpdateSiteLayoutDto } from '../cms/dto/site-layout.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/site')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminSiteLayoutController {
  constructor(private readonly cms: CmsService) {}

  @Get('layout')
  layoutGet() {
    return this.cms.getAdminLayout();
  }

  @Put('layout')
  layoutPut(@Body() dto: UpdateSiteLayoutDto) {
    return this.cms.updateLayout(dto);
  }
}
