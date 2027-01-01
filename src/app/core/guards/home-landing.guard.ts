import { Component, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../auth/auth.service';
import { defaultHomeFor } from '../routing/app-routes';

/** `/home` sozinho não tem tela: manda cada perfil para o destino certo. */
export const homeLandingGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return router.createUrlTree([defaultHomeFor(auth.currentUser())]);
};

@Component({
  standalone: true,
  template: '',
})
export class HomeLandingComponent {}
