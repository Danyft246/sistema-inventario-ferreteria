import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
export const roleGuard: CanActivateFn = () =>
  inject(AuthService).admin() ? true : inject(Router).createUrlTree(['/panel']);
