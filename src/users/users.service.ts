import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { RoleType } from './schemas/enums';
import { User } from './schemas/user.schema';
import type { UserDocument } from './types/user.types';

const SALT_ROUNDS = 12;
const DEFAULT_SEED_ADMIN_EMAIL = 'admin@taraji-store.local';
const DEFAULT_SEED_ADMIN_PASSWORD = 'TarajiAdmin2026!';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async create(data: {
    email: string;
    passwordHash: string;
    firstName?: string;
    lastName?: string;
    emailVerificationToken: string;
    emailVerificationExpires: Date;
  }): Promise<UserDocument> {
    const exists = await this.userModel.exists({ email: data.email });
    if (exists) {
      throw new ConflictException('Un compte existe déjà avec cet e-mail.');
    }
    return this.userModel.create({
      email: data.email,
      password: data.passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      emailVerified: false,
      emailVerificationToken: data.emailVerificationToken,
      emailVerificationExpires: data.emailVerificationExpires,
    });
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase().trim() }).exec();
  }

  async findByEmailWithPassword(email: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ email: email.toLowerCase().trim() })
      .select('+password')
      .exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async markNotificationRead(
    userId: string,
    notificationId: string,
  ): Promise<void> {
    const res = await this.userModel
      .updateOne(
        { _id: userId },
        { $addToSet: { readNotificationIds: notificationId } },
      )
      .exec();
    if (res.matchedCount === 0) {
      throw new NotFoundException();
    }
  }

  async findByIdWithPassword(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).select('+password').exec();
  }

  async findByVerificationToken(token: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({
        emailVerificationToken: token,
        emailVerificationExpires: { $gt: new Date() },
      })
      .select('+emailVerificationToken')
      .exec();
  }

  async findByResetToken(token: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({
        passwordResetToken: token,
        passwordResetExpires: { $gt: new Date() },
      })
      .select('+password +passwordResetToken')
      .exec();
  }

  async markEmailVerified(userId: string): Promise<void> {
    const res = await this.userModel
      .updateOne(
        { _id: userId },
        {
          $set: { emailVerified: true },
          $unset: { emailVerificationToken: 1, emailVerificationExpires: 1 },
        },
      )
      .exec();
    if (res.matchedCount === 0) {
      throw new NotFoundException();
    }
  }

  async setPasswordResetToken(
    email: string,
    token: string,
    expires: Date,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findOneAndUpdate(
        { email: email.toLowerCase().trim() },
        {
          $set: {
            passwordResetToken: token,
            passwordResetExpires: expires,
          },
        },
        { new: true },
      )
      .select('+passwordResetToken')
      .exec();
  }

  async setPassword(userId: string, passwordHash: string): Promise<void> {
    await this.userModel
      .updateOne(
        { _id: userId },
        {
          $set: { password: passwordHash },
          $unset: { passwordResetToken: 1, passwordResetExpires: 1 },
        },
      )
      .exec();
  }

  async hashPassword(plain: string): Promise<string> {
    return bcrypt.hash(plain, SALT_ROUNDS);
  }

  async comparePassword(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }

  async listClientEmails(): Promise<string[]> {
    const rows = await this.userModel
      .find({ role: RoleType.CLIENT })
      .select('email')
      .lean()
      .exec();
    return rows
      .map((r) => r.email)
      .filter((e): e is string => Boolean(e?.trim()));
  }

  async listAllPublic(): Promise<unknown[]> {
    return this.userModel
      .find()
      .select(
        '-password -emailVerificationToken -emailVerificationExpires -passwordResetToken -passwordResetExpires',
      )
      .sort({ createdAt: -1 })
      .limit(500)
      .lean()
      .exec();
  }

  async updateProfile(
    userId: string,
    data: { firstName?: string; lastName?: string; phone?: string },
  ): Promise<void> {
    const set: Record<string, string> = {};
    if (data.firstName !== undefined) set.firstName = data.firstName.trim();
    if (data.lastName !== undefined) set.lastName = data.lastName.trim();
    if (data.phone !== undefined) set.phone = data.phone.trim();
    if (Object.keys(set).length === 0) return;
    const r = await this.userModel
      .updateOne({ _id: userId }, { $set: set })
      .exec();
    if (r.matchedCount === 0) throw new NotFoundException();
  }

  async countAdmins(): Promise<number> {
    return this.userModel.countDocuments({ role: RoleType.ADMIN }).exec();
  }

  async setUserRole(
    userId: string,
    role: RoleType,
    actorId: string,
  ): Promise<void> {
    if (userId === actorId) {
      throw new BadRequestException(
        'Vous ne pouvez pas modifier votre propre rôle.',
      );
    }
    const admins = await this.countAdmins();
    const target = await this.userModel.findById(userId).lean().exec();
    if (!target) throw new NotFoundException();
    if (
      target.role === RoleType.ADMIN &&
      role !== RoleType.ADMIN &&
      admins <= 1
    ) {
      throw new BadRequestException(
        'Impossible de retirer le dernier administrateur.',
      );
    }
    await this.userModel.updateOne({ _id: userId }, { $set: { role } }).exec();
  }

  async removeUser(userId: string, actorId: string): Promise<void> {
    if (userId === actorId) {
      throw new BadRequestException(
        'Vous ne pouvez pas supprimer votre propre compte.',
      );
    }
    const target = await this.userModel.findById(userId).lean().exec();
    if (!target) throw new NotFoundException();
    if (target.role === RoleType.ADMIN) {
      const admins = await this.countAdmins();
      if (admins <= 1) {
        throw new BadRequestException(
          'Impossible de supprimer le dernier administrateur.',
        );
      }
    }
    await this.userModel.deleteOne({ _id: userId }).exec();
  }

  async createAdminUser(data: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }): Promise<{ id: string }> {
    const email = data.email.toLowerCase().trim();
    const exists = await this.userModel.exists({ email });
    if (exists) {
      throw new ConflictException('Un compte existe déjà avec cet e-mail.');
    }
    const passwordHash = await this.hashPassword(data.password);
    const doc = await this.userModel.create({
      email,
      password: passwordHash,
      firstName: data.firstName?.trim() || 'Admin',
      lastName: data.lastName?.trim() || '',
      emailVerified: true,
      role: RoleType.ADMIN,
    });
    return { id: String(doc._id) };
  }

  /** Garantit un compte admin seed (création ou promotion). */
  async ensureSeedAdmin(): Promise<void> {
    const email =
      process.env.SEED_ADMIN_EMAIL?.toLowerCase().trim() ||
      DEFAULT_SEED_ADMIN_EMAIL;
    const password =
      process.env.SEED_ADMIN_PASSWORD || DEFAULT_SEED_ADMIN_PASSWORD;

    const existing = await this.userModel.findOne({ email }).exec();
    if (existing) {
      if (existing.role !== RoleType.ADMIN || !existing.emailVerified) {
        await this.userModel
          .updateOne(
            { _id: existing._id },
            { $set: { role: RoleType.ADMIN, emailVerified: true } },
          )
          .exec();
      }
      return;
    }

    const hash = await this.hashPassword(password);
    await this.userModel.create({
      email,
      password: hash,
      firstName: 'Admin',
      lastName: 'Taraji',
      emailVerified: true,
      role: RoleType.ADMIN,
    });
  }

  async upsertGoogleUser(data: {
    googleId: string;
    email: string;
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
  }): Promise<UserDocument> {
    const email = data.email.toLowerCase().trim();
    const user = await this.userModel
      .findOne({ $or: [{ googleId: data.googleId }, { email }] })
      .exec();

    if (user) {
      user.googleId = data.googleId;
      user.emailVerified = true;
      if (!user.firstName?.trim() && data.firstName?.trim()) {
        user.firstName = data.firstName.trim();
      }
      if (!user.lastName?.trim() && data.lastName?.trim()) {
        user.lastName = data.lastName.trim();
      }
      if (data.avatarUrl) {
        user.avatarUrl = data.avatarUrl;
      }
      await user.save();
      return user;
    }

    return this.userModel.create({
      email,
      googleId: data.googleId,
      firstName: data.firstName,
      lastName: data.lastName,
      avatarUrl: data.avatarUrl,
      emailVerified: true,
    });
  }
}
