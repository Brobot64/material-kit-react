/**
 * Pure mapping between locally queued documents and the server's batch sync
 * protocol. Kept free of I/O so the rules can be tested directly.
 */

export type SyncKind = 'SALE' | 'CUSTOMER' | 'STOCK_RECEIVE';

export type SyncOp = {
  opId: string;
  kind: SyncKind;
  payload: Record<string, unknown>;
};

export type ServerOutcome = {
  opId: string;
  kind: string;
  status: 'APPLIED' | 'DUPLICATE' | 'REJECTED' | 'RETRY';
  result?: Record<string, unknown>;
  error?: { code: string; message: string };
};

export type LocalDoc = Record<string, unknown> & { id?: string };

/** Documents that are waiting to be sent, keyed by the collection they live in. */
export type PendingDocs = {
  sales: LocalDoc[];
  customers: LocalDoc[];
  stockIntents: LocalDoc[];
};

export type OpPlan = {
  ops: SyncOp[];
  /** Maps each opId back to its local document so results can be applied. */
  byOpId: Map<string, { collection: 'sales' | 'customers' | 'stock_intents'; doc: LocalDoc }>;
};

export const SERVER_BATCH_LIMIT = 100;

/**
 * Stock transfers are not yet queued through the batch protocol. They stay pending
 * on the device instead of being sent through a path that cannot deduplicate them.
 */
export function isQueueableIntent(doc: LocalDoc): boolean {
  return String(doc.kind || 'receive') === 'receive';
}

export function planOps(pending: PendingDocs): OpPlan {
  const ops: SyncOp[] = [];
  const byOpId: OpPlan['byOpId'] = new Map();

  const add = (
    opId: string,
    kind: SyncKind,
    payload: Record<string, unknown>,
    collection: 'sales' | 'customers' | 'stock_intents',
    doc: LocalDoc
  ) => {
    if (!opId || byOpId.has(opId)) return;
    ops.push({ opId, kind, payload });
    byOpId.set(opId, { collection, doc });
  };

  for (const sale of pending.sales) {
    const opId = String(sale.clientSaleId || sale.id || '');
    add(
      opId,
      'SALE',
      {
        outletId: sale.outletId,
        items: sale.items,
        paymentMethod: sale.paymentMethod,
        amountPaid: sale.amountPaid,
        customerId: sale.customerId,
        paymentDeadline: sale.paymentDeadline,
        paymentRemark: sale.paymentRemark,
        notes: sale.notes,
      },
      'sales',
      sale
    );
  }

  for (const customer of pending.customers) {
    const opId = String(customer.id || customer.clientCustomerId || '');
    add(
      opId,
      'CUSTOMER',
      {
        fullName: customer.fullName,
        phone: customer.phone,
        email: customer.email,
        notes: customer.notes,
        tags: customer.tags,
      },
      'customers',
      customer
    );
  }

  for (const intent of pending.stockIntents) {
    if (!isQueueableIntent(intent)) continue;
    const opId = String(intent.id || intent.clientIntentId || '');
    add(
      opId,
      'STOCK_RECEIVE',
      {
        outletId: intent.outletId,
        productId: intent.productId,
        quantity: intent.quantity,
        unitCost: intent.unitCost,
        notes: intent.notes,
        expiryDate: intent.expiryDate,
        paymentMethod: intent.paymentMethod,
      },
      'stock_intents',
      intent
    );
  }

  return { ops, byOpId };
}

export function chunk<T>(items: T[], size = SERVER_BATCH_LIMIT): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export type LocalAction =
  | { action: 'synced'; serverId: string | null }
  | { action: 'rejected'; reason: string }
  | { action: 'retry' };

/** What to do with a local document once the server has answered for its op. */
export function interpretOutcome(outcome: ServerOutcome): LocalAction {
  switch (outcome.status) {
    case 'APPLIED':
    case 'DUPLICATE': {
      const id =
        (outcome.result?._id as string | undefined) ??
        (outcome.result?.movementId as string | undefined) ??
        null;
      return { action: 'synced', serverId: id ? String(id) : null };
    }
    case 'REJECTED':
      return {
        action: 'rejected',
        reason: outcome.error?.message || 'The server rejected this change',
      };
    default:
      return { action: 'retry' };
  }
}
