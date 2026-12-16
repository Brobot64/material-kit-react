import { it, vi, expect, afterEach, beforeEach } from 'vitest';

import { api, READ_ONLY_MESSAGE } from './api';

// ----------------------------------------------------------------------
// An expired tenant is read-only: writes never leave the browser, reads still work.
// ----------------------------------------------------------------------

function signIn(appData: Record<string, unknown>, role = 'owner') {
  localStorage.setItem('accessToken', 'token');
  localStorage.setItem('user', JSON.stringify({ id: 'u1', role }));
  localStorage.setItem('appData', JSON.stringify({ role: 'owner', ...appData }));
}

const okResponse = () =>
  new Response(JSON.stringify({ teams: [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

// The global test setup stubs localStorage with no-op mocks; this file needs real storage.
function installMemoryStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => void store.set(key, String(value)),
      removeItem: (key: string) => void store.delete(key),
      clear: () => store.clear(),
    },
  });
}

beforeEach(() => {
  installMemoryStorage();
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => okResponse()));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('refuses a DELETE for an expired tenant before any request is sent', async () => {
  signIn({ isExpired: true });

  await expect(api.deleteTeam('t1')).rejects.toThrow(READ_ONLY_MESSAGE);
  expect(fetch).not.toHaveBeenCalled();
});

it('still lets an expired tenant read', async () => {
  signIn({ isExpired: true });

  await api.getTeams();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('refuses a receipt PDF download for an expired tenant', async () => {
  signIn({ isExpired: true });

  await expect(api.downloadReceiptPdf('sale1', 'biz1')).rejects.toThrow(READ_ONLY_MESSAGE);
  expect(fetch).not.toHaveBeenCalled();
});

it('decides read-only from the subscription end date as well as the flag', async () => {
  signIn({ subscriptionEnd: new Date(Date.now() - 86_400_000).toISOString() });

  await expect(api.deleteTeam('t1')).rejects.toThrow(READ_ONLY_MESSAGE);
});

it('lets an active tenant write', async () => {
  signIn({ subscriptionEnd: new Date(Date.now() + 86_400_000).toISOString() });

  await api.deleteTeam('t1');
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('does not restrict a platform admin', async () => {
  signIn({ isExpired: true }, 'admin');

  await api.deleteTeam('t1');
  expect(fetch).toHaveBeenCalledTimes(1);
});
