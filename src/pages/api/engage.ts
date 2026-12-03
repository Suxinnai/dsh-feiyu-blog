import type { APIRoute } from 'astro';
import { getEngageStore, sanitizeEngageSlug } from '../../lib/engage-store';
import { checkRateLimit } from '../../lib/rate-limit';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const slug = sanitizeEngageSlug(url.searchParams.get('slug') || 'dafeiyu');
  try {
    const stats = await getEngageStore().get(slug);
    return new Response(JSON.stringify(stats), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.warn('[api/engage GET] fallback:', error);
    return new Response(
      JSON.stringify({ slug, views: 0, rice: 0, globalRice: 18, degraded: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || '').trim();
    const slug = sanitizeEngageSlug(String(body.slug || 'dafeiyu'));

    if (action === 'view') {
      const rl = await checkRateLimit(request, `view:${slug}`, 6, 300);
      if (!rl.allowed) {
        const cur = await getEngageStore().get(slug);
        return new Response(JSON.stringify({ ...cur, throttled: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const views = await getEngageStore().addView(slug);
      return new Response(JSON.stringify({ slug, views }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (action === 'rice') {
      const rl = await checkRateLimit(request, 'feed-rice', 20, 600);
      if (!rl.allowed) {
        return new Response(
          JSON.stringify({ error: '大肥鱼吃撑啦！歇几分钟再来投喂白米饭吧 🍚' }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const res = await getEngageStore().feedRice(slug, 1);
      return new Response(JSON.stringify({ slug, ...res }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: '不支持的操作类型' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[api/engage POST]', error);
    return new Response(JSON.stringify({ error: '操作失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
