import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'client_feedback' })
export class ClientFeedback {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ required: true, trim: true, lowercase: true })
  email: string;

  @Prop({ required: true, trim: true })
  message: string;
}

export type ClientFeedbackDocument = HydratedDocument<ClientFeedback>;
export const ClientFeedbackSchema =
  SchemaFactory.createForClass(ClientFeedback);
