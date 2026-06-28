import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

/** Trace des commandes déjà comptabilisées pour éviter les doublons. */
@Schema({ timestamps: true, collection: 'match_event_orders' })
export class MatchEventOrder {
  @Prop({
    type: Types.ObjectId,
    ref: 'MatchEvent',
    required: true,
    index: true,
  })
  eventId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Order', required: true, index: true })
  orderId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ default: 0, min: 0 })
  points: number;

  @Prop({ default: 0, min: 0 })
  collectionSpentTnd: number;
}

export type MatchEventOrderDocument = HydratedDocument<MatchEventOrder>;
export const MatchEventOrderSchema =
  SchemaFactory.createForClass(MatchEventOrder);

MatchEventOrderSchema.index({ eventId: 1, orderId: 1 }, { unique: true });
