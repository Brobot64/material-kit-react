'use client';

import { useMemo } from 'react';

import { usePathname } from 'src/routes/hooks';

import { useBusinessSettings } from 'src/hooks/useBusinessSettings';

import { ThemeProvider } from './theme-provider';

// ----------------------------------------------------------------------
// Platform console (/admin) palette: navy primary, teal secondary.
// Deliberately independent of the tenant brand colour.
// Contrast: white on #1d4e89 ≈ 8.6:1, white on #2563eb ≈ 5.2:1.
// ----------------------------------------------------------------------
const PLATFORM_ADMIN_THEME = {
  colorSchemes: {
    light: {
      palette: {
        primary: {
          lighter: '#e6eef8',
          light: '#a9c3e6',
          main: '#1d4e89',
          dark: '#163d6b',
          darker: '#0f2b4c',
          contrastText: '#ffffff',
        },
        secondary: {
          lighter: '#e0f2f1',
          light: '#5eead4',
          main: '#0f766e',
          dark: '#115e59',
          darker: '#134e4a',
          contrastText: '#ffffff',
        },
      },
    },
    dark: {
      palette: {
        primary: {
          lighter: '#1e3a5f',
          light: '#93c5fd',
          main: '#2563eb',
          dark: '#1d4ed8',
          darker: '#1e40af',
          contrastText: '#ffffff',
        },
      },
    },
  },
} as any;

// Converts a hex string like #2563eb to { r, g, b } channels for MUI CSS vars
function hexToChannel(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `${r} ${g} ${b}`;
}

function lighten(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const r = Math.min(255, parseInt(clean.substring(0, 2), 16) + Math.round(255 * amount));
  const g = Math.min(255, parseInt(clean.substring(2, 4), 16) + Math.round(255 * amount));
  const b = Math.min(255, parseInt(clean.substring(4, 6), 16) + Math.round(255 * amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function darken(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const r = Math.max(0, parseInt(clean.substring(0, 2), 16) - Math.round(255 * amount));
  const g = Math.max(0, parseInt(clean.substring(2, 4), 16) - Math.round(255 * amount));
  const b = Math.max(0, parseInt(clean.substring(4, 6), 16) - Math.round(255 * amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

type Props = { children: React.ReactNode };

export function BusinessThemeProvider({ children }: Props) {
  const { settings } = useBusinessSettings();
  const pathname = usePathname();
  const isPlatformConsole = pathname === '/admin' || pathname.startsWith('/admin/');

  const themeOverrides = useMemo(() => {
    if (isPlatformConsole) return PLATFORM_ADMIN_THEME;

    const primary = settings?.brandPrimaryColor ?? '#250835';
    const secondary = settings?.brandSecondaryColor ?? '#ba59ff';

    return {
      colorSchemes: {
        light: {
          palette: {
            primary: {
              lighter: lighten(primary, 0.45),
              light: lighten(primary, 0.2),
              main: primary,
              dark: darken(primary, 0.1),
              darker: darken(primary, 0.25),
              contrastText: '#ffffff',
            },
            secondary: {
              lighter: lighten(secondary, 0.45),
              light: lighten(secondary, 0.2),
              main: secondary,
              dark: darken(secondary, 0.1),
              darker: darken(secondary, 0.25),
              contrastText: '#ffffff',
            },
          },
        },
        dark: {
          palette: {
            primary: {
              lighter: lighten(primary, 0.45),
              light: lighten(primary, 0.2),
              main: primary,
              dark: darken(primary, 0.1),
              darker: darken(primary, 0.25),
              contrastText: '#ffffff',
            },
          },
        },
      },
    } as any;
  }, [isPlatformConsole, settings?.brandPrimaryColor, settings?.brandSecondaryColor]);

  return (
    <ThemeProvider themeOverrides={themeOverrides}>
      {children}
    </ThemeProvider>
  );
}
