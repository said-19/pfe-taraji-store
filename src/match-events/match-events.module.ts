import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ProductCollection,
  ProductCollectionSchema,
} from '../products/schemas/product-collection.schema';
import { MatchEventsPublicController } from './match-events-public.controller';
import { MatchEventsService } from './match-events.service';
import {
  MatchEventEntry,
  MatchEventEntrySchema,
} from './schemas/match-event-entry.schema';
import {
  MatchEventOrder,
  MatchEventOrderSchema,
} from './schemas/match-event-order.schema';
import { MatchEvent, MatchEventSchema } from './schemas/match-event.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: MatchEvent.name, schema: MatchEventSchema },
      { name: MatchEventEntry.name, schema: MatchEventEntrySchema },
      { name: MatchEventOrder.name, schema: MatchEventOrderSchema },
      { name: ProductCollection.name, schema: ProductCollectionSchema },
    ]),
  ],
  controllers: [MatchEventsPublicController],
  providers: [MatchEventsService],
  exports: [MatchEventsService],
})
export class MatchEventsModule {}
