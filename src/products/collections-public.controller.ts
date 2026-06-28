import { Controller, Get, Param } from '@nestjs/common';
import { CollectionsService } from './collections.service';

@Controller('collections')
export class CollectionsPublicController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  list() {
    return this.collections.listPublicSummaries();
  }

  @Get(':slug')
  bySlug(@Param('slug') slug: string) {
    return this.collections.findPublicBySlug(slug);
  }
}
