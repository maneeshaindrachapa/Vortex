import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@features/auth/application/auth-service/auth-service';
import { AuthTokenService } from '@features/auth/application/auth-token.service';

export const authGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  if (!inject(AuthTokenService).getToken()) {
    return router.createUrlTree(['/login']);
  }

  const allowedRoles = route.data['roles'];
  if (!Array.isArray(allowedRoles)) {
    return true;
  }

  const userType = inject(AuthService).getUserType();
  if (userType !== null && allowedRoles.includes(userType)) {
    return true;
  }

  const destination = userType === 1
    ? '/employee-home'
    : userType === 2
      ? '/menubar'
      : userType === 3
        ? '/admin'
        : '/login';
  return router.createUrlTree([destination]);
};
