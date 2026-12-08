import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { apiBaseUrl } from './api-url';
import { AuthTokenService } from '../../features/auth/application/auth-token.service';

const publicEndpoints = new Set([
  'login.php',
  'signup.php',
  'registerCompany.php',
  'organizationsLog.php',
]);

export const authTokenInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(apiBaseUrl)) {
    return next(request);
  }

  const endpoint = request.url.slice(apiBaseUrl.length);
  if (publicEndpoints.has(endpoint) || endpoint.startsWith('forgetpassword/')) {
    return next(request);
  }

  const tokens = inject(AuthTokenService);
  const router = inject(Router);
  const token = tokens.getToken();
  const authorizedRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authorizedRequest).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        tokens.clear();
        void router.navigateByUrl('/login');
      }

      return throwError(() => error);
    }),
  );
};
