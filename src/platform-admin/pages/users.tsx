import { useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';
import CircularProgress from '@mui/material/CircularProgress';

import { ReasonDialog } from '../components/ReasonDialog';
import { type Paged, superadminApi, type AdminUser } from '../api/superadmin-api';

type UserAction = 'suspend' | 'reactivate' | 'revoke-sessions' | 'password-reset';

const ACTION_COPY: Record<UserAction, { title: string; description: string; confirm: string; color: 'primary' | 'error' }> = {
  suspend: {
    title: 'Suspend account',
    description: 'The user is signed out everywhere and cannot sign in until reactivated.',
    confirm: 'Suspend',
    color: 'error',
  },
  reactivate: {
    title: 'Reactivate account',
    description: 'The user can sign in again.',
    confirm: 'Reactivate',
    color: 'primary',
  },
  'revoke-sessions': {
    title: 'Sign out everywhere',
    description: 'All active sessions for this user end. They can sign in again immediately.',
    confirm: 'Sign out everywhere',
    color: 'primary',
  },
  'password-reset': {
    title: 'Send password reset',
    description: 'A reset code is emailed to the user. You will not see the code.',
    confirm: 'Send reset email',
    color: 'primary',
  },
};

function statusColor(status: string): 'default' | 'success' | 'error' | 'warning' {
  if (status === 'active') return 'success';
  if (status === 'suspended') return 'error';
  if (status === 'pending') return 'warning';
  return 'default';
}

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paged<AdminUser> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [target, setTarget] = useState<{ user: AdminUser; action: UserAction } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setResult(await superadminApi.listUsers({ search, status: status || undefined, page }));
    } catch (err: any) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const run = async (reason: string) => {
    if (!target) return;
    setBusy(true);
    try {
      const { user, action } = target;
      if (action === 'suspend') await superadminApi.suspendUser(user._id, reason);
      if (action === 'reactivate') await superadminApi.reactivateUser(user._id, reason);
      if (action === 'revoke-sessions') {
        const done = await superadminApi.revokeUserSessions(user._id, reason);
        setNotice(`Signed out ${done.sessionsRevoked} session(s) for ${user.email}.`);
      }
      if (action === 'password-reset') {
        await superadminApi.sendUserPasswordReset(user._id, reason);
        setNotice(`Reset email sent to ${user.email}.`);
      }
      if (action === 'suspend' || action === 'reactivate') {
        setNotice(`${user.email} ${action === 'suspend' ? 'suspended' : 'reactivated'}.`);
      }
      setTarget(null);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const copy = target ? ACTION_COPY[target.action] : null;

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" sx={{ mb: 1 }}>
        Users
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Account administration for every user on the platform. Platform admin accounts cannot be changed here,
        and you cannot change your own.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      <Card>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ p: 2 }}>
          <TextField
            size="small"
            label="Search name or email"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            sx={{ minWidth: 260 }}
          />
          <TextField
            size="small"
            select
            SelectProps={{ native: true }}
            label="Status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="suspended">Suspended</option>
          </TextField>
        </Stack>

        {loading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Platform role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {result?.data.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      No users match.
                    </TableCell>
                  </TableRow>
                )}
                {result?.data.map((user) => {
                  const isAdmin = user.role === 'admin';
                  return (
                    <TableRow key={user._id} hover>
                      <TableCell>{user.fullName}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.role}</TableCell>
                      <TableCell>
                        <Chip size="small" label={user.status} color={statusColor(user.status)} />
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={1} justifyContent="flex-end">
                          {isAdmin ? (
                            <Typography variant="caption" color="text.secondary">
                              Platform admin
                            </Typography>
                          ) : (
                            <>
                              {user.status === 'suspended' ? (
                                <Button size="small" onClick={() => setTarget({ user, action: 'reactivate' })}>
                                  Reactivate
                                </Button>
                              ) : (
                                <Button size="small" color="error" onClick={() => setTarget({ user, action: 'suspend' })}>
                                  Suspend
                                </Button>
                              )}
                              <Button size="small" onClick={() => setTarget({ user, action: 'revoke-sessions' })}>
                                Sign out everywhere
                              </Button>
                              <Button size="small" onClick={() => setTarget({ user, action: 'password-reset' })}>
                                Reset password
                              </Button>
                            </>
                          )}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {result && result.pagination.pages > 1 && (
          <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ p: 2 }}>
            <Button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Typography variant="body2" sx={{ alignSelf: 'center' }}>
              Page {result.pagination.page} of {result.pagination.pages}
            </Typography>
            <Button disabled={page >= result.pagination.pages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </Stack>
        )}
      </Card>

      <ReasonDialog
        open={Boolean(target)}
        title={copy?.title ?? ''}
        description={copy ? `${copy.description} ${target?.user.email ?? ''}` : undefined}
        confirmLabel={copy?.confirm ?? 'Confirm'}
        confirmColor={copy?.color}
        busy={busy}
        onClose={() => setTarget(null)}
        onConfirm={run}
      />
    </Box>
  );
}
