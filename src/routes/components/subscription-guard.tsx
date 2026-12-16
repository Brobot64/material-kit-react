import { useAuth } from 'src/contexts/auth-context';

// ----------------------------------------------------------------------

type Props = {
  children: React.ReactNode;
};

/**
 * Expired tenants are NOT redirected to renewal any more. They keep their normal
 * dashboard in read-only mode: the banner (SubscriptionBanner) explains the state,
 * and useAuth().isReadOnly disables writes and exports. Renewal stays reachable
 * from the banner and from /subscription/*.
 */
export function SubscriptionGuard({ children }: Props) {
  const { isInitialized } = useAuth();

  if (!isInitialized) {
    return null;
  }

  return <>{children}</>;
}
