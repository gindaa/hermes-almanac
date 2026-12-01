import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TTL_MS,
  createEphemeralStorage,
  formatRemainingTtl,
} from './ephemeralStorage.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

const isStringData = (v: unknown): v is { name: string } =>
  typeof v === 'object' && v !== null && typeof (v as { name?: unknown }).name === 'string';

describe('Ephemeral storage with 24h TTL', () => {
  it('given_saved_payload_when_loaded_before_ttl_then_returns_data', () => {
    const mem = createMemoryStorage();
    const store = createEphemeralStorage('test-key', { storage: mem });
    const start = 1_000_000;

    store.save('gaplek', { name: 'Table 1' }, start);
    const loaded = store.load('gaplek', isStringData, start + 60_000);

    expect(loaded).not.toBeNull();
    expect(loaded?.data.name).toBe('Table 1');
    expect(store.getRemainingMs(start + 60_000)).toBe(DEFAULT_TTL_MS - 60_000);
  });

  it('given_saved_payload_when_24h_elapsed_then_purges_and_returns_null', () => {
    const mem = createMemoryStorage();
    const store = createEphemeralStorage('test-key', { storage: mem });
    const start = 1_000_000;

    store.save('gaplek', { name: 'Expired' }, start);
    const loaded = store.load('gaplek', isStringData, start + DEFAULT_TTL_MS);

    expect(loaded).toBeNull();
    expect(mem.map.has('test-key')).toBe(false);
  });

  it('given_subsequent_save_when_time_advances_then_sliding_ttl_refreshes', () => {
    const mem = createMemoryStorage();
    const store = createEphemeralStorage('test-key', { storage: mem });
    const t0 = 1_000_000;
    const t1 = t0 + DEFAULT_TTL_MS - 1_000;

    store.save('gaplek', { name: 'Round 1' }, t0);
    store.save('gaplek', { name: 'Round 2' }, t1);

    const loaded = store.load('gaplek', isStringData, t0 + DEFAULT_TTL_MS + 5_000);
    expect(loaded?.data.name).toBe('Round 2');
  });

  it('given_corrupted_json_or_version_mismatch_when_loaded_then_clears_and_returns_null', () => {
    const mem = createMemoryStorage();
    const store = createEphemeralStorage('test-key', { storage: mem });

    mem.setItem('test-key', '{not-valid-json');
    expect(store.load('gaplek', isStringData)).toBeNull();
    expect(mem.map.has('test-key')).toBe(false);

    mem.setItem(
      'test-key',
      JSON.stringify({
        version: 99,
        gameId: 'gaplek',
        savedAt: 100,
        expiresAt: 9999999999999,
        data: { name: 'Old' },
      }),
    );
    expect(store.load('gaplek', isStringData, 200)).toBeNull();
    expect(mem.map.has('test-key')).toBe(false);
  });

  it('given_throwing_storage_when_saved_or_loaded_then_degrades_gracefully', () => {
    const brokenStorage = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    const store = createEphemeralStorage('test-key', { storage: brokenStorage });

    expect(store.save('gaplek', { name: 'Safe' })).toBeNull();
    expect(store.load('gaplek', isStringData)).toBeNull();
    expect(() => store.clear()).not.toThrow();
    expect(formatRemainingTtl(90 * 60_000)).toBe('1h 30m left');
  });
});
