import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CmsService } from '../cms/cms.service';
import { UpdateSiteFooterDto } from '../cms/dto/site-footer.dto';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/site')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminSiteFooterController {
  constructor(private readonly cms: CmsService) {}

  @Get('footer')
  getFooter() {
    return this.cms.getPublicFooter();
  }

  @Put('footer')
  putFooter(@Body() dto: UpdateSiteFooterDto) {
    return this.cms.updateFooter(dto);
  }
}
