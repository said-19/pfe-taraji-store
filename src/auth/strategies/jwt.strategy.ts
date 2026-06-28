import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { RoleType } from '../../users/schemas/enums';

export type JwtPayload = { sub: string; email: string; role?: RoleType };

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  validate(payload: JwtPayload): {
    userId: string;
    email: string;
    role: RoleType;
  } {
    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role ?? RoleType.CLIENT,
    };
  }
}
