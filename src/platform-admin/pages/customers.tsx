import { useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TableContainer from '@mui/material/TableContainer';
import CircularProgress from '@mui/material/CircularProgress';

import { formatPersonName } from 'src/utils/format-text';

import { ReasonDialog } from '../components/ReasonDialog';
import { type Paged, superadminApi, type CustomerRow } from '../api/superadmin-api';

const naira = (value: number) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(value || 0);

type Revealed = { name: string | null; email: string | null; phone: string | null };

export default function CustomersPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paged<CustomerRow> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revealFor, setRevealFor] = useState<CustomerRow | null>(null);
  const [revealed, setRevealed] = useState<{ customer: CustomerRow; details: Revealed } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setResult(await superadminApi.listCustomers({ search, page }));
    } catch (err: any) {
      setError(err.message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const reveal = async (reason: string) => {
    if (!revealFor) return;
    setBusy(true);
    try {
      const details = await superadminApi.revealCustomer(revealFor.id, reason);
      setRevealed({ customer: revealFor, details });
      setRevealFor(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" sx={{ mb: 1 }}>
        Customers
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Customers of every business on the platform. Phone and email are masked. Revealing them needs a reason
        and is recorded in the audit trail.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Card>
        <Stack direction="row" sx={{ p: 2 }}>
          <TextField
            size="small"
            label="Search name, email or phone"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            sx={{ minWidth: 300 }}
          />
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
                  <TableCell>Customer</TableCell>
                  <TableCell>Business</TableCell>
                  <TableCell>Contact</TableCell>
                  <TableCell align="right">Total spent</TableCell>
                  <TableCell align="right">Outstanding</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {result?.data.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      No customers match.
                    </TableCell>
                  </TableRow>
                )}
                {result?.data.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{row.name ? formatPersonName(row.name) : '—'}</TableCell>
                    <TableCell>{row.businessName ?? '—'}</TableCell>
                    <TableCell>
                      <Typography variant="body2">{row.phone ?? '—'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {row.email ?? '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{naira(row.totalSpent)}</TableCell>
                    <TableCell align="right" sx={{ color: row.outstanding > 0 ? 'error.main' : 'text.primary' }}>
                      {naira(row.outstanding)}
                    </TableCell>
                    <TableCell>
                      <Chip size="small" label={row.isActive ? 'Active' : 'Inactive'} color={row.isActive ? 'success' : 'default'} />
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => setRevealFor(row)}>
                        Reveal contact
                      </Button>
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

      <ReasonDialog
        open={Boolean(revealFor)}
        title="Reveal customer contact details"
        description={`You are about to see the full phone and email for ${formatPersonName(revealFor?.name) || 'this customer'}. This is logged.`}
        confirmLabel="Reveal"
        confirmColor="warning"
        busy={busy}
        onClose={() => setRevealFor(null)}
        onConfirm={reveal}
      />

      <Dialog open={Boolean(revealed)} onClose={() => setRevealed(null)}>
        <DialogTitle>Contact details</DialogTitle>
        <DialogContent>
          <Typography variant="body2">Name: {revealed?.details.name ? formatPersonName(revealed.details.name) : '—'}</Typography>
          <Typography variant="body2">Phone: {revealed?.details.phone ?? '—'}</Typography>
          <Typography variant="body2">Email: {revealed?.details.email ?? '—'}</Typography>
          <Alert severity="info" sx={{ mt: 2 }}>
            Do not copy these details into tickets or chat. Use them only for the support task recorded in the reason.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRevealed(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
