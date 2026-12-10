import { MemoryRouter } from 'react-router-dom';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

import { fCurrency } from 'src/utils/format-number';

import { api } from 'src/services/api';
import { ThemeProvider } from 'src/theme';
import { SnackbarProvider } from 'src/contexts/snackbar-context';

import { ReceivablesView } from './receivables-view';

vi.mock('src/services/api', () => ({
  api: {
    getReceivables: vi.fn(),
    getReceivablesAging: vi.fn(),
    payReceivable: vi.fn(),
  },
}));

const auth = vi.hoisted(() => ({
  current: {
    outlets: [{ id: '1', _id: '1', name: 'Main Outlet' }],
    appData: { role: 'owner', businessId: 'business-1', outletId: '1' },
  } as any,
}));

vi.mock('src/contexts/auth-context', async () => {
  const actual = await vi.importActual('src/contexts/auth-context');
  return { ...actual, useAuth: () => auth.current };
});

/** The five buckets in the order the report returns them. */
const BUCKETS = [
  { label: 'Current', minDays: null, maxDays: 0, totalOutstanding: 500, count: 1 },
  { label: '1-30 days', minDays: 1, maxDays: 30, totalOutstanding: 300, count: 2 },
  { label: '31-60 days', minDays: 31, maxDays: 60, totalOutstanding: 0, count: 0 },
  { label: '61-90 days', minDays: 61, maxDays: 90, totalOutstanding: 0, count: 0 },
  { label: '90+ days', minDays: 91, maxDays: null, totalOutstanding: 1200, count: 3 },
];

function renderView() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <SnackbarProvider>
          <ReceivablesView />
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.current = {
    outlets: [{ id: '1', _id: '1', name: 'Main Outlet' }],
    appData: { role: 'owner', businessId: 'business-1', outletId: '1' },
  };
  vi.mocked(api.getReceivables).mockResolvedValue({ data: [], pagination: { total: 0 } } as any);
  vi.mocked(api.getReceivablesAging).mockResolvedValue({ asOf: '2026-03-31', buckets: BUCKETS } as any);
});

describe('receivables aging cards', () => {
  it('shows the buckets the aging report answered with and keeps the rest off the strip', async () => {
    renderView();

    await waitFor(() => expect(screen.getByText('Aging · Current')).toBeInTheDocument());

    expect(screen.getByText(fCurrency(500))).toBeInTheDocument();
    expect(screen.getByText(fCurrency(300))).toBeInTheDocument();
    expect(screen.getByText('2 invoices')).toBeInTheDocument();

    expect(screen.queryByText('Aging · 31-60 days')).not.toBeInTheDocument();
    expect(screen.queryByText('Aging · 90+ days')).not.toBeInTheDocument();
  });

  it('ages only the outlet a scoped account stands in', async () => {
    auth.current = {
      outlets: [{ id: '2', _id: '2', name: 'Second Outlet' }],
      appData: { role: 'store_executive', businessId: 'business-1', outletId: '2' },
    };

    renderView();

    await waitFor(() => expect(api.getReceivablesAging).toHaveBeenCalled());

    expect(api.getReceivablesAging).toHaveBeenCalledWith({ outletId: '2' });
  });

  it('asks for the whole business when an owner has picked no outlet', async () => {
    renderView();

    await waitFor(() => expect(api.getReceivablesAging).toHaveBeenCalled());

    expect(api.getReceivablesAging).toHaveBeenCalledWith({ outletId: undefined });
  });
});
