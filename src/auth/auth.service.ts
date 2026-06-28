import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { MailService } from '../mail/mail.service';
import { RoleType } from '../users/schemas/enums';
import type { UserDocument } from '../users/types/user.types';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

export type GoogleProfilePayload = {
  googleId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
};

type AuthUser = {
  _id: unknown;
  email: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
  emailVerified: boolean;
  role?: RoleType;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<{ message: string }> {
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const passwordHash = await this.usersService.hashPassword(dto.password);

    await this.usersService.create({
      email: dto.email,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      emailVerificationToken: token,
      emailVerificationExpires: expires,
    });

    const apiPublic = this.config.get<string>(
      'API_PUBLIC_URL',
      'http://localhost:3001',
    );
    const verifyUrl = `${apiPublic}/auth/verify-email?token=${encodeURIComponent(token)}`;

    await this.mailService.sendVerificationEmail(dto.email, verifyUrl);

    return {
      message:
        'Inscription réussie. Vérifiez votre boîte e-mail pour confirmer votre compte.',
    };
  }

  async validateUser(email: string, password: string): Promise<UserDocument> {
    const user = await this.usersService.findByEmailWithPassword(email);
    if (!user?.password) {
      throw new UnauthorizedException('E-mail ou mot de passe incorrect.');
    }
    const ok = await this.usersService.comparePassword(password, user.password);
    if (!ok) {
      throw new UnauthorizedException('E-mail ou mot de passe incorrect.');
    }
    if (!user.emailVerified) {
      throw new ForbiddenException(
        'Veuillez confirmer votre adresse e-mail avant de vous connecter.',
      );
    }
    return user;
  }

  async login(user: UserDocument | AuthUser): Promise<{
    access_token: string;
    user: ReturnType<AuthService['toPublicUser']>;
  }> {
    const full = (await this.usersService.findById(
      String(user._id),
    )) as AuthUser | null;
    if (!full) {
      throw new UnauthorizedException();
    }
    const role = full.role ?? RoleType.CLIENT;
    const payload = {
      sub: String(full._id),
      email: full.email,
      role,
    };
    const access_token = await this.jwtService.signAsync(payload);
    return {
      access_token,
      user: this.toPublicUser(full),
    };
  }

  toPublicUser(user: AuthUser): {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    emailVerified: boolean;
    avatarUrl?: string;
    role: RoleType;
  } {
    return {
      id: String(user._id),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      emailVerified: user.emailVerified,
      avatarUrl: user.avatarUrl,
      role: user.role ?? RoleType.CLIENT,
    };
  }

  async verifyEmailToken(token: string): Promise<void> {
    const user = (await this.usersService.findByVerificationToken(
      token,
    )) as AuthUser | null;
    if (!user) {
      throw new BadRequestException('Lien invalide ou expiré.');
    }
    await this.usersService.markEmailVerified(String(user._id));
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    const user = (await this.usersService.findByEmail(
      email,
    )) as AuthUser | null;
    const frontend = this.config.get<string>(
      'FRONTEND_URL',
      'http://localhost:3000',
    );
    if (!user) {
      return {
        message:
          'Si un compte existe pour cet e-mail, vous recevrez un lien de réinitialisation.',
      };
    }
    const raw = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000);
    await this.usersService.setPasswordResetToken(email, raw, expires);
    const resetUrl = `${frontend}/reset-password?token=${encodeURIComponent(raw)}`;
    await this.mailService.sendPasswordResetEmail(user.email, resetUrl);
    return {
      message:
        'Si un compte existe pour cet e-mail, vous recevrez un lien de réinitialisation.',
    };
  }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const user = (await this.usersService.findByResetToken(
      token,
    )) as AuthUser | null;
    if (!user) {
      throw new BadRequestException('Lien invalide ou expiré.');
    }
    const hash = await this.usersService.hashPassword(newPassword);
    await this.usersService.setPassword(String(user._id), hash);
    return { message: 'Mot de passe mis à jour. Vous pouvez vous connecter.' };
  }

  async googleLogin(profile: GoogleProfilePayload): Promise<{
    access_token: string;
    user: ReturnType<AuthService['toPublicUser']>;
  }> {
    const user = await this.usersService.upsertGoogleUser(profile);
    return this.login(user);
  }

  async getProfile(
    userId: string,
  ): Promise<ReturnType<AuthService['toPublicUser']>> {
    const user = (await this.usersService.findById(userId)) as AuthUser | null;
    if (!user) {
      throw new UnauthorizedException();
    }
    return this.toPublicUser(user);
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<ReturnType<AuthService['toPublicUser']>> {
    if (dto.newPassword?.trim()) {
      const user = await this.usersService.findByIdWithPassword(userId);
      if (!user) {
        throw new UnauthorizedException();
      }
      const plain = dto.newPassword.trim();
      if (user.password) {
        if (!dto.currentPassword?.trim()) {
          throw new BadRequestException('Indiquez votre mot de passe actuel.');
        }
        const ok = await this.usersService.comparePassword(
          dto.currentPassword.trim(),
          user.password,
        );
        if (!ok) {
          throw new BadRequestException('Mot de passe actuel incorrect.');
        }
      }
      const hash = await this.usersService.hashPassword(plain);
      await this.usersService.setPassword(userId, hash);
    }

    await this.usersService.updateProfile(userId, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
    });
    return this.getProfile(userId);
  }
}
