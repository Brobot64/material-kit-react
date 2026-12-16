import Chip from '@mui/material/Chip';
import { alpha } from '@mui/material/styles';

// ----------------------------------------------------------------------
// One mapping for every status/priority pill in the platform console, so
// "active" is green on every page, "suspended" is red everywhere, etc.
// ----------------------------------------------------------------------

export type ChipTone = 'success' | 'warning' | 'error' | 'info' | 'default';

const STATUS_TONE: Record<string, ChipTone> = {
  // healthy / completed
  active: 'success',
  approved: 'success',
  executed: 'success',
  paid: 'success',
  resolved: 'success',
  ok: 'success',
  enabled: 'success',
  // needs attention
  pending: 'warning',
  waiting: 'warning',
  inactive: 'warning',
  trial: 'warning',
  // in motion
  open: 'info',
  in_progress: 'info',
  processing: 'info',
  // failed / blocked
  suspended: 'error',
  rejected: 'error',
  failed: 'error',
  expired: 'error',
  problem: 'error',
  // closed / neutral
  closed: 'default',
  disabled: 'default',
};

const PRIORITY_TONE: Record<string, ChipTone> = {
  urgent: 'error',
  high: 'warning',
  medium: 'info',
  low: 'default',
};

export function toneForStatus(status: string): ChipTone {
  return STATUS_TONE[status.toLowerCase()] ?? 'default';
}

export function toneForPriority(priority: string): ChipTone {
  return PRIORITY_TONE[priority.toLowerCase()] ?? 'default';
}

function label(value: string) {
  return value.replaceAll('_', ' ');
}

type Props = {
  value: string;
  kind?: 'status' | 'priority';
  tone?: ChipTone;
};

/** Soft-tinted pill: tinted background, strong text, no border. */
export function StatusChip({ value, kind = 'status', tone }: Props) {
  const resolved = tone ?? (kind === 'priority' ? toneForPriority(value) : toneForStatus(value));

  return (
    <Chip
      size="small"
      label={label(value)}
      sx={(theme) => {
        if (resolved === 'default') {
          return {
            bgcolor: alpha(theme.palette.grey[500], 0.14),
            color: theme.palette.text.secondary,
            textTransform: 'capitalize',
          };
        }
        const palette = theme.palette[resolved];
        return {
          bgcolor: alpha(palette.main, 0.12),
          color: palette.dark,
          textTransform: 'capitalize',
          ...theme.applyStyles('dark', { color: palette.light }),
        };
      }}
    />
  );
}
