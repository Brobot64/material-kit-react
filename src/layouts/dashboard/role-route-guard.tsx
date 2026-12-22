import { Navigate, useLocation } from 'react-router';

import { useAuth } from 'src/contexts/auth-context';
import { navData, type NavItem } from 'src/layouts/nav-config-dashboard';

// ----------------------------------------------------------------------
// Page-level role check. The sidebar hides pages a role cannot use, but a
// typed URL or a stale link used to open them anyway. This guard sends the
// user to a page their role can use. The API still enforces the real rules.
// ----------------------------------------------------------------------

type FlatItem = NavItem & { path: string };

function flatten(items: NavItem[]): FlatItem[] {
  return items.flatMap((item) => {
    const own = item.path ? [{ ...item, path: item.path }] : [];
    return [...own, ...(item.children ? flatten(item.children) : [])];
  });
}

/** The nav entry for the longest matching path, so /app/sales/history maps to its own entry. */
export function findNavItemForPath(pathname: string): FlatItem | undefined {
  const candidates = flatten(navData).filter(
    (item) => pathname === item.path || pathname.startsWith(`${item.path}/`)
  );
  return candidates.sort((a, b) => b.path.length - a.path.length)[0];
}

/** Where a role lands when it opens a page it cannot use. */
export function homeForRole(role?: string): string {
  return role === 'sales_rep' ? '/app/sales' : '/app';
}

export function RoleRouteGuard({ children }: { children: React.ReactNode }) {
  const { appData, isInitialized, isImpersonating } = useAuth();
  const { pathname } = useLocation();

  if (!isInitialized) return null;

  // Platform admins viewing a tenant (impersonation) keep full access, as on the API.
  if (isImpersonating) return <>{children}</>;

  const role: string | undefined = appData?.role;

  // A sales rep's home is the POS, not the business-wide dashboard.
  if (role === 'sales_rep' && pathname === '/app') {
    return <Navigate to="/app/sales" replace />;
  }

  const item = findNavItemForPath(pathname);
  if (item?.roles && !(role && item.roles.includes(role))) {
    return <Navigate to={homeForRole(role)} replace />;
  }

  return <>{children}</>;
}
