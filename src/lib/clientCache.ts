"use client";

/**
 * Tiny in-memory stale-while-revalidate cache for instant tab switches.
 * Data renders immediately on navigation while fresh data loads in the background.
 */
const memoryCache = new Map<string, { data: unknown; updatedAt: number }>();

export function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  return entry ? (entry.data as T) : null;
}

export function setCached<T>(key: string, data: T): void {
  memoryCache.set(key, { data, updatedAt: Date.now() });
}

export function invalidateCached(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}
