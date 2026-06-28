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
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';
import { CmsService } from '../cms/cms.service';
import { MatchEventsService } from '../match-events/match-events.service';

@Controller('admin/match-events')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminMatchEventsController {
  constructor(
    private readonly events: MatchEventsService,
    private readonly cms: CmsService,
  ) {}

  @Get('form-options')
  formOptions() {
    return this.events.formOptions();
  }

  @Get()
  list() {
    return this.events.listAdmin();
  }

  @Get(':id/leaderboard')
  leaderboard(@Param('id') id: string, @Query('limit') limit?: string) {
    const n = limit ? Number(limit) : 50;
    return this.events.leaderboardPublic(id, Number.isFinite(n) ? n : 50, {
      admin: true,
    });
  }

  @Get(':id')
  one(@Param('id') id: string) {
    return this.events.getOneAdmin(id);
  }

  @Post()
  async create(
    @Body()
    body: {
      name: string;
      opponent: string;
      competition?: string;
      preMatchStartsAt: string;
      kickoffAt: string;
      postMatchEndsAt: string;
      pointsMultiplier?: number;
      prizeDescription?: string;
      collectionSlug: string;
      opponentCrestUrl?: string;
      bannerImageUrl?: string;
      isActive?: boolean;
      /** Index du bloc `match_event` dans l’ordre d’accueil (0 = tout en haut). */
      homeBannerIndex?: number;
    },
  ) {
    const { homeBannerIndex, ...eventBody } = body;
    const created = await this.events.create(eventBody);
    if (
      typeof homeBannerIndex === 'number' &&
      Number.isFinite(homeBannerIndex)
    ) {
      await this.cms.placeMatchEventHomeBlock(
        Math.max(0, Math.floor(homeBannerIndex)),
      );
    }
    return created;
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body()
    body: Partial<{
      name: string;
      opponent: string;
      competition: string;
      preMatchStartsAt: string;
      kickoffAt: string;
      postMatchEndsAt: string;
      pointsMultiplier: number;
      prizeDescription: string;
      collectionSlug: string;
      opponentCrestUrl: string;
      bannerImageUrl: string;
      isActive: boolean;
      homeBannerIndex: number;
    }>,
  ) {
    const { homeBannerIndex, ...eventBody } = body;
    const updated = await this.events.update(id, eventBody);
    if (
      typeof homeBannerIndex === 'number' &&
      Number.isFinite(homeBannerIndex)
    ) {
      await this.cms.placeMatchEventHomeBlock(
        Math.max(0, Math.floor(homeBannerIndex)),
      );
    }
    return updated;
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.events.remove(id);
  }
}
