/**
 * Resilient, safe storage utility with defensive guards against:
 * 1. Sandboxed / restricted iframe SecurityErrors
 * 2. Malformed or corrupt JSON payloads
 * 3. Type mismatches (e.g. expecting Array but received object/null)
 * 4. QuotaExceededError on storage writes
 */

const STORAGE_PREFIX = 'spiritfire_';

export const safeStorage = {
  getRaw(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch (err) {
      console.warn(`[safeStorage:getRaw] Could not read key "${key}":`, err);
      return null;
    }
  },

  setRaw(key: string, value: string): boolean {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      window.localStorage.setItem(key, value);
      return true;
    } catch (err) {
      console.warn(`[safeStorage:setRaw] Could not write key "${key}":`, err);
      return false;
    }
  },

  remove(key: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(key);
    } catch (err) {
      console.warn(`[safeStorage:remove] Could not remove key "${key}":`, err);
    }
  },

  /**
   * Safely reads and JSON-parses a value from localStorage with a fallback.
   * If fallback is an array, ensures the returned value is guaranteed to be an Array.
   */
  getItem<T>(key: string, fallback: T, validator?: (data: unknown) => boolean): T {
    try {
      const raw = this.getRaw(key);
      if (raw === null || raw === undefined || raw === '' || raw === 'undefined' || raw === 'null') {
        return fallback;
      }
      const parsed = JSON.parse(raw);

      if (Array.isArray(fallback)) {
        if (!Array.isArray(parsed)) {
          return fallback;
        }
      }

      if (validator && !validator(parsed)) {
        return fallback;
      }

      return (parsed as T) ?? fallback;
    } catch (err) {
      console.warn(`[safeStorage:getItem] Error parsing key "${key}", using fallback:`, err);
      return fallback;
    }
  },

  /**
   * Safely serializes and saves data to localStorage.
   */
  setItem<T>(key: string, value: T): boolean {
    try {
      const serialized = JSON.stringify(value);
      return this.setRaw(key, serialized);
    } catch (err) {
      console.warn(`[safeStorage:setItem] Error serializing key "${key}":`, err);
      return false;
    }
  },

  /**
   * Deleted IDs Tombstones: Tracks permanently deleted IDs across the entire app
   * to guarantee that deleted items never reappear on page refresh/reload,
   * even if seed arrays or initial data are referenced.
   */
  getDeletedIds(): Set<string> {
    try {
      const raw = this.getRaw('spiritfire_deleted_ids_v2');
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed) : new Set();
    } catch {
      return new Set();
    }
  },

  markIdAsDeleted(id: string): void {
    if (!id) return;
    try {
      const current = this.getDeletedIds();
      current.add(id);
      this.setRaw('spiritfire_deleted_ids_v2', JSON.stringify(Array.from(current)));
    } catch (err) {
      console.warn('[safeStorage:markIdAsDeleted] Error:', err);
    }
  },

  markIdsAsDeleted(ids: string[]): void {
    if (!ids || ids.length === 0) return;
    try {
      const current = this.getDeletedIds();
      ids.forEach((id) => {
        if (id) current.add(id);
      });
      this.setRaw('spiritfire_deleted_ids_v2', JSON.stringify(Array.from(current)));
    } catch (err) {
      console.warn('[safeStorage:markIdsAsDeleted] Error:', err);
    }
  },

  isIdDeleted(id: string): boolean {
    if (!id) return false;
    return this.getDeletedIds().has(id);
  },

  filterOutDeleted<T extends { id: string }>(items: T[]): T[] {
    if (!Array.isArray(items) || items.length === 0) return items || [];
    const deleted = this.getDeletedIds();
    if (deleted.size === 0) return items;
    return items.filter((item) => item && item.id && !deleted.has(item.id));
  },

  /**
   * Wipes all spiritfire_* keys from storage to recover from corrupted state
   */
  clearAllAppData(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith(STORAGE_PREFIX) || k.includes('spiritfire'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));

      // Also clean sessionStorage
      if (window.sessionStorage) {
        window.sessionStorage.clear();
      }
      console.info('[safeStorage:clearAllAppData] Application storage wiped cleanly.');
    } catch (err) {
      console.error('[safeStorage:clearAllAppData] Failed to clear storage:', err);
    }
  },
};

export const safeSessionStorage = {
  getRaw(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return null;
      return window.sessionStorage.getItem(key);
    } catch (err) {
      console.warn(`[safeSessionStorage:getRaw] Could not read key "${key}":`, err);
      return null;
    }
  },

  setRaw(key: string, value: string): boolean {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return false;
      window.sessionStorage.setItem(key, value);
      return true;
    } catch (err) {
      console.warn(`[safeSessionStorage:setRaw] Could not write key "${key}":`, err);
      return false;
    }
  },

  remove(key: string): void {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return;
      window.sessionStorage.removeItem(key);
    } catch (err) {
      console.warn(`[safeSessionStorage:remove] Could not remove key "${key}":`, err);
    }
  },

  getItem<T>(key: string, fallback: T): T {
    try {
      const raw = this.getRaw(key);
      if (raw === null || raw === undefined || raw === '' || raw === 'undefined' || raw === 'null') {
        return fallback;
      }
      const parsed = JSON.parse(raw);
      return (parsed as T) ?? fallback;
    } catch (err) {
      console.warn(`[safeSessionStorage:getItem] Error parsing key "${key}":`, err);
      return fallback;
    }
  },

  setItem<T>(key: string, value: T): boolean {
    try {
      const serialized = JSON.stringify(value);
      return this.setRaw(key, serialized);
    } catch (err) {
      console.warn(`[safeSessionStorage:setItem] Error serializing key "${key}":`, err);
      return false;
    }
  },
};
