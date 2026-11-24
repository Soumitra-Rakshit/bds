/**
 * Bangladesh Debaters Society (BDS)
 * 4-Layer Frontend Caching Engine:
 * - L1: In-Memory LRU Map + In-flight Request Deduplication + Stale-While-Revalidate (SWR)
 * - L2: Persistent IndexedDB (bds-frontend-cache-v1) for instant cold-boot hydration
 * - Cross-Tab & Service Worker Invalidation Bridge
 */

export interface CacheEntry<T = unknown> {
  key: string;
  value: T;
  version?: number | string;
  timestamp: number;
  ttlMs: number;
  swrMs: number;
}

export interface SwrOptions<T> {
  ttlMs?: number;
  swrMs?: number;
  persistToIdb?: boolean;
  onRevalidated?: (fresh: T, version?: number | string) => void;
}

const IDB_NAME = "bds-frontend-cache-v1";
const IDB_STORE = "kv";
const IDB_VERSION = 1;
const DEFAULT_MAX_L1_ENTRIES = 100;
const DEFAULT_TTL_MS = 60_000; // 1 minute fresh
const DEFAULT_SWR_MS = 24 * 60 * 60 * 1000; // 24 hours stale-while-revalidate

export function notifyServiceWorkerInvalidateCms(): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    navigator.serviceWorker.controller?.postMessage({ type: "INVALIDATE_CMS" });
  } catch {}
}

class FrontendCacheEngine {
  private l1 = new Map<string, CacheEntry<unknown>>();
  private inFlight = new Map<string, Promise<unknown>>();
  private maxEntries: number;
  private idbPromise: Promise<IDBDatabase | null> | null = null;
  private syncChannel: BroadcastChannel | null = null;

  constructor(maxEntries = DEFAULT_MAX_L1_ENTRIES) {
    this.maxEntries = maxEntries;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      try {
        this.syncChannel = new BroadcastChannel("bds-cache-sync");
        this.syncChannel.onmessage = (event) => {
          const msg = event.data as { type?: string; key?: string } | null;
          if (!msg) return;
          if (msg.type === "INVALIDATE_KEY" && msg.key) {
            this.l1.delete(msg.key);
          } else if (msg.type === "INVALIDATE_ALL") {
            this.l1.clear();
          }
        };
      } catch {
        this.syncChannel = null;
      }
    }
  }

  private openIdb(): Promise<IDBDatabase | null> {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      return Promise.resolve(null);
    }
    if (this.idbPromise) return this.idbPromise;

    this.idbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: "key" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    return this.idbPromise;
  }

  private async idbGet<T>(key: string): Promise<CacheEntry<T> | null> {
    const db = await this.openIdb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readonly");
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve((req.result as CacheEntry<T>) || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async idbSet<T>(entry: CacheEntry<T>): Promise<void> {
    const db = await this.openIdb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        const store = tx.objectStore(IDB_STORE);
        store.put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async idbDelete(key: string): Promise<void> {
    const db = await this.openIdb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async idbClear(): Promise<void> {
    const db = await this.openIdb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private setL1<T>(entry: CacheEntry<T>): void {
    if (this.l1.has(entry.key)) {
      this.l1.delete(entry.key);
    } else if (this.l1.size >= this.maxEntries) {
      const oldestKey = this.l1.keys().next().value;
      if (oldestKey !== undefined) this.l1.delete(oldestKey);
    }
    this.l1.set(entry.key, entry);
  }

  private getL1<T>(key: string): CacheEntry<T> | null {
    const entry = this.l1.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;
    // Refresh LRU order
    this.l1.delete(key);
    this.l1.set(key, entry);
    return entry;
  }

  getSync<T>(key: string): CacheEntry<T> | null {
    return this.getL1<T>(key);
  }

  async getFromIdb<T>(key: string): Promise<CacheEntry<T> | null> {
    const l1Hit = this.getL1<T>(key);
    if (l1Hit) return l1Hit;

    const idbHit = await this.idbGet<T>(key);
    if (idbHit) {
      this.setL1(idbHit);
    }
    return idbHit;
  }

  async set<T>(
    key: string,
    value: T,
    options?: { ttlMs?: number; swrMs?: number; version?: number | string; persistToIdb?: boolean }
  ): Promise<void> {
    const entry: CacheEntry<T> = {
      key,
      value,
      version: options?.version,
      timestamp: Date.now(),
      ttlMs: options?.ttlMs ?? DEFAULT_TTL_MS,
      swrMs: options?.swrMs ?? DEFAULT_SWR_MS,
    };
    this.setL1(entry);
    if (options?.persistToIdb !== false) {
      await this.idbSet(entry);
    }
  }

  /**
   * Deduplicates concurrent in-flight promises for the same key.
   */
  dedupe<T>(key: string, factory: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const promise = factory().finally(() => {
      if (this.inFlight.get(key) === promise) {
        this.inFlight.delete(key);
      }
    });

    this.inFlight.set(key, promise);
    return promise;
  }

  /**
   * Stale-While-Revalidate fetch across L1 (Memory) -> L2 (IndexedDB) -> Network.
   */
  async swrFetch<T>(
    key: string,
    fetcher: () => Promise<{ data: T; version?: number | string }>,
    options: SwrOptions<T> = {}
  ): Promise<T> {
    const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    const swrMs = options.swrMs ?? DEFAULT_SWR_MS;
    const persistToIdb = options.persistToIdb ?? true;
    const now = Date.now();

    const revalidate = async (previousVersion?: number | string): Promise<T> => {
      return this.dedupe(`swr:${key}`, async () => {
        const result = await fetcher();
        await this.set(key, result.data, {
          ttlMs,
          swrMs,
          version: result.version,
          persistToIdb,
        });
        if (
          options.onRevalidated &&
          (result.version === undefined || result.version !== previousVersion)
        ) {
          options.onRevalidated(result.data, result.version);
        }
        return result.data;
      });
    };

    const l1Entry = this.getL1<T>(key);
    if (l1Entry) {
      const age = now - l1Entry.timestamp;
      if (age <= l1Entry.ttlMs) {
        return l1Entry.value;
      }
      if (age <= l1Entry.swrMs) {
        void revalidate(l1Entry.version).catch(() => {});
        return l1Entry.value;
      }
    }

    const idbEntry = await this.idbGet<T>(key);
    if (idbEntry) {
      this.setL1(idbEntry);
      const age = now - idbEntry.timestamp;
      if (age <= idbEntry.ttlMs) {
        return idbEntry.value;
      }
      if (age <= idbEntry.swrMs) {
        void revalidate(idbEntry.version).catch(() => {});
        return idbEntry.value;
      }
    }

    return revalidate();
  }

  async invalidate(key: string): Promise<void> {
    this.l1.delete(key);
    await this.idbDelete(key);
    try {
      this.syncChannel?.postMessage({ type: "INVALIDATE_KEY", key });
    } catch {}
  }

  async invalidateAll(): Promise<void> {
    this.l1.clear();
    await this.idbClear();
    try {
      this.syncChannel?.postMessage({ type: "INVALIDATE_ALL" });
    } catch {}
    notifyServiceWorkerInvalidateCms();
  }
}

export const frontendCache = new FrontendCacheEngine();
