import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/lab/LoadingButton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { formatError } from 'src/utils/format-error';

import { api } from 'src/services/api';

import { Helmet } from 'src/components/helmet';

export default function Page() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!token) {
      setError('This password setup link is missing its token. Request a new invitation.');
      return;
    }
    if (password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await api.setPassword({ token, newPassword: password });
      setDone(true);
    } catch (e) { setError(formatError(e)); }
    finally { setLoading(false); }
  };

  return (
    <>
      <Helmet title="Set your password" />
      <Box component="form" onSubmit={submit} sx={{ gap: 2, display: 'flex', flexDirection: 'column' }}>
        <Typography variant="h4">Set your password</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {done ? (
          <>
            <Alert severity="success">Your password is ready. You can now sign in.</Alert>
            <Button variant="contained" onClick={() => navigate('/sign-in')}>Go to sign in</Button>
          </>
        ) : (
          <>
            <TextField label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
            <TextField label="Confirm password" type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} required autoComplete="new-password" />
            <Button type="submit" variant="contained" loading={loading}>Set password</Button>
          </>
        )}
      </Box>
    </>
  );
}
