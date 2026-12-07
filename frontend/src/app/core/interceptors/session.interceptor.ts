import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { apiError } from '../services/api.service';
import { environment } from '../../../environments/environment';

export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const isApi = request.url.startsWith(environment.apiBaseUrl + '/');
  const isLogin = request.url.endsWith('/sesion/login');
  if (!isApi || !token || isLogin) return next(request);
  return next(request.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    catchError(error => {
      if (error.status === 401 && auth.token() === token) {
        auth.expire(apiError(error).code === 'account_inactive');
      }
      return throwError(() => error);
    }),
  );
};

