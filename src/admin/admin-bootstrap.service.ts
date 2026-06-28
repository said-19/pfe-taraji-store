import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { UsersService } from '../users/users.service';

@Injectable()
export class AdminBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(private readonly users: UsersService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.users.ensureSeedAdmin();
    } catch (e) {
      this.logger.warn(`Seed admin : ${String(e)}`);
    }
  }
}
