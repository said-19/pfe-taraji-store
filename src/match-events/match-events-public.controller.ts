import { Controller, Get, Param, Query } from '@nestjs/common';
import { MatchEventsService } from './match-events.service';

@Controller('match-events')
export class MatchEventsPublicController {
  constructor(private readonly events: MatchEventsService) {}

  @Get('active')
  active() {
    return this.events.getActivePublic();
  }

  @Get(':id')
  one(@Param('id') id: string) {
    return this.events.getOnePublic(id);
  }

  @Get(':id/leaderboard')
  leaderboard(@Param('id') id: string, @Query('limit') limit?: string) {
    const n = limit ? Number(limit) : 20;
    return this.events.leaderboardPublic(id, Number.isFinite(n) ? n : 20);
  }
}
