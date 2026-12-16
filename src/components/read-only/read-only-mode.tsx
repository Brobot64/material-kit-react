import { useEffect } from 'react';

import GlobalStyles from '@mui/material/GlobalStyles';

import { useAuth } from 'src/contexts/auth-context';

// ----------------------------------------------------------------------
// Read-only mode for tenants whose subscription has expired.
//
// Three layers keep the tenant read-only:
//   1. The API client refuses every write before it is sent (services/api.ts).
//   2. The API refuses writes and exports with SUBSCRIPTION_READ_ONLY.
//   3. Here, primary and destructive buttons (the create / save / submit /
//      delete / download actions) are disabled visually and cannot be clicked.
//
// Navigation, tabs, pagination and filters stay usable, so the data can still be read.
// ----------------------------------------------------------------------

export function ReadOnlyMode() {
  const { isReadOnly } = useAuth();

  useEffect(() => {
    if (isReadOnly) {
      document.body.dataset.readOnly = 'true';
    } else {
      delete document.body.dataset.readOnly;
    }
    return () => {
      delete document.body.dataset.readOnly;
    };
  }, [isReadOnly]);

  if (!isReadOnly) return null;

  const blocked = {
    pointerEvents: 'none',
    cursor: 'not-allowed',
    opacity: 0.45,
    boxShadow: 'none',
  } as const;

  return (
    <GlobalStyles
      styles={{
        'body[data-read-only="true"] .MuiButton-contained, body[data-read-only="true"] .MuiButton-containedError, body[data-read-only="true"] .MuiButton-containedPrimary, body[data-read-only="true"] .MuiButton-containedSecondary, body[data-read-only="true"] .MuiButton-outlinedError, body[data-read-only="true"] .MuiIconButton-colorError, body[data-read-only="true"] .MuiLoadingButton-root':
          blocked,
      }}
    />
  );
}
