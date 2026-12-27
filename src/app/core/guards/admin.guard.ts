import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../auth/auth.service';
import { PUBLIC_EVENTS_ROUTE } from '../routing/app-routes';

/** Só admin acessa as telas da plataforma. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.currentUser();

  if (user?.accountType === 'Admin') {
    return true;
  }

  return router.createUrlTree([PUBLIC_EVENTS_ROUTE]);
};
