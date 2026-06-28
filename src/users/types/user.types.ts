import { RoleType } from '../schemas/enums';

export interface UserDocument {
  _id: unknown;
  email: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  googleId?: string;
  emailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  role: RoleType;
  readNotificationIds?: string[];
  save(): Promise<UserDocument>;
}
