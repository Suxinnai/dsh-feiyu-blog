import type { APIRoute } from 'astro';
import { getDafeiyuStore, SEED_FEED } from '../../../lib/dafeiyu-store';
import { getStatusStore, normalizeStatus } from '../../../lib/status-store';

export const prerender = false;

export const GET: APIRoute = async () => {
  const [rawStatus, feed] = await Promise.all([
    getStatusStore()
      .get()
      .catch((error) => {
        console.warn('[api/dafeiyu/feed GET] status store fallback:', error);
        return null;
      }),
    getDafeiyuStore()
      .get()
      .catch((error) => {
        console.warn('[api/dafeiyu/feed GET] feed store fallback to seed:', error);
        return SEED_FEED;
      }),
  ]);

  return new Response(
    JSON.stringify({
      status: normalizeStatus(rawStatus),
      feed,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    }
  );
};
