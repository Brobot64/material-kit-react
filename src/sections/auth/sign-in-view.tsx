import { useState, useCallback } from 'react';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import Button from '@mui/lab/LoadingButton';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import InputAdornment from '@mui/material/InputAdornment';

import { useRouter } from 'src/routes/hooks';

import { formatError } from 'src/utils/format-error';

import { useAuth } from 'src/contexts/auth-context';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

export function SignInView() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [businessChoices, setBusinessChoices] = useState<
    { businessId: string; businessName: string; role: string; outletId?: string }[]
  >([]);
  const [pendingLogin, setPendingLogin] = useState<{ email: string; password: string; app: string } | null>(null);

  const routeAfterLogin = (userData: any) => {
    const storedAppData = JSON.parse(localStorage.getItem('appData') || 'null');
    const mustRenew =
      storedAppData?.mustRenewSubscription ||
      storedAppData?.isExpired ||
      (storedAppData?.subscriptionEnd && new Date(storedAppData.subscriptionEnd) < new Date());
    const isOwner = storedAppData?.role === 'owner' || storedAppData?.role === 'system_admin';

    if (userData.mustChangePassword) router.push('/change-password');
    else if (userData.role === 'admin') router.push('/admin');
    else if (mustRenew && isOwner) router.push('/subscription/renew');
    else router.push('/app');
  };

  const handleSignIn = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError('');
      setLoading(true);

      try {
        const userData = await login({ email, password, app: 'shop_master' });
        if ('requiresBusinessSelection' in userData && userData.requiresBusinessSelection) {
          setBusinessChoices(userData.businesses);
          setPendingLogin({ email, password, app: 'shop_master' });
          return;
        }
        routeAfterLogin(userData);
      } catch (err: any) {
        console.error(err);
        if (err.message && err.message.toLowerCase() === 'account not verified') {
          router.push(`/verify-otp?email=${email}`);
          return;
        }
        setError(formatError(err));
      } finally {
        setLoading(false);
      }
    },
    [email, password, login, router]
  );

  const handleChooseBusiness = async (businessId: string) => {
    if (!pendingLogin) return;
    setLoading(true);
    setError('');
    try {
      const userData = await login({ ...pendingLogin, businessId });
      if ('requiresBusinessSelection' in userData) {
        throw new Error('Please choose a business to continue.');
      }
      routeAfterLogin(userData);
    } catch (err: any) {
      setError(formatError(err));
    } finally {
      setLoading(false);
    }
  };

  const renderForm = (
    <Box
      component="form"
      onSubmit={handleSignIn}
      sx={{
        gap: 2,
        width: 1,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {error && (
        <Alert severity="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {businessChoices.length === 0 ? <>
      <TextField
        fullWidth
        name="email"
        label="Email address"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        autoComplete="email"
        slotProps={{
          inputLabel: { shrink: true },
        }}
      />

      <TextField
        fullWidth
        name="password"
        label="Password"
        type={showPassword ? 'text' : 'password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        autoComplete="current-password"
        slotProps={{
          inputLabel: { shrink: true },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton onClick={() => setShowPassword(!showPassword)} edge="end">
                  <Iconify icon={showPassword ? 'solar:eye-bold' : 'solar:eye-closed-bold'} />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Link
          variant="body2"
          color="inherit"
          sx={{ cursor: 'pointer' }}
          onClick={() => router.push('/forgot-password')}
        >
          Forgot password?
        </Link>
      </Box>

      <Button
        fullWidth
        size="large"
        type="submit"
        color="primary"
        variant="contained"
        disabled={loading}
      >
        Sign in
      </Button>
      </> : <>
        <Typography variant="subtitle1">Choose a business to continue</Typography>
        {businessChoices.map((business) => (
          <Button
            key={business.businessId}
            fullWidth
            variant="outlined"
            disabled={loading}
            onClick={() => void handleChooseBusiness(business.businessId)}
          >
            {business.businessName} · {business.role.replaceAll('_', ' ')}
          </Button>
        ))}
        <Button color="inherit" disabled={loading} onClick={() => {
          setBusinessChoices([]);
          setPendingLogin(null);
        }}>
          Back
        </Button>
      </>}
    </Box>
  );

  return (
    <>
      <Box
        sx={{
          gap: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          mb: 3,
          textAlign: 'center',
        }}
      >
        <Typography variant="overline" sx={{ color: 'primary.main' }}>
          Welcome back
        </Typography>
        <Typography
          variant="h4"
          sx={{ fontFamily: (t) => t.typography.fontSecondaryFamily, fontWeight: 700 }}
        >
          Sign in
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 500 }}>
          Don&apos;t have an account?
          <Link
            variant="subtitle2"
            sx={{ ml: 0.5, cursor: 'pointer' }}
            onClick={() => router.push('/register')}
          >
            Get started
          </Link>
        </Typography>
      </Box>
      {renderForm}
      <Divider sx={{ my: 3, '&::before, &::after': { borderTopStyle: 'dashed' } }}>
        <Typography
          variant="overline"
          sx={{ color: 'text.secondary', fontWeight: 'fontWeightMedium' }}
        >
          OR
        </Typography>
      </Divider>
      <Box
        sx={{
          gap: 1,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <IconButton color="inherit">
          <Iconify width={22} icon="socials:google" />
        </IconButton>
        <IconButton color="inherit">
          <Iconify width={22} icon="socials:github" />
        </IconButton>
        <IconButton color="inherit">
          <Iconify width={22} icon="socials:twitter" />
        </IconButton>
      </Box>
    </>
  );
}
