import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CmsService } from '../cms/cms.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/newsletter')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminNewsletterController {
  constructor(private readonly cms: CmsService) {}

  @Get('subscribers')
  subscribers() {
    return this.cms.listNewsletterSubscribers();
  }
}
