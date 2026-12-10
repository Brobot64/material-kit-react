import { useState } from 'react';

import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import TextField from '@mui/material/TextField';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import DialogContentText from '@mui/material/DialogContentText';

const MIN_REASON_LENGTH = 10;

type Props = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  confirmColor?: 'primary' | 'error' | 'warning';
  busy?: boolean;
  onClose: () => void;
  /** Receives the trimmed reason. Throw to keep the dialog open. */
  onConfirm: (reason: string) => Promise<void> | void;
  children?: React.ReactNode;
};

/**
 * Every superadmin action is audited with a reason. This dialog makes the
 * reason mandatory in the same place for every action.
 */
export function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  confirmColor = 'primary',
  busy = false,
  onClose,
  onConfirm,
  children,
}: Props) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const valid = reason.trim().length >= MIN_REASON_LENGTH;

  const handleClose = () => {
    setReason('');
    setError('');
    onClose();
  };

  const handleConfirm = async () => {
    setError('');
    try {
      await onConfirm(reason.trim());
      setReason('');
    } catch (err: any) {
      setError(err?.message || 'Action failed');
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {description && <DialogContentText sx={{ mb: 2 }}>{description}</DialogContentText>}
        {children}
        <TextField
          autoFocus
          margin="dense"
          label="Reason (recorded in the audit trail)"
          fullWidth
          multiline
          minRows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          helperText={
            error || `At least ${MIN_REASON_LENGTH} characters. Shown to the second approver where one is needed.`
          }
          error={Boolean(error)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={confirmColor}
          disabled={!valid || busy}
          onClick={handleConfirm}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
