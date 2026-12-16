import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';

import { formatPersonName } from 'src/utils/format-text';

import { useAuth } from 'src/contexts/auth-context';

import { Iconify } from 'src/components/iconify';

import { ReasonDialog } from '../components/ReasonDialog';
import {
  platformAdminApi,
  type PlatformBusinessDetail,
  type PlatformBusinessFeatures,
} from '../api/platform-admin-api';

function formatDate(value?: string | null) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-NG');
}

const DEFAULT_FEATURES: PlatformBusinessFeatures = {
  enableBarcode: false,
  enableReceiptPrinting: true,
  enableLowStockAlerts: true,
  lowStockThreshold: 5,
  enableExpiryTracking: false,
  defaultExpiryNotificationDays: 30,
};

export default function PlatformBusinessDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { startImpersonation } = useAuth();
  const [data, setData] = useState<PlatformBusinessDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDays, setExtendDays] = useState(14);
  const [paidOpen, setPaidOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [features, setFeatures] = useState<PlatformBusinessFeatures>(DEFAULT_FEATURES);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const result = await platformAdminApi.getBusiness(id);
      setData(result);
      setFeatures({ ...DEFAULT_FEATURES, ...(result.features || {}) });
    } catch (err: any) {
      setError(err.message || 'Failed to load business');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      setExtendOpen(false);
      await load();
    } catch (err: any) {
      setError(err.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!data) {
    return <Alert severity="error">{error || 'Business not found'}</Alert>;
  }

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Button startIcon={<Iconify icon="solar:arrow-left-bold-duotone" />} onClick={() => navigate('/admin/businesses')}>
          Back
        </Button>
      </Stack>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
        <Typography variant="h4" sx={{ flexGrow: 1 }}>
          {data.name}
        </Typography>
        <Chip label={data.status} color={data.status === 'active' ? 'success' : 'warning'} />
      </Box>

      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="info" onClose={() => setNotice('')}>{notice}</Alert>}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button
          variant="outlined"
          disabled={busy}
          onClick={() =>
            run(() =>
              platformAdminApi.updateStatus(
                data.id,
                data.status === 'active' ? 'suspended' : 'active'
              )
            )
          }
        >
          {data.status === 'active' ? 'Suspend' : 'Activate'}
        </Button>
        <Button variant="outlined" disabled={busy} onClick={() => setExtendOpen(true)}>
          Extend trial
        </Button>
        <Button variant="contained" disabled={busy} onClick={() => setPaidOpen(true)}>
          Mark paid / renew
        </Button>
        <Button
          variant="contained"
          color="warning"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await startImpersonation({
                businessId: data.id,
                ownerUserId: data.owner?.id,
                reason: 'Platform admin support view',
              });
              navigate('/app');
            })
          }
        >
          View as owner
        </Button>
        <Button
          variant="outlined"
          disabled={busy}
          onClick={() => navigate(`/admin/tickets?businessId=${data.id}`)}
        >
          Create ticket
        </Button>
      </Stack>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Subscription
            </Typography>
            <Stack spacing={1}>
              <Typography variant="body2">Plan: {data.plan?.name || '—'}</Typography>
              <Typography variant="body2">
                Price: {data.plan ? `${data.plan.currency} ${data.plan.price}` : '—'}
              </Typography>
              <Typography variant="body2">Start: {formatDate(data.subscriptionStart)}</Typography>
              <Typography variant="body2">End: {formatDate(data.subscriptionEnd)}</Typography>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Owner
            </Typography>
            <Stack spacing={1}>
              <Typography variant="body2">{formatPersonName(data.owner?.fullName) || '—'}</Typography>
              <Typography variant="body2">{data.owner?.email || '—'}</Typography>
              <Typography variant="body2">Last login: {formatDate(data.lastLoginAt)}</Typography>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Counts
            </Typography>
            <Stack spacing={1}>
              <Typography variant="body2">Outlets: {data.counts?.outlets ?? 0}</Typography>
              <Typography variant="body2">Users: {data.counts?.users ?? 0}</Typography>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Card sx={{ p: 2.5 }}>
            <Stack direction="row" alignItems="center" sx={{ mb: 2 }} spacing={2}>
              <Typography variant="h6" sx={{ flexGrow: 1 }}>
                Feature flags
              </Typography>
              <Button
                size="small"
                variant="contained"
                disabled={busy}
                onClick={() => run(() => platformAdminApi.updateFeatures(data.id, features))}
              >
                Save features
              </Button>
            </Stack>
            <Stack spacing={1}>
              <FormControlLabel
                control={
                  <Switch
                    checked={features.enableBarcode}
                    onChange={(e) => setFeatures((f) => ({ ...f, enableBarcode: e.target.checked }))}
                  />
                }
                label="Enable barcode"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={features.enableReceiptPrinting}
                    onChange={(e) =>
                      setFeatures((f) => ({ ...f, enableReceiptPrinting: e.target.checked }))
                    }
                  />
                }
                label="Enable receipt printing"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={features.enableLowStockAlerts}
                    onChange={(e) =>
                      setFeatures((f) => ({ ...f, enableLowStockAlerts: e.target.checked }))
                    }
                  />
                }
                label="Enable low stock alerts"
              />
              <TextField
                size="small"
                label="Low stock threshold"
                type="number"
                value={features.lowStockThreshold}
                onChange={(e) =>
                  setFeatures((f) => ({ ...f, lowStockThreshold: Number(e.target.value) }))
                }
                sx={{ maxWidth: 240 }}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={features.enableExpiryTracking}
                    onChange={(e) =>
                      setFeatures((f) => ({ ...f, enableExpiryTracking: e.target.checked }))
                    }
                  />
                }
                label="Enable expiry tracking"
              />
              <TextField
                size="small"
                label="Default expiry notification days"
                type="number"
                value={features.defaultExpiryNotificationDays}
                onChange={(e) =>
                  setFeatures((f) => ({
                    ...f,
                    defaultExpiryNotificationDays: Number(e.target.value),
                  }))
                }
                sx={{ maxWidth: 280 }}
              />
            </Stack>
          </Card>
        </Grid>
      </Grid>

      <ReasonDialog
        open={extendOpen}
        title="Request trial extension"
        description="A second admin must approve this before the trial changes."
        confirmLabel="Send for approval"
        busy={busy}
        onClose={() => setExtendOpen(false)}
        onConfirm={async (reason) => {
          await run(() => platformAdminApi.extendTrial(data.id, extendDays, reason));
          setNotice('Extension sent for a second admin to approve.');
        }}
      >
        <TextField
          autoFocus
          margin="dense"
          label="Days"
          type="number"
          fullWidth
          value={extendDays}
          onChange={(e) => setExtendDays(Number(e.target.value))}
          inputProps={{ min: 1, max: 365 }}
        />
      </ReasonDialog>

      <ReasonDialog
        open={paidOpen}
        title="Record payment and renew"
        description="Renews the subscription at the plan price. A second admin must approve it first."
        confirmLabel="Send for approval"
        busy={busy}
        onClose={() => setPaidOpen(false)}
        onConfirm={async (reason) => {
          await run(() => platformAdminApi.markPaid(data.id, { reason }));
          setPaidOpen(false);
          setNotice('Renewal sent for a second admin to approve.');
        }}
      />
    </Stack>
  );
}
