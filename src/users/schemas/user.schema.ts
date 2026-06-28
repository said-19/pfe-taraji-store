import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { RoleType } from './enums';

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: false, select: false })
  password?: string;

  @Prop({ required: false, trim: true })
  firstName?: string;

  @Prop({ required: false, trim: true })
  lastName?: string;

  /** Téléphone (profil client / admin). */
  @Prop({ required: false, trim: true })
  phone?: string;

  @Prop({ required: false, trim: true })
  avatarUrl?: string;

  @Prop({ required: false, unique: true, sparse: true, index: true })
  googleId?: string;

  @Prop({ default: false })
  emailVerified: boolean;

  @Prop({ required: false, select: false, index: true })
  emailVerificationToken?: string;

  @Prop({ required: false, select: false })
  emailVerificationExpires?: Date;

  @Prop({ required: false, select: false, index: true })
  passwordResetToken?: string;

  @Prop({ required: false, select: false })
  passwordResetExpires?: Date;

  @Prop({ enum: RoleType, default: RoleType.CLIENT })
  role: RoleType;

  /** IDs des notifications globales marquées comme lues (clients). */
  @Prop({ type: [String], default: [] })
  readNotificationIds: string[];
}

export type UserDocument = HydratedDocument<User>;

export const UserSchema = SchemaFactory.createForClass(User);
