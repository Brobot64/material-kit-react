import { useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';

import { superadminApi, type HealthReport } from '../api/superadmin-api';

function Tile({ label, ok, detail, pending = false }: { label: string; ok: boolean; detail?: string; pending?: boolean }) {
  return (
    <Card>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="subtitle1">{label}</Typography>
          <Chip
            size="small"
            label={ok ? 'OK' : pending ? 'Pending' : 'Problem'}
            color={ok ? 'success' : pending ? 'warning' : 'error'}
          />
        </Stack>
        {detail && (
          <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-word' }}>
            {detail}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

export default function HealthPage() {
  const [report, setReport] = useState<HealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setReport(await superadminApi.health());
    } catch (err: any) {
      setError(err.message || 'Health check failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4">System health</Typography>
          <Typography variant="body2" color="text.secondary">
            Dependencies, live feature flags and what is waiting for a decision.
          </Typography>
        </Box>
        <Button variant="outlined" onClick={load} disabled={loading}>
          Refresh
        </Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading && !report ? (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        report && (
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 4 }}>
              <Tile label="Database" ok={report.dependencies.mongo.ok} detail={`State: ${report.dependencies.mongo.state}`} />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Tile
                label="Redis (cache, locks, rate limits)"
                ok={report.dependencies.redis.ok}
                detail={report.dependencies.redis.ok ? `Responded in ${report.dependencies.redis.ms} ms` : report.dependencies.redis.error}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Tile
                label="Approvals awaiting a decision"
                ok={report.approvals.awaitingDecision === 0}
                pending
                detail={`${report.approvals.awaitingDecision} open`}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card>
                <CardContent>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>
                    Runtime
                  </Typography>
                  <Typography variant="body2">Environment: {report.nodeEnv}</Typography>
                  <Typography variant="body2">Uptime: {Math.round(report.uptimeSeconds / 60)} min</Typography>
                  <Typography variant="body2">
                    Sync worker: {report.syncWorkerEnabled ? 'enabled' : 'disabled (launch scope)'}
                  </Typography>
                  <Typography variant="body2">
                    Last platform action:{' '}
                    {report.lastPlatformAction
                      ? `${report.lastPlatformAction.action} at ${new Date(report.lastPlatformAction.createdAt).toLocaleString('en-NG')}`
                      : 'none'}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card>
                <CardContent>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>
                    Feature flags (live)
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {Object.entries(report.featureFlags).map(([name, on]) => (
                      <Chip key={name} size="small" label={`${name}: ${on ? 'on' : 'off'}`} />
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )
      )}
    </Box>
  );
}
