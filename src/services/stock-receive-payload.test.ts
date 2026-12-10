import { it, vi, expect, beforeEach } from 'vitest';

import { api } from './api';

const received = () => {
  const [url, init] = vi.mocked(fetch).mock.calls[0];
  return { url: String(url), body: JSON.parse(String(init.body)) };
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 201, json: async () => ({ success: true }) }))
  );
});

it('carries the settlement method so the receipt is paid from the till and not owed', async () => {
  await api.receiveStock({
    businessId: 'biz-1',
    outletId: 'outlet-1',
    productId: 'prod-1',
    quantity: 10,
    unitCost: 500,
    paymentMethod: 'cash',
  });

  const { url, body } = received();
  expect(url).toContain('/stock/receive');
  expect(body).toMatchObject({ paymentMethod: 'cash', type: 'purchase', totalCost: 5000 });
});

it('sends no method when the caller has not chosen one, leaving the backend default', async () => {
  await api.receiveStock({
    businessId: 'biz-1',
    outletId: 'outlet-1',
    productId: 'prod-1',
    quantity: 10,
    unitCost: 500,
  });

  expect(received().body).not.toHaveProperty('paymentMethod');
});
