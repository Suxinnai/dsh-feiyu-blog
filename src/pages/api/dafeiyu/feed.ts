import type { APIRoute } from 'astro';
import { getDafeiyuStore } from '../../../lib/dafeiyu-store';
import { getStatusStore, normalizeStatus } from '../../../lib/status-store';

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const [rawStatus, feed] = await Promise.all([
      getStatusStore().get().catch(() => null),
      getDafeiyuStore().get(),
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
  } catch (error) {
    console.error('[api/dafeiyu/feed GET]', error);
    return new Response(
      JSON.stringify({ error: '读取大肥鱼日常档案失败' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
