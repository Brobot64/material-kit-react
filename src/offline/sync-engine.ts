import { tick, createHLC } from './crdt/hlc';
import { chunk, planOps, interpretOutcome, type ServerOutcome } from './sync-results';
import { db, docKey, saveHLC, setMeta, getStoredHLC, getOrCreateDeviceId } from './db';
import {
  applyOp,
  materialize,
  type SyncOp,
  opsFromPatch,
  mergeEntities,
  type SyncEntity,
} from './crdt/lww-map';


export type SyncStatus = {
  online: boolean;
  syncing: boolean;
  lastSyncedAt: number | null;
  pendingOps: number;
  /** Changes the server refused. They are not retried until someone reviews them. */
  needsAttention: number;
  lastError: string | null;
};

type SyncListeners = Set<(status: SyncStatus) => void>;

function makeOpId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Offline-first sync engine:
 * 1. Mutations write LWW ops to Dexie outbox + local entities
 * 2. On online, push outbox → Cloudflare Worker DO
 * 3. Pull remote ops since cursor and merge locally
 * 4. Optional: hydrate catalog via edge-cache proxy
 */
export class SyncEngine {
  private businessId: string | null = null;
  private token: string | null = null;
  private syncing = false;
  private lastError: string | null = null;
  private lastSyncedAt: number | null = null;
  private listeners: SyncListeners = new Set();
  private online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private boundOnline = () => this.onConnectivityChange(true);
  private boundOffline = () => this.onConnectivityChange(false);
  private periodicTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.boundOnline);
      window.addEventListener('offline', this.boundOffline);
    }
  }

  destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.boundOnline);
      window.removeEventListener('offline', this.boundOffline);
    }
    if (this.periodicTimer) {
      clearInterval(this.periodicTimer);
      this.periodicTimer = null;
    }
    this.listeners.clear();
  }

  configure(params: { businessId: string | null; token: string | null }) {
    this.businessId = params.businessId;
    this.token = params.token;
    void this.emitStatus();
    if (this.businessId && this.token && this.online) {
      void this.sync();
    }
    this.ensurePeriodicSync();
  }

  private ensurePeriodicSync() {
    if (typeof window === 'undefined' || this.periodicTimer) return;
    // Flush pending outbox while online (covers missed `online` events)
    this.periodicTimer = setInterval(() => {
      if (this.online && this.businessId && this.token) {
        void this.sync();
      }
    }, 45_000);
  }

  subscribe(listener: (status: SyncStatus) => void): () => void {
    this.listeners.add(listener);
    void this.getStatus().then(listener);
    return () => this.listeners.delete(listener);
  }

  async getStatus(): Promise<SyncStatus> {
    // Count documents that are waiting to be sent, not outbox rows: the outbox is no longer drained.
    const pendingOps = await db.docs
      .filter((row) => row.businessId === this.businessId && row.doc?._pending === true)
      .count();
    const needsAttention = await db.docs
      .filter((row) => row.businessId === this.businessId && row.doc?.status === 'rejected')
      .count();
    return {
      online: this.online,
      syncing: this.syncing,
      lastSyncedAt: this.lastSyncedAt,
      pendingOps,
      needsAttention,
      lastError: this.lastError,
    };
  }

  private async emitStatus() {
    const status = await this.getStatus();
    this.listeners.forEach((l) => l(status));
  }

  private onConnectivityChange(online: boolean) {
    this.online = online;
    void this.emitStatus();
    if (online) {
      // Immediate sync, then one retry for flaky reconnects
      void this.sync();
      window.setTimeout(() => {
        if (this.online) void this.sync();
      }, 2500);
    }
  }

  /** Apply a local document patch (offline-capable). */
  async mutate(params: {
    collection: string;
    entityId: string;
    patch: Record<string, unknown>;
    tombstone?: boolean;
    /** When true, do not trigger an immediate sync (avoids flush recursion). */
    skipSync?: boolean;
  }): Promise<SyncEntity> {
    if (!this.businessId) throw new Error('SyncEngine: businessId not configured');

    const deviceId = await getOrCreateDeviceId();
    let clock = await getStoredHLC(deviceId);

    const ops: SyncOp[] = [];
    if (params.tombstone) {
      clock = tick(clock);
      ops.push({
        opId: makeOpId(),
        entityId: params.entityId,
        collection: params.collection,
        businessId: this.businessId,
        field: '__deleted',
        value: true,
        clock,
        tombstone: true,
      });
    } else {
      const patchOps = opsFromPatch({
        entityId: params.entityId,
        collection: params.collection,
        businessId: this.businessId,
        patch: params.patch,
        clockForField: () => {
          clock = tick(clock);
          return clock;
        },
        makeOpId,
      });
      ops.push(...patchOps);
    }

    await saveHLC(clock);

    let entity = (await db.entities.get(params.entityId)) ?? null;
    for (const op of ops) {
      entity = applyOp(entity, op);
      // Product-outlet stock is a local projection: the server decrements its own copy
      // when the sale syncs, so these edits are never sent and are not queued.
      if (params.collection !== 'productOutlets') {
        await db.outbox.put({
          ...op,
          createdAt: Date.now(),
          status: 'pending',
          attempts: 0,
        });
      }
    }

    if (!entity) throw new Error('Failed to apply ops');
    await db.entities.put(entity);

    const doc = materialize(entity);
    if (doc) {
      await db.docs.put({
        key: docKey(params.collection, params.entityId),
        collection: params.collection,
        id: params.entityId,
        businessId: this.businessId,
        doc,
        updatedAt: entity.updatedAt,
      });
    } else {
      await db.docs.delete(docKey(params.collection, params.entityId));
    }

    void this.emitStatus();
    if (this.online && !params.skipSync) void this.sync();
    return entity;
  }

  /** Read materialized docs for a collection (offline). */
  async listDocs(collection: string): Promise<Record<string, unknown>[]> {
    if (!this.businessId) return [];
    const rows = await db.docs.where({ collection, businessId: this.businessId }).toArray();
    return rows.map((r) => r.doc);
  }

  async getDoc(collection: string, id: string): Promise<Record<string, unknown> | null> {
    const row = await db.docs.get(docKey(collection, id));
    return row?.doc ?? null;
  }

  /**
   * Send queued sales, customers and stock receipts in batches. The server applies
   * each operation at most once, so resending after a lost response is safe.
   */
  private async flushPendingOps(): Promise<void> {
    if (!this.businessId || !this.token) return;
    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:4000/v1';

    const plan = planOps({
      sales: (await this.listDocs('sales')).filter((d) => d._pending === true || d.status === 'pending_sync'),
      customers: (await this.listDocs('customers')).filter((d) => d._pending === true),
      stockIntents: (await this.listDocs('stock_intents')).filter((d) => d._pending === true),
    });

    for (const batch of chunk(plan.ops)) {
      let response: Response;
      try {
        response = await fetch(`${apiBase}/sync/ops`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.token}` },
          body: JSON.stringify({ ops: batch }),
        });
      } catch {
        return; // connection dropped: everything stays pending for the next attempt
      }
      if (!response.ok) throw new Error(`Sync failed: ${response.status}`);

      const { results } = (await response.json()) as { results: ServerOutcome[] };
      for (const outcome of results) {
        const entry = plan.byOpId.get(outcome.opId);
        if (!entry) continue;
        const action = interpretOutcome(outcome);
        if (action.action === 'retry') continue; // stays pending

        const patch =
          action.action === 'synced'
            ? { ...entry.doc, _pending: false, status: 'synced', serverId: action.serverId, syncedAt: new Date().toISOString(), rejectionReason: undefined }
            : { ...entry.doc, _pending: false, status: 'rejected', rejectionReason: action.reason };

        await this.mutate({ collection: entry.collection, entityId: outcome.opId, patch, skipSync: true });
      }
    }
  }

  /** Full sync: push outbox then pull remote ops. */
  async sync(): Promise<void> {
    if (!this.businessId || !this.token || this.syncing || !this.online) return;

    this.syncing = true;
    this.lastError = null;
    await this.emitStatus();

    try {
      await this.flushPendingOps();
      this.lastSyncedAt = Date.now();
      await setMeta('lastSyncedAt', this.lastSyncedAt);
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'Sync failed';
      console.error('[SyncEngine]', this.lastError);
    } finally {
      this.syncing = false;
      await this.emitStatus();
    }
  }




  private async authHeaders(): Promise<HeadersInit> {
    const deviceId = await getOrCreateDeviceId();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.token}`,
      'X-Business-Id': this.businessId ?? '',
      'X-Device-Id': deviceId,
    };
  }



  /**
   * Hydrate a collection from the API (the sync worker and edge cache are not used).
   * Does not create CRDT ops — used for initial cache fill.
   */
  async hydrateFromApi(originPath: string, collection: string, mapItems: (payload: unknown) => Array<{ id: string; doc: Record<string, unknown> }>): Promise<number> {
    if (!this.businessId || !this.token) return 0;

    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:4000/v1';
    const url = `${apiBase}${originPath.startsWith('/') ? originPath : `/${originPath}`}`;
    const res = await fetch(url, { headers: await this.authHeaders() });
    if (!res.ok) throw new Error(`Hydrate failed: ${res.status}`);

    const payload = await res.json();
    const items = mapItems(payload);
    const deviceId = await getOrCreateDeviceId();
    let clock = await getStoredHLC(deviceId);

    for (const item of items) {
      clock = tick(clock);
      const fields: SyncEntity['fields'] = {};
      for (const [field, value] of Object.entries(item.doc)) {
        if (field === 'id') continue;
        clock = tick(clock);
        fields[field] = { value, clock };
      }

      const entity: SyncEntity = {
        id: item.id,
        collection,
        businessId: this.businessId,
        fields,
        updatedAt: clock.wall,
      };

      const existing = await db.entities.get(item.id);
      const merged = existing ? mergeEntities(existing, entity) : entity;
      await db.entities.put(merged);

      const doc = materialize(merged);
      if (doc) {
        await db.docs.put({
          key: docKey(collection, item.id),
          collection,
          id: item.id,
          businessId: this.businessId,
          doc,
          updatedAt: merged.updatedAt,
        });
      }
    }

    await saveHLC(clock);
    return items.length;
  }
}

export const syncEngine = new SyncEngine();

/** Ensure device HLC exists on first load. */
export async function bootstrapOffline(): Promise<string> {
  const deviceId = await getOrCreateDeviceId();
  const clock = await getStoredHLC(deviceId);
  if (!clock.deviceId) {
    await saveHLC(createHLC(deviceId));
  }
  return deviceId;
}
