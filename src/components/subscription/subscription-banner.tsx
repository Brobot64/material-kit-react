import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import AlertTitle from '@mui/material/AlertTitle';

import { useRouter } from 'src/routes/hooks';

import { useAuth } from 'src/contexts/auth-context';

// ----------------------------------------------------------------------

export function SubscriptionBanner() {
  const router = useRouter();
  const { subscriptionStatus, isReadOnly, appData } = useAuth();

  if (!subscriptionStatus.isExpiringSoon && !subscriptionStatus.isExpired) {
    return null;
  }

  const isOwner = appData?.role === 'owner' || appData?.role === 'system_admin';

  if (subscriptionStatus.isExpired) {
    return (
      <Box sx={{ p: 2, pb: 0 }}>
        <Alert
          severity="error"
          variant="filled"
          action={
            isOwner ? (
              <Button
                color="inherit"
                size="small"
                variant="outlined"
                onClick={() => router.push('/subscription/renew')}
                sx={{ borderColor: 'rgba(255,255,255,0.7)', whiteSpace: 'nowrap' }}
              >
                Renew now
              </Button>
            ) : undefined
          }
          sx={{ borderRadius: 1.5, boxShadow: (theme) => theme.vars.customShadows.z8 }}
        >
          <AlertTitle sx={{ fontWeight: 700 }}>
            {isReadOnly ? 'Subscription expired — read-only' : 'Subscription expired'}
          </AlertTitle>
          {isReadOnly
            ? `Your business subscription has expired. You can view your data, but you cannot create, edit, delete or export until ${
                isOwner ? 'you renew' : 'the business owner renews'
              }.`
            : 'Your business subscription has expired.'}
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 2, pb: 0 }}>
      <Alert
        severity="warning"
        action={
          <Button
            color="inherit"
            size="small"
            variant="outlined"
            onClick={() => router.push('/subscription/renew')}
          >
            Renew now
          </Button>
        }
        sx={{ borderRadius: 1.5 }}
      >
        <AlertTitle sx={{ fontWeight: 700 }}>Subscription expiring soon</AlertTitle>
        {`Your subscription expires in ${subscriptionStatus.daysLeft} days. Renew now to avoid any interruption.`}
      </Alert>
    </Box>
  );
}
