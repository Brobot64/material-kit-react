import { useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Card from '@mui/material/Card';
import Tabs from '@mui/material/Tabs';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';
import CircularProgress from '@mui/material/CircularProgress';

import { formatPersonName } from 'src/utils/format-text';

import { superadminApi } from '../api/superadmin-api';
import { StatusChip } from '../components/StatusChip';
import { ReasonDialog } from '../components/ReasonDialog';

import type { PlatformApproval } from '../api/platform-admin-api';

const ACTION_LABEL: Record<string, string> = {
  MARK_PAID: 'Mark paid / renew',
  EXTEND_TRIAL: 'Extend trial',
};


function formatDate(value?: string) {
  return value ? new Date(value).toLocaleString('en-NG') : '—';
}

function nameOf(ref: PlatformApproval['requestedBy']) {
  if (!ref) return '—';
  if (typeof ref === 'string') return ref;
  return ref.fullName || ref.email || ref._id;
}

function businessNameOf(ref: PlatformApproval['targetBusinessId']) {
  if (!ref) return '—';
  if (typeof ref === 'string') return ref;
  return ref.name || ref._id;
}

type Pending = { approval: PlatformApproval; mode: 'approve' | 'reject' } | null;

export default function ApprovalsPage() {
  const [status, setStatus] = useState<'PENDING' | 'EXECUTED' | 'REJECTED' | 'FAILED' | ''>('PENDING');
  const [rows, setRows] = useState<PlatformApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await superadminApi.listApprovals({ status: status || undefined });
      setRows(result.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load approvals');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const confirm = async (text: string) => {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending.mode === 'approve') {
        await superadminApi.approve(pending.approval._id, text);
        setNotice('Approved and executed.');
      } else {
        await superadminApi.rejectApproval(pending.approval._id, text);
        setNotice('Request rejected.');
      }
      setPending(null);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" sx={{ mb: 1 }}>
        Approvals
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Money actions wait here until a second admin approves them. You cannot approve a request you
        made.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      <Card>
        <Tabs value={status} onChange={(_, value) => setStatus(value)} sx={{ px: 2 }}>
          <Tab label="Awaiting decision" value="PENDING" />
          <Tab label="Executed" value="EXECUTED" />
          <Tab label="Failed" value="FAILED" />
          <Tab label="Rejected" value="REJECTED" />
          <Tab label="All" value="" />
        </Tabs>

        {loading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <TableContainer>
            <Table size="small" sx={{ minWidth: 960 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Requested</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Business</TableCell>
                  <TableCell>Requested by</TableCell>
                  <TableCell>Reason</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right" sx={{ position: 'sticky', right: 0, bgcolor: 'background.paper', zIndex: 1 }}>Decision</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      Nothing here.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((row) => (
                  <TableRow key={row._id} hover>
                    <TableCell>{formatDate(row.createdAt)}</TableCell>
                    <TableCell>
                      <Stack spacing={0.5}>
                        <Typography variant="body2">{ACTION_LABEL[row.action] ?? row.action}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {Object.entries(row.payload || {})
                            .map(([k, v]) => `${k}: ${String(v)}`)
                            .join(', ') || '—'}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>{businessNameOf(row.targetBusinessId)}</TableCell>
                    <TableCell>{formatPersonName(nameOf(row.requestedBy))}</TableCell>
                    <TableCell sx={{ maxWidth: 260 }}>{row.reason}</TableCell>
                    <TableCell>
                      <StatusChip value={row.status} />
                      {row.error && (
                        <Typography variant="caption" color="error" display="block">
                          {row.error}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', position: 'sticky', right: 0, bgcolor: 'background.paper', zIndex: 1, boxShadow: '-8px 0 8px -8px rgba(0,0,0,0.18)' }}>
                      {row.status === 'PENDING' ? (
                        <Stack direction="row" spacing={1} justifyContent="flex-end">
                          <Button size="small" variant="contained" onClick={() => setPending({ approval: row, mode: 'approve' })}>
                            Approve
                          </Button>
                          <Button size="small" color="error" onClick={() => setPending({ approval: row, mode: 'reject' })}>
                            Reject
                          </Button>
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          {row.decidedAt ? `by ${nameOf(row.decidedBy)}` : '—'}
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      <ReasonDialog
        open={Boolean(pending)}
        title={pending?.mode === 'approve' ? 'Approve and run this action' : 'Reject this request'}
        description={
          pending?.mode === 'approve'
            ? `${ACTION_LABEL[pending.approval.action] ?? pending.approval.action} will run now. Add your reason for approving.`
            : 'The requester will see this decision.'
        }
        confirmLabel={pending?.mode === 'approve' ? 'Approve' : 'Reject'}
        confirmColor={pending?.mode === 'approve' ? 'primary' : 'error'}
        busy={busy}
        onClose={() => setPending(null)}
        onConfirm={confirm}
      />
    </Box>
  );
}
