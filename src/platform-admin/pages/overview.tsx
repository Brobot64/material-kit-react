import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';

import { PageHeader } from 'src/components/page-header';
import { Iconify, type IconifyName } from 'src/components/iconify';

import { platformAdminApi, type PlatformDashboard } from '../api/platform-admin-api';

// ----------------------------------------------------------------------

function formatNgn(value: number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(value);
}

/** Each KPI gets its own bright gradient so the grid reads at a glance. */
const TONES = {
  indigo: { from: '#6366f1', to: '#4338ca' },
  emerald: { from: '#10b981', to: '#047857' },
  amber: { from: '#f59e0b', to: '#c2410c' },
  rose: { from: '#f43f5e', to: '#be123c' },
  sky: { from: '#0ea5e9', to: '#0369a1' },
  violet: { from: '#8b5cf6', to: '#6d28d9' },
  teal: { from: '#14b8a6', to: '#0f766e' },
  orange: { from: '#f97316', to: '#c2410c' },
  fuchsia: { from: '#d946ef', to: '#a21caf' },
  lime: { from: '#84cc16', to: '#4d7c0f' },
} as const;

type Tone = keyof typeof TONES;

type KpiCardProps = {
  label: string;
  value: string | number;
  hint?: string;
  icon: IconifyName;
  tone: Tone;
};

function KpiCard({ label, value, hint, icon, tone }: KpiCardProps) {
  const palette = TONES[tone];

  return (
    <Box
      sx={{
        p: 2.5,
        height: 1,
        minHeight: 148,
        borderRadius: 2,
        color: 'common.white',
        position: 'relative',
        overflow: 'hidden',
        background: `linear-gradient(135deg, ${palette.from} 0%, ${palette.to} 100%)`,
        boxShadow: `0 12px 24px -12px ${palette.from}`,
        transition: (theme) =>
          theme.transitions.create(['transform', 'box-shadow'], { duration: 200 }),
        '&:hover': {
          transform: 'translateY(-3px)',
          boxShadow: `0 18px 32px -14px ${palette.from}`,
        },
        // decorative glow in the corner
        '&::after': {
          content: '""',
          position: 'absolute',
          right: -36,
          top: -36,
          width: 120,
          height: 120,
          borderRadius: '50%',
          bgcolor: 'rgba(255,255,255,0.14)',
          pointerEvents: 'none',
        },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.25}>
        <Box
          sx={{
            width: 34,
            height: 34,
            flexShrink: 0,
            borderRadius: 1.25,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'rgba(255,255,255,0.22)',
            boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.28)',
          }}
        >
          <Iconify icon={icon} width={20} sx={{ color: 'common.white' }} />
        </Box>
        <Typography
          variant="overline"
          sx={{ color: 'rgba(255,255,255,0.88)', fontWeight: 700, lineHeight: 1.3, minWidth: 0 }}
        >
          {label}
        </Typography>
      </Stack>
      <Typography
        variant="h3"
        sx={{
          mt: 1.5,
          color: 'common.white',
          fontWeight: 800,
          letterSpacing: '-0.02em',
          fontSize: 'clamp(1.35rem, 2vw, 1.85rem)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {value}
      </Typography>
      {hint && (
        <Typography variant="caption" sx={{ display: 'block', mt: 1.5, color: 'rgba(255,255,255,0.86)' }}>
          {hint}
        </Typography>
      )}
    </Box>
  );
}

// ----------------------------------------------------------------------

export default function PlatformOverviewPage() {
  const [data, setData] = useState<PlatformDashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await platformAdminApi.getDashboard();
        if (!cancelled) setData(result);
      } catch (err: any) {
        if (!cancelled) setError(err.message || 'Failed to load dashboard');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!data) return null;

  const cards: KpiCardProps[] = [
    { label: 'Active businesses', value: data.activeBusinesses, icon: 'solar:shop-2-bold-duotone', tone: 'indigo' },
    { label: 'New signups (7d)', value: data.newSignupsWeek, icon: 'solar:user-plus-bold-duotone', tone: 'sky' },
    { label: 'New signups (30d)', value: data.newSignupsMonth, icon: 'solar:calendar-date-bold-duotone', tone: 'violet' },
    {
      label: 'Estimated MRR',
      value: formatNgn(data.mrr),
      hint: 'Active × plan price / month',
      icon: 'solar:wallet-money-bold-duotone',
      tone: 'emerald',
    },
    { label: 'Estimated ARR', value: formatNgn(data.arr), icon: 'solar:graph-up-bold-duotone', tone: 'teal' },
    {
      label: 'Failed / expired renewals',
      value: data.failedRenewals,
      icon: 'solar:danger-triangle-bold-duotone',
      tone: 'rose',
    },
    { label: 'Owners', value: data.users.ownersCount, icon: 'solar:shield-user-bold-duotone', tone: 'amber' },
    { label: 'New users (7d)', value: data.users.newUsersWeek, icon: 'solar:users-group-rounded-bold-duotone', tone: 'fuchsia' },
    { label: 'New users (30d)', value: data.users.newUsersMonth, icon: 'solar:users-group-two-rounded-bold-duotone', tone: 'lime' },
    {
      label: 'Inventory value processed (30d)',
      value: formatNgn(data.inventory?.totalInventoryValueProcessed || 0),
      hint: `${data.inventory?.movementCount ?? 0} stock movements`,
      icon: 'solar:box-bold-duotone',
      tone: 'orange',
    },
    {
      label: 'On-hand inventory value',
      value: formatNgn(data.inventory?.totalOnHandValue || 0),
      hint: 'Sum of WAC × qty across tenants',
      icon: 'solar:dollar-minimalistic-bold-duotone',
      tone: 'indigo',
    },
  ];

  return (
    <Stack spacing={3}>
      <PageHeader
        kicker="Platform"
        title="Overview"
        subtitle="Platform health across all ShopMaster tenants."
      />

      <Grid container spacing={2.5}>
        {cards.map((card) => (
          <Grid key={card.label} size={{ xs: 12, sm: 6, md: 4, xl: 3 }}>
            <KpiCard {...card} />
          </Grid>
        ))}
      </Grid>
    </Stack>
  );
}
