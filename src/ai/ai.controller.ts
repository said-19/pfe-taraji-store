import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { AiService } from './ai.service';

type JwtUser = { userId: string; email: string; role?: string };

@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('health')
  health() {
    return this.ai.health();
  }

  @Post('chat')
  @UseGuards(OptionalJwtAuthGuard)
  chat(
    @Req() req: Request & { user?: JwtUser | null },
    @Body() body: Record<string, unknown>,
  ) {
    return this.ai.chat(this.ai.withSession(body, req.user));
  }

  @Post('recommend')
  @UseGuards(OptionalJwtAuthGuard)
  recommend(
    @Req() req: Request & { user?: JwtUser | null },
    @Body() body: Record<string, unknown>,
  ) {
    return this.ai.recommend(this.ai.withSession(body, req.user));
  }

  @Post('search')
  search(@Body() body: Record<string, unknown>) {
    return this.ai.search(body);
  }

  @Post('order/track')
  @UseGuards(OptionalJwtAuthGuard)
  trackOrder(
    @Req() req: Request & { user?: JwtUser | null },
    @Body() body: Record<string, unknown>,
  ) {
    return this.ai.trackOrder(this.ai.withSession(body, req.user));
  }

  @Post('marketing/campaign')
  marketingCampaign(@Body() body: Record<string, unknown>) {
    return this.ai.marketingCampaign(body);
  }

  @Get('promotions')
  promotions() {
    return this.ai.promotions();
  }

  @Post('reindex')
  reindex(@Body() body: Record<string, unknown>) {
    return this.ai.reindex(body);
  }
}
