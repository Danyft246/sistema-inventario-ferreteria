import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, RedirectFunction, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const staffGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.refresh().pipe(map(account => account && !auth.inactive() ? true : router.parseUrl('/login')));
};

export const activeGuard: CanActivateChildFn = () => {
  const auth = inject(AuthService);
  return auth.token() && !auth.inactive() ? true : inject(Router).parseUrl('/login');
};

export const adminGuard: CanActivateFn = () =>
  inject(AuthService).isAdmin() ? true : inject(Router).parseUrl('/operacion/productos');

export const landing: RedirectFunction = () => {
  const router = inject(Router);
  return inject(AuthService).refresh().pipe(map(account => router.parseUrl(
    !account ? '/login' : account.role === 'admin' ? '/administracion/productos' : '/operacion/productos',
  )));
};

