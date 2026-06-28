import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: true, collection: 'match_event_entries' })
export class MatchEventEntry {
  @Prop({
    type: Types.ObjectId,
    ref: 'MatchEvent',
    required: true,
    index: true,
  })
  eventId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ default: 0, min: 0 })
  points: number;

  @Prop({ default: 0, min: 0 })
  totalSpentTnd: number;

  @Prop({ default: 0, min: 0 })
  orderCount: number;
}

export type MatchEventEntryDocument = HydratedDocument<MatchEventEntry>;
export const MatchEventEntrySchema =
  SchemaFactory.createForClass(MatchEventEntry);

MatchEventEntrySchema.index({ eventId: 1, userId: 1 }, { unique: true });
