import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import { ThemeProvider } from 'src/theme';

import { InventoryView } from './inventory-view';

vi.mock('src/services/api', () => ({
  api: {
    getProductOutlets: vi.fn(async () => ({ results: [{ _id: 'prod-1', name: 'Rice 5kg' }] })),
    getStockMovements: vi.fn(async () => ({ data: [], pagination: { total: 0 } })),
    getStockDiscrepancies: vi.fn(async () => ({ data: [] })),
    receiveStock: vi.fn(async () => ({})),
    transferStock: vi.fn(async () => ({})),
    adjustStock: vi.fn(async () => ({})),
    resolveStockDiscrepancy: vi.fn(async () => ({})),
  },
}));

vi.mock('src/contexts/auth-context', async () => {
  const actual = await vi.importActual('src/contexts/auth-context');
  return {
    ...actual,
    useAuth: () => ({
      outlets: [{ _id: 'outlet-1', name: 'Main Outlet' }],
      appData: { businessId: 'biz-1', role: 'owner', outletId: 'outlet-1' },
    }),
  };
});

vi.mock('src/offline', () => ({
  useOffline: () => ({
    getOfflineProductOutlets: vi.fn(async () => []),
    mutate: vi.fn(async () => undefined),
    status: { online: true, pendingOps: 0, lastSyncedAt: Date.now() },
  }),
}));

async function openReceiveDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /receive stock/i }));
  return screen.findByRole('dialog');
}

describe('InventoryView receive stock dialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('asks how the goods were paid for, defaulting to the supplier account', { timeout: 30000 }, async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <MemoryRouter>
          <InventoryView />
        </MemoryRouter>
      </ThemeProvider>
    );
    const dialog = await openReceiveDialog(user);

    const method = within(dialog).getByRole('combobox', { name: /paid with/i });
    expect(method).toHaveTextContent(/on account/i);

    await user.click(method);
    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Cash — out of the till',
      'Bank transfer',
      'Card',
      'POS',
      'On account — still owed to supplier',
    ]);
  });
});
