interface CacheEntry<T> {
  expiresAt: number;
  promise: Promise<T>;
}

export function cachedRequest<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  load: () => Promise<T>,
  ttl = 5 * 60 * 1000,
): Promise<T> {
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.promise;

  const entry = {
    expiresAt: Date.now() + ttl,
    promise: load(),
  };
  cache.set(key, entry);
  if (cache.size > 100) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined && oldestKey !== key) cache.delete(oldestKey);
  }
  void entry.promise.catch(() => {
    if (cache.get(key) === entry) cache.delete(key);
  });
  return entry.promise;
}
