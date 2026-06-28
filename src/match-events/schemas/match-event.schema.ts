import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'match_events' })
export class MatchEvent {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  opponent: string;

  @Prop({ default: '', trim: true })
  competition: string;

  @Prop({ required: true, type: Date })
  preMatchStartsAt: Date;

  @Prop({ required: true, type: Date })
  kickoffAt: Date;

  @Prop({ required: true, type: Date })
  postMatchEndsAt: Date;

  @Prop({ required: true, min: 1, default: 1 })
  pointsMultiplier: number;

  @Prop({ default: '', trim: true })
  prizeDescription: string;

  @Prop({ required: true, trim: true, lowercase: true })
  collectionSlug: string;

  @Prop({ default: '', trim: true })
  opponentCrestUrl: string;

  @Prop({ default: '', trim: true })
  bannerImageUrl: string;

  @Prop({ default: true })
  isActive: boolean;
}

export type MatchEventDocument = HydratedDocument<MatchEvent>;
export const MatchEventSchema = SchemaFactory.createForClass(MatchEvent);
