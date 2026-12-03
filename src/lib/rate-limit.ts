/**
 * 轻量滑动窗口 IP 限流 + 垃圾内容拦截
 * 线上走 Upstash REST Redis (INCR + EXPIRE)，本地开发降级为内存 Map
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

const memBuckets = new Map<string, { count: number; expiresAt: number }>();

export function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp =
    request.headers.get('x-real-ip') ||
    request.headers.get('cf-connecting-ip') ||
    'unknown';
  return realIp.trim().slice(0, 64) || 'unknown';
}

export async function checkRateLimit(
  request: Request,
  bucket: string,
  limit: number,
  windowSec: number
): Promise<RateLimitResult> {
  const ip = getClientIp(request);
  const key = `rl:${bucket}:${ip}`;
  const restUrl =
    process.env.UPSTASH_REDIS_REST_URL ||
    import.meta.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    import.meta.env.KV_REST_API_URL;
  const restToken =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    import.meta.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    import.meta.env.KV_REST_API_TOKEN;

  if (restUrl && restToken) {
    try {
      const endpoint = restUrl.replace(/\/$/, '');
      const incrRes = await fetch(`${endpoint}/incr/${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${restToken}` },
      });
      if (incrRes.ok) {
        const json = (await incrRes.json()) as { result?: number };
        const count = Number(json.result || 1);
        if (count === 1) {
          await fetch(`${endpoint}/expire/${encodeURIComponent(key)}/${windowSec}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${restToken}` },
          }).catch(() => {});
        }
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          retryAfterSec: count <= limit ? 0 : windowSec,
        };
      }
    } catch {
      // Redis 异常时降级放行，不阻塞正常访客
    }
  }

  const now = Date.now();
  const cur = memBuckets.get(key);
  if (!cur || cur.expiresAt <= now) {
    memBuckets.set(key, { count: 1, expiresAt: now + windowSec * 1000 });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSec: 0 };
  }
  cur.count += 1;
  return {
    allowed: cur.count <= limit,
    remaining: Math.max(0, limit - cur.count),
    retryAfterSec: cur.count <= limit ? 0 : Math.ceil((cur.expiresAt - now) / 1000),
  };
}

/** 拦截明显的灌水/广告/超多外链评论 */
export function detectSpamContent(content: string): string | null {
  const text = content.trim();
  const urls = text.match(/https?:\/\/[^\s]+/gi) || [];
  if (urls.length > 2) {
    return '单条留言最多包含 2 个链接，请精简后再试~';
  }
  if (/(.)\1{14,}/u.test(text)) {
    return '检测到过多重复字符，请认真写下你的想法哦~';
  }
  if (/(?:代开发票|博彩|菠菜|威尼斯人|葡京娱乐|加微\s*\d{6,}|兼职日结|刷单)/iu.test(text)) {
    return '留言包含疑似广告内容，已被大肥鱼拦下啦~';
  }
  return null;
}
