import { useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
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

import { formatPersonName } from 'src/utils/format-text';

import { type Paged, superadminApi, type AuditEntry } from '../api/superadmin-api';

function nameOf(ref: AuditEntry['actorUserId']) {
  if (!ref) return '—';
  if (typeof ref === 'string') return ref;
  return formatPersonName(ref.fullName) || ref.email || '—';
}

function businessOf(ref: AuditEntry['targetBusinessId']) {
  if (!ref) return '—';
  if (typeof ref === 'string') return ref;
  return ref.name || '—';
}

export default function AuditPage() {
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paged<AuditEntry> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setResult(
        await superadminApi.listAudit({
          action: action || undefined,
          from: from ? new Date(from).toISOString() : undefined,
          to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
          page,
        })
      );
    } catch (err: any) {
      setError(err.message || 'Failed to load the audit trail');
    } finally {
      setLoading(false);
    }
  }, [action, from, to, page]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" sx={{ mb: 1 }}>
        Audit trail
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Every platform action: who did it, to which business or user, and the reason given.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Card>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ p: 2 }}>
          <TextField
            size="small"
            label="Action (exact, e.g. PLATFORM_USER_SUSPEND)"
            value={action}
            onChange={(e) => {
              setPage(1);
              setAction(e.target.value.trim());
            }}
            sx={{ minWidth: 320 }}
          />
          <TextField
            size="small"
            type="date"
            label="From"
            InputLabelProps={{ shrink: true }}
            value={from}
            onChange={(e) => {
              setPage(1);
              setFrom(e.target.value);
            }}
          />
          <TextField
            size="small"
            type="date"
            label="To"
            InputLabelProps={{ shrink: true }}
            value={to}
            onChange={(e) => {
              setPage(1);
              setTo(e.target.value);
            }}
          />
        </Stack>

        {loading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <TableContainer>
            <Table size="small" sx={{ minWidth: 960 }}>
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Admin</TableCell>
                  <TableCell>Business</TableCell>
                  <TableCell>Target user</TableCell>
                  <TableCell>Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {result?.data.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      No entries match.
                    </TableCell>
                  </TableRow>
                )}
                {result?.data.map((entry) => (
                  <TableRow key={entry._id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{new Date(entry.createdAt).toLocaleString('en-NG')}</TableCell>
                    <TableCell>{entry.action}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{nameOf(entry.actorUserId)}</TableCell>
                    <TableCell>{businessOf(entry.targetBusinessId)}</TableCell>
                    <TableCell>
                      {typeof entry.targetUserId === 'object' && entry.targetUserId
                        ? entry.targetUserId.email || formatPersonName(entry.targetUserId.fullName)
                        : '—'}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 280 }}>
                      <Typography
                        variant="caption"
                        title={entry.metadata ? JSON.stringify(entry.metadata) : undefined}
                        sx={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                      >
                        {entry.metadata ? JSON.stringify(entry.metadata) : '—'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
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
    </Box>
  );
}
