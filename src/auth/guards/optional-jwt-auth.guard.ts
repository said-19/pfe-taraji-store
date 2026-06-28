import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Observable, firstValueFrom, isObservable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

/** JWT optionnel : la requête passe même sans token ; `req.user` peut être absent. */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const result = super.canActivate(context);
      if (isObservable(result)) {
        return await firstValueFrom(result.pipe(catchError(() => of(true))));
      }
      if (result instanceof Promise) {
        return await result;
      }
      return result;
    } catch {
      return true;
    }
  }

  handleRequest<TUser>(err: Error | null, user: TUser): TUser | null {
    if (err || !user) return null;
    return user;
  }
}
