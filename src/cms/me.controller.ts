import {
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CmsService } from './cms.service';

type AuthedReq = Request & {
  user: { userId: string; email: string; role: string };
};

@Controller('me')
@UseGuards(JwtAuthGuard)
export class MeController {
  constructor(private readonly cms: CmsService) {}

  @Get('notifications')
  notifications(@Req() req: AuthedReq) {
    return this.cms.listNotificationsForUser(req.user.userId, req.user.role);
  }

  @Patch('notifications/:id/read')
  @HttpCode(200)
  markNotificationRead(@Req() req: AuthedReq, @Param('id') id: string) {
    return this.cms.markNotificationRead(req.user.userId, id);
  }
}
