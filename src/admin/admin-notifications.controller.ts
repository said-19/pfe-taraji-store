import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CmsService } from '../cms/cms.service';
import type { ClientNotificationSegment } from '../cms/schemas/client-global-notification.schema';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminNotificationsController {
  constructor(private readonly cms: CmsService) {}

  @Post()
  create(
    @Body()
    dto: {
      title: string;
      body: string;
      targetType?: 'all' | 'segment' | 'single';
      targetSegments?: ClientNotificationSegment[];
      targetEmail?: string;
    },
  ) {
    const targetType = dto.targetType === 'single' ? 'single' : dto.targetType;
    if (targetType === 'single') {
      const email = dto.targetEmail?.trim().toLowerCase();
      const title = dto.title?.trim();
      const body = dto.body?.trim();
      if (!email || !title || !body) {
        throw new BadRequestException(
          'targetEmail, title et body sont requis pour un envoi ciblé.',
        );
      }
      return this.cms.createNotification(title, body, {
        targetType: 'single',
        targetEmail: email,
      });
    }
    return this.cms.createNotification(dto.title, dto.body, {
      targetType,
      targetSegments: dto.targetSegments,
    });
  }

  @Post('send-mail')
  async sendMailToSpecificClient(
    @Body()
    dto: {
      email: string;
      title: string;
      body: string;
    },
  ) {
    const email = dto.email?.trim().toLowerCase();
    const title = dto.title?.trim();
    const body = dto.body?.trim();
    if (!email || !title || !body) {
      throw new BadRequestException('email, title et body sont requis.');
    }
    await this.cms.createNotification(title, body, {
      targetType: 'single',
      targetEmail: email,
    });
    return { ok: true };
  }
}
