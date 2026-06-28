import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export const CART_ABANDON_REASON_IDS = [
  'price',
  'shipping',
  'payment',
  'need_time',
  'technical',
  'other',
] as const;

export type CartAbandonReasonId = (typeof CART_ABANDON_REASON_IDS)[number];

@Schema({ timestamps: true, collection: 'cart_abandonment_feedbacks' })
export class CartAbandonmentFeedback {
  @Prop({ type: Types.ObjectId, ref: 'User', required: false, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true, lowercase: true, index: true })
  email: string;

  @Prop({ trim: true, maxlength: 40 })
  phone?: string;

  @Prop({ type: [String], default: [] })
  reasons: string[];

  @Prop({ trim: true, maxlength: 2000 })
  otherText?: string;

  /** checkout | cart */
  @Prop({ required: true, default: 'checkout', trim: true })
  step: string;

  @Prop({ type: Number })
  subtotalTnd?: number;

  @Prop({ type: Number })
  lineCount?: number;

  @Prop({ type: [String], default: [] })
  itemTitles?: string[];
}

export type CartAbandonmentFeedbackDocument =
  HydratedDocument<CartAbandonmentFeedback>;

export const CartAbandonmentFeedbackSchema = SchemaFactory.createForClass(
  CartAbandonmentFeedback,
);
CartAbandonmentFeedbackSchema.index({ createdAt: -1 });
