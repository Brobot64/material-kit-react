import type { IconifyName } from 'src/components/iconify';

import { alpha } from '@mui/material/styles';
import MenuItem from '@mui/material/MenuItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemIcon from '@mui/material/ListItemIcon';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------
// Menu row for row actions. `tone="danger"` is for destructive actions
// (delete, suspend, revoke): red text and icon, soft red hover.
// ----------------------------------------------------------------------

export type ActionMenuItemProps = Omit<React.ComponentProps<typeof MenuItem>, 'children'> & {
  icon?: IconifyName;
  tone?: 'default' | 'danger';
  children: React.ReactNode;
};

export function ActionMenuItem({
  icon,
  tone = 'default',
  children,
  sx,
  ...other
}: ActionMenuItemProps) {
  const danger = tone === 'danger';

  return (
    <MenuItem
      {...other}
      sx={[
        (theme) =>
          danger
            ? {
                color: theme.palette.error.main,
                '& .MuiListItemIcon-root': { color: theme.palette.error.main },
                '&:hover, &:focus-visible': {
                  backgroundColor: alpha(theme.palette.error.main, 0.08),
                  color: theme.palette.error.dark,
                },
                '&.Mui-disabled': { color: alpha(theme.palette.error.main, 0.45) },
              }
            : {},
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {icon && (
        <ListItemIcon>
          <Iconify icon={icon} width={18} />
        </ListItemIcon>
      )}
      <ListItemText primary={children} />
    </MenuItem>
  );
}
