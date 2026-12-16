import { it, expect, describe } from 'vitest';

import { chunk, planOps, interpretOutcome, isQueueableIntent, SERVER_BATCH_LIMIT } from './sync-results';

describe('planOps', () => {
  it('uses the client sale id as the operation id, so a retry is the same operation', () => {
    const plan = planOps({
      sales: [{ id: 'sale-local-1', clientSaleId: 'sale-local-1', outletId: 'o1', items: [], paymentMethod: 'cash', amountPaid: 500 }],
      customers: [],
      stockIntents: [],
    });

    expect(plan.ops).toHaveLength(1);
    expect(plan.ops[0]).toMatchObject({ opId: 'sale-local-1', kind: 'SALE' });
    expect(plan.byOpId.get('sale-local-1')?.collection).toBe('sales');
  });

  it('keeps every customer and stock receipt under its own operation id', () => {
    const plan = planOps({
      sales: [],
      customers: [{ id: 'cust-1', fullName: 'Ada', phone: '0800' }],
      stockIntents: [{ id: 'intent-1', kind: 'receive', outletId: 'o1', productId: 'p1', quantity: 5, unitCost: 100 }],
    });

    expect(plan.ops.map((op) => op.kind)).toEqual(['CUSTOMER', 'STOCK_RECEIVE']);
    expect(plan.ops.map((op) => op.opId)).toEqual(['cust-1', 'intent-1']);
  });

  it('does not send the same operation twice in one plan', () => {
    const plan = planOps({
      sales: [{ id: 's1', outletId: 'o1' }, { id: 's1', outletId: 'o1' }],
      customers: [],
      stockIntents: [],
    });

    expect(plan.ops).toHaveLength(1);
  });

  it('holds stock transfers back instead of sending them through a path that cannot deduplicate', () => {
    const plan = planOps({
      sales: [],
      customers: [],
      stockIntents: [{ id: 't1', kind: 'transfer', fromOutletId: 'a', toOutletId: 'b' }],
    });

    expect(plan.ops).toHaveLength(0);
    expect(isQueueableIntent({ kind: 'transfer' })).toBe(false);
    expect(isQueueableIntent({})).toBe(true);
  });
});

describe('interpretOutcome', () => {
  it('marks an applied or replayed operation as synced with the server id', () => {
    expect(interpretOutcome({ opId: 'a', kind: 'SALE', status: 'APPLIED', result: { _id: 'srv-1' } })).toEqual({
      action: 'synced',
      serverId: 'srv-1',
    });
    expect(interpretOutcome({ opId: 'a', kind: 'SALE', status: 'DUPLICATE', result: { _id: 'srv-1' } })).toEqual({
      action: 'synced',
      serverId: 'srv-1',
    });
  });

  it('reports a rejection with the reason, so the device stops retrying it', () => {
    expect(
      interpretOutcome({
        opId: 'a',
        kind: 'SALE',
        status: 'REJECTED',
        error: { code: 'SALE_INSUFFICIENT_STOCK', message: 'Only 2 left' },
      })
    ).toEqual({ action: 'rejected', reason: 'Only 2 left' });
  });

  it('keeps a retryable operation pending', () => {
    expect(interpretOutcome({ opId: 'a', kind: 'SALE', status: 'RETRY' })).toEqual({ action: 'retry' });
  });
});

describe('chunk', () => {
  it('splits a long queue into batches within the server limit', () => {
    const items = Array.from({ length: SERVER_BATCH_LIMIT * 2 + 1 }, (_, i) => i);
    const parts = chunk(items);

    expect(parts).toHaveLength(3);
    expect(parts.every((part) => part.length <= SERVER_BATCH_LIMIT)).toBe(true);
    expect(parts.flat()).toEqual(items);
  });
});
