import { AuthUser } from '../models/auth-user.model';

/** Rota da área autenticada (home logada — atleta ou organizador). */
export const USER_HOME_ROUTE = '/home';

/** Vitrine pública de eventos. */
export const PUBLIC_EVENTS_ROUTE = '/e';

/** Destino da área `/home`: Meus eventos, painel admin ou vitrine. */
export const ORGANIZER_HOME_ROUTE = `${USER_HOME_ROUTE}/eventos`;
export const ADMIN_HOME_ROUTE = `${USER_HOME_ROUTE}/admin/eventos`;

/** Atleta cai na vitrine; organizador e admin vão para o painel. */
export function defaultHomeFor(user?: AuthUser | null): string {
  if (user?.accountType === 'Organizer') {
    return ORGANIZER_HOME_ROUTE;
  }
  if (user?.accountType === 'Admin') {
    return ADMIN_HOME_ROUTE;
  }
  return PUBLIC_EVENTS_ROUTE;
}

/** Páginas que só funcionam com sessão. A vitrine e o detalhe do evento ficam de fora. */
export function pathRequiresLogin(path: string): boolean {
  const clean = path.split('?')[0];
  if (clean.startsWith('/home') || clean.startsWith('/auth/completar-perfil')) {
    return true;
  }
  return /^\/e\/[^/]+\/(inscricao|pagamento)(\/|$)/.test(clean);
}

/**
 * Indica se o returnUrl é genérico e deve ser trocado pelo default do perfil.
 * Paths explícitos (`/e/:slug`, `/home/inscricoes`, etc.) são preservados.
 */
export function isDefaultReturnUrl(returnUrl: string | null | undefined): boolean {
  if (!returnUrl || returnUrl === '/') {
    return true;
  }
  const path = returnUrl.split('?')[0];
  return (
    path === USER_HOME_ROUTE ||
    path === PUBLIC_EVENTS_ROUTE ||
    path === ORGANIZER_HOME_ROUTE ||
    path === ADMIN_HOME_ROUTE
  );
}
