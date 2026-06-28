import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const CLIENT_NOTIFICATION_SEGMENTS = [
  'abandoned_cart',
  'wishlist_fan',
  'vip_buyer',
] as const;
export type ClientNotificationSegment =
  (typeof CLIENT_NOTIFICATION_SEGMENTS)[number];

/** Annonces affichées aux clients (espace « Mon compte »). */
@Schema({ timestamps: true, collection: 'client_global_notifications' })
export class ClientGlobalNotification {
  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, trim: true })
  body: string;

  @Prop({ enum: ['all', 'segment', 'single'], default: 'all' })
  targetType: 'all' | 'segment' | 'single';

  @Prop({
    type: [String],
    enum: CLIENT_NOTIFICATION_SEGMENTS,
    default: [],
  })
  targetSegments: ClientNotificationSegment[];

  /** Cible `targetType === 'single'` : e-mail du client (minuscule). */
  @Prop({ required: false, trim: true, lowercase: true })
  targetEmail?: string;
}

export type ClientGlobalNotificationDocument =
  HydratedDocument<ClientGlobalNotification>;
export const ClientGlobalNotificationSchema = SchemaFactory.createForClass(
  ClientGlobalNotification,
);
