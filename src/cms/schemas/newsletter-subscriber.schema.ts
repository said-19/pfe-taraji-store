import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'newsletter_subscribers' })
export class NewsletterSubscriber {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, default: true })
  consent: boolean;
}

export type NewsletterSubscriberDocument =
  HydratedDocument<NewsletterSubscriber>;
export const NewsletterSubscriberSchema =
  SchemaFactory.createForClass(NewsletterSubscriber);
