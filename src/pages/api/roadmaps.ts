import type { APIRoute } from 'astro';
import { getMergedRoadmaps, getRoadmapStore } from '../../lib/roadmap-store';

export const prerender = false;

function extractToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  return new URL(request.url).searchParams.get('secret');
}

function isAdmin(request: Request): boolean {
  const expected = process.env.STATUS_SECRET || import.meta.env.STATUS_SECRET;
  if (!expected) return false;
  const token = extractToken(request);
  return Boolean(token && token === expected);
}

export const GET: APIRoute = async () => {
  try {
    const roadmaps = await getMergedRoadmaps();
    const summary = roadmaps.map((r) => {
      let total = 0;
      let completed = 0;
      r.sections.forEach((s) =>
        s.items.forEach((i) => {
          total++;
          if (i.completed) completed++;
        })
      );
      return {
        id: r.id,
        title: r.title,
        isActive: r.isActive,
        completed,
        total,
        percent: total > 0 ? Math.round((completed / total) * 100) : 0,
        sections: r.sections,
      };
    });
    return new Response(JSON.stringify({ roadmaps: summary }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      },
    });
  } catch (error) {
    console.error('[api/roadmaps GET]', error);
    return new Response(JSON.stringify({ error: '读取学习路线失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

export const POST: APIRoute = async ({ request }) => {
  if (!isAdmin(request)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || 'toggle_item');
    const roadmapId = String(body.roadmapId || '').trim();
    const store = getRoadmapStore();

    if (action === 'set_active') {
      const ok = await store.setActive(roadmapId);
      if (!ok) {
        return new Response(JSON.stringify({ error: '路线图不存在' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ success: true, activeId: roadmapId }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const itemId = String(body.itemId || '').trim();
    const completed = typeof body.completed === 'boolean' ? body.completed : undefined;
    if (!roadmapId || !itemId) {
      return new Response(JSON.stringify({ error: '缺少 roadmapId 或 itemId' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const res = await store.toggleItem(roadmapId, itemId, completed);
    if (!res) {
      return new Response(JSON.stringify({ error: '找不到对应的路线图或任务项' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ success: true, ...res }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[api/roadmaps POST]', error);
    return new Response(JSON.stringify({ error: '更新学习路线失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
