/**
 * 轻量内存 TTL 缓存 + 超时防抖工具
 * 用于 Vercel Serverless 热实例复用 Upstash Redis 读取，显著降低页面 TTFB 延迟。
 * 每次写入操作自动失效对应缓存键，保证实时同步。
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memCache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export async function withTtlCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const hit = memCache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  const pending = inflight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const task = loader()
    .then((val) => {
      memCache.set(key, { value: val, expiresAt: Date.now() + ttlMs });
      inflight.delete(key);
      return val;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });

  inflight.set(key, task);
  return task;
}

export function invalidateTtlCache(key: string): void {
  memCache.delete(key);
}

/** 带默认 4 秒超时的 fetch，避免 Upstash 偶发抖动拖垮整个 SSR 页面 */
export function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 4000
): Promise<Response> {
  return fetch(url, {
    ...init,
    signal: init.signal || AbortSignal.timeout(timeoutMs),
  });
}
