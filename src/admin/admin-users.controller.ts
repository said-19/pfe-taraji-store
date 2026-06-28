import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsersService } from '../users/users.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

type AuthedReq = Request & {
  user: { userId: string; email: string; role: string };
};

@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.listAllPublic();
  }

  @Post('admin')
  createAdmin(
    @Body()
    body: {
      email: string;
      password: string;
      firstName?: string;
      lastName?: string;
    },
  ) {
    return this.users.createAdminUser(body);
  }

  @Patch(':id/role')
  setRole(
    @Req() req: AuthedReq,
    @Param('id') id: string,
    @Body() body: { role: RoleType },
  ) {
    if (body.role !== RoleType.ADMIN && body.role !== RoleType.CLIENT) {
      throw new BadRequestException('Rôle invalide.');
    }
    return this.users.setUserRole(id, body.role, req.user.userId);
  }

  @Delete(':id')
  remove(@Req() req: AuthedReq, @Param('id') id: string) {
    return this.users.removeUser(id, req.user.userId);
  }
}
