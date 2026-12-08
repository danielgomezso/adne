import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const target = new URL(request.url, inject(DOCUMENT).baseURI);
  const api = new URL(environment.apiUrl);
  const root = api.pathname.replace(/\/$/, '');
  if (target.origin !== api.origin || !target.pathname.startsWith(root + '/')) return next(request);
  const path = target.pathname.slice(root.length);
  if (path === '/health' || path.startsWith('/auth/')) return next(request);

  const auth = inject(AuthService);
  const token = auth.accessToken();
  if (!token) return next(request);
  return next(request.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    catchError(error => {
      if (error instanceof HttpErrorResponse && error.status === 401 && token === auth.accessToken()) {
        auth.logout();
      }
      return throwError(() => error);
    }),
  );
};
