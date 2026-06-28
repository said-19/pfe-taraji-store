import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CartAbandonmentService } from '../commerce/cart-abandonment.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';
import { SendCartAbandonmentMailDto } from './dto/send-cart-abandonment-mail.dto';

@Controller('admin/cart-abandonment')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminCartAbandonmentController {
  constructor(private readonly abandon: CartAbandonmentService) {}

  @Post(':id/send-mail')
  sendMail(@Param('id') id: string, @Body() body: SendCartAbandonmentMailDto) {
    return this.abandon.sendRecoveryEmail(id, body.subject, body.message);
  }
}
