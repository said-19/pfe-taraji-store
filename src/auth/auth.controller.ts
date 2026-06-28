import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import type { UserDocument } from '../users/types/user.types';
import { AuthService, GoogleProfilePayload } from './auth.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  register(@Body() dto: RegisterDto): Promise<{ message: string }> {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('local'))
  login(@Req() req: { user: UserDocument }, @Body() _body: LoginDto) {
    return this.authService.login(req.user);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: { user: { userId: string } }) {
    return this.authService.getProfile(req.user.userId);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateMe(
    @Req() req: { user: { userId: string } },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(req.user.userId, dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  logout(): { message: string } {
    return {
      message: 'Déconnexion effectuée. Supprimez le jeton côté client.',
    };
  }

  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleAuth(): void {
    /* Passport redirige vers Google */
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleAuthCallback(
    @Req() req: { user?: GoogleProfilePayload },
    @Res() res: Response,
  ): Promise<void> {
    const frontend = this.config
      .get<string>('FRONTEND_URL', 'http://localhost:3000')
      .split(',')[0]
      .trim();
    try {
      const profile = req.user;
      if (!profile?.email) {
        throw new Error('Profil Google incomplet');
      }
      const result = await this.authService.googleLogin(profile);
      const token = encodeURIComponent(result.access_token);
      res.redirect(`${frontend}/auth/callback?token=${token}`);
    } catch {
      res.redirect(`${frontend}/login?oauth=error`);
    }
  }

  @Get('verify-email')
  async verifyEmail(
    @Query('token') token: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const frontend = this.config.get<string>(
      'FRONTEND_URL',
      'http://localhost:3000',
    );
    try {
      if (!token) {
        throw new Error('missing token');
      }
      await this.authService.verifyEmailToken(token);
      res.redirect(`${frontend}/login?verified=1`);
    } catch {
      res.redirect(`${frontend}/login?verified=0`);
    }
  }

  @Get('oauth-config')
  oauthConfig() {
    const id = this.config.get<string>('GOOGLE_CLIENT_ID');
    const apiPublic = this.config.get<string>(
      'API_PUBLIC_URL',
      'http://localhost:3001',
    );
    return {
      googleOAuthReady: Boolean(id?.trim()),
      backendPublicUrl: apiPublic,
      googleCallbackUrl: `${apiPublic.replace(/\/$/, '')}/auth/google/callback`,
    };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<{ message: string }> {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto): Promise<{ message: string }> {
    const newPassword = dto.newPassword ?? dto.password;
    if (!newPassword) {
      throw new BadRequestException('Nouveau mot de passe requis.');
    }
    return this.authService.resetPassword(dto.token, newPassword);
  }
}
