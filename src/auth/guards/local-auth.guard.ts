import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{
      body?: { motDePasse?: string; password?: string };
    }>();

    if (request.body && !request.body.motDePasse && request.body.password) {
      request.body.motDePasse = request.body.password;
    }

    return super.canActivate(context) as boolean | Promise<boolean>;
  }
}
