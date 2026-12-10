import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { fCurrency } from 'src/utils/format-number';

import { api } from 'src/services/api';
import { ThemeProvider } from 'src/theme';

import { SaleHistoryView } from './sale-history-view';

// Mock the api module
vi.mock('src/services/api', () => ({
  api: {
    getSalesHistory: vi.fn(),
    addSalePayment: vi.fn(),
  },
}));

// The real provider normalises outlets to carry both `_id` and `id`
// (`src/contexts/auth-context.tsx`), and the view reads `appData` for role and
// assigned outlet, so the stand-in has to hand back the same shape. An owner is
// used because the outlet picker is disabled for outlet-scoped staff.
vi.mock('src/contexts/auth-context', async () => {
  const actual = await vi.importActual('src/contexts/auth-context');
  return {
    ...actual,
    useAuth: () => ({
      outlets: [{ id: '1', _id: '1', name: 'Main Outlet' }],
      appData: { role: 'owner', businessId: 'business-1', outletId: '1' },
    }),
  };
});

const OUTLET_SCOPE = { outletId: '1', page: 1, limit: 10 };

/** A sale as the API returns it: `amountPending` always agrees with total minus paid. */
function sale(overrides: Record<string, unknown> = {}) {
  const merged = {
    _id: '69a158f2d55e565d65e2c307',
    businessId: '69628a1cae0d0cf6477cf660',
    outletId: '1',
    cashierId: '69a158f2d55e565d65e2c306',
    subtotal: 3700000,
    discountTotal: 0,
    taxTotal: 0,
    total: 3700000,
    amountPaid: 3700000,
    paymentMethod: 'cash',
    status: 'completed',
    isReturn: false,
    notes: '',
    createdAt: '2026-02-27T08:42:26.415Z',
    ...overrides,
  } as any;
  return { ...merged, amountPending: Math.max(0, merged.total - merged.amountPaid) };
}

function pageOf(data: any[], pagination: Record<string, unknown> = {}) {
  return {
    data,
    pagination: { page: 1, limit: 10, total: data.length, ...pagination },
  };
}

function renderView() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <SaleHistoryView />
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** The whole row that carries the given sale label — money appears in three columns, so text has to be read per row. */
function rowText(saleLabel: string): string {
  const cell = screen.getByText(saleLabel).closest('td');
  return cell?.parentElement?.textContent ?? '';
}

describe('SaleHistoryView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches the owner scope and renders the sale it gets back', async () => {
    api.getSalesHistory.mockResolvedValue(pageOf([sale()]));

    renderView();

    await waitFor(() => {
      expect(api.getSalesHistory).toHaveBeenCalledWith(expect.objectContaining(OUTLET_SCOPE));
    });

    expect(screen.getByText('E2C307')).toBeInTheDocument();
    expect(screen.getByText('COMPLETED')).toBeInTheDocument();
    expect(rowText('E2C307')).toContain(fCurrency(3700000));
  });

  it('renders partially paid status correctly', async () => {
    api.getSalesHistory.mockResolvedValue(pageOf([sale({ _id: '69a158f2d55e565d65e2c308', amountPaid: 1000000, status: 'pending' })]));

    renderView();

    await waitFor(() => {
      expect(screen.getByText('PARTIALLY PAID')).toBeInTheDocument();
    });
    expect(screen.getByText(fCurrency(2700000))).toBeInTheDocument();
  });

  it('renders not paid status correctly', async () => {
    api.getSalesHistory.mockResolvedValue(pageOf([sale({ _id: '69a158f2d55e565d65e2c309', amountPaid: 0, status: 'pending' })]));

    renderView();

    await waitFor(() => {
      expect(screen.getByText('NOT PAID')).toBeInTheDocument();
    });
    expect(rowText('E2C309')).toContain(fCurrency(3700000));
  });

  it('shows "No sales found" message when there are no sales', async () => {
    api.getSalesHistory.mockResolvedValue(pageOf([]));

    renderView();

    await waitFor(() => {
      expect(screen.getByText('No sales found')).toBeInTheDocument();
    });
  });

  it('handles API fetch error', async () => {
    api.getSalesHistory.mockRejectedValue(new Error('Failed to fetch'));

    renderView();

    await waitFor(() => {
      expect(screen.getByText('Failed to fetch sales history')).toBeInTheDocument();
    });
  });

  it('opens and closes the sale details modal', async () => {
    api.getSalesHistory.mockResolvedValue(pageOf([sale()]));

    renderView();

    await waitFor(() => {
      expect(screen.getByText('E2C307')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /view details/i }));

    expect(screen.getByText(/Sale #E2C307/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /close/i }));

    expect(screen.queryByText(/Sale #E2C307/i)).not.toBeInTheDocument();
  });

  it('opens payment modal from sale details modal if balance is not zero', async () => {
    api.getSalesHistory.mockResolvedValue(pageOf([sale({ _id: '69a158f2d55e565d65e2c310', amountPaid: 1000000 })]));

    renderView();

    await waitFor(() => {
      expect(screen.getByText('E2C310')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /view details/i }));

    expect(screen.getByText(/Sale #E2C310/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /complete payment/i }));

    expect(screen.getByRole('heading', { name: /Record Payment/i })).toBeInTheDocument();
    // The details dialog is the one with a heading; the payment dialog repeats the sale id as plain text.
    expect(screen.queryByRole('heading', { name: /E2C310/i })).not.toBeInTheDocument();
  });

  it('opens payment modal directly from row when clicking Pay button', async () => {
    api.getSalesHistory.mockResolvedValue(pageOf([sale({ _id: '69a158f2d55e565d65e2c311', total: 500000, amountPaid: 100000 })]));

    renderView();

    await waitFor(() => {
      expect(screen.getByText('E2C311')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /^pay$/i }));

    expect(screen.getByRole('heading', { name: /Record Payment/i })).toBeInTheDocument();
  });

  it('submits payment through API and closes modal', async () => {
    const partial = sale({ _id: '69a158f2d55e565d65e2c312', total: 1000, amountPaid: 0 });
    api.getSalesHistory.mockResolvedValue(pageOf([partial]));
    api.addSalePayment.mockResolvedValue({});

    renderView();

    await waitFor(() => {
      expect(screen.getByText('E2C312')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /^pay$/i }));

    // The dialog's Amount field is a controlled number input — and the collapsed
    // filter panel behind it holds "Min amount"/"Max amount" — so the label has to
    // match exactly, and one change event replaces the prefilled balance without
    // the per-keystroke loop that never settles in jsdom.
    fireEvent.change(screen.getByLabelText(/^Amount$/i), { target: { value: '600' } });

    await userEvent.click(screen.getByRole('button', { name: /Record Payment/i }));

    await waitFor(() => {
      expect(api.addSalePayment).toHaveBeenCalledWith(partial._id, expect.objectContaining({ amount: 600 }));
      expect(screen.queryByRole('heading', { name: /Record Payment/i })).not.toBeInTheDocument();
    });
  });

  it('navigates to next page correctly', async () => {
    api.getSalesHistory.mockResolvedValueOnce(pageOf([sale({ _id: 'page1sale1' })], { total: 20, hasNextPage: true }));

    renderView();

    await waitFor(() => {
      expect(screen.getByText('1SALE1')).toBeInTheDocument();
      expect(api.getSalesHistory).toHaveBeenCalledWith(expect.objectContaining(OUTLET_SCOPE));
    });

    api.getSalesHistory.mockResolvedValueOnce(pageOf([sale({ _id: 'page2sale1' })], { page: 2, total: 20, hasPrevPage: true }));

    await userEvent.click(screen.getByRole('button', { name: /Next page/i }));

    await waitFor(() => {
      expect(screen.getByText('2SALE1')).toBeInTheDocument();
      expect(api.getSalesHistory).toHaveBeenCalledWith(expect.objectContaining({ outletId: '1', page: 2, limit: 10 }));
    });
  });

  it('changes rows per page correctly', async () => {
    const fiveRows = pageOf(
      Array.from({ length: 5 }, (_, i) => sale({ _id: `limit5sale${i}` })),
      { total: 10, hasNextPage: true }
    );
    api.getSalesHistory.mockResolvedValueOnce(fiveRows);

    renderView();

    await waitFor(() => {
      expect(api.getSalesHistory).toHaveBeenCalledWith(expect.objectContaining(OUTLET_SCOPE));
    });

    api.getSalesHistory.mockResolvedValueOnce(fiveRows);
    await userEvent.click(screen.getByRole('combobox', { name: /Rows per page:/i }));
    await userEvent.click(screen.getByRole('option', { name: '5' }));

    await waitFor(() => {
      expect(api.getSalesHistory).toHaveBeenCalledWith(expect.objectContaining({ outletId: '1', page: 1, limit: 5 }));
      expect(screen.getByText('5SALE0')).toBeInTheDocument();
      expect(screen.queryByText('5SALE6')).not.toBeInTheDocument();
    });
  });
});
