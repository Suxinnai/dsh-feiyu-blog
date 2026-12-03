import type { APIRoute } from 'astro';
import {
  getAnimeStore,
  getMergedAnimeList,
  normalizeAnimeStatus,
  sanitizeAnimeId,
} from '../../lib/anime-store';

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
    const list = await getMergedAnimeList();
    return new Response(JSON.stringify({ total: list.length, anime: list }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      },
    });
  } catch (error) {
    console.error('[api/anime GET]', error);
    return new Response(JSON.stringify({ error: '读取追番列表失败' }), {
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
    const action = String(body.action || 'upsert');
    const store = getAnimeStore();

    if (action === 'delete') {
      const id = sanitizeAnimeId(String(body.id || ''));
      if (!id) {
        return new Response(JSON.stringify({ error: '缺少番剧 id' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const removed = await store.remove(id);
      return new Response(JSON.stringify({ removed, id }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const existingList = await getMergedAnimeList();
    const rawId = String(body.id || '');
    const rawTitle = String(body.title || '').trim();
    const matched =
      existingList.find((a) => a.id === sanitizeAnimeId(rawId)) ||
      (rawTitle
        ? existingList.find((a) => a.title.toLowerCase().includes(rawTitle.toLowerCase()))
        : undefined);

    const id = matched?.id || sanitizeAnimeId(rawId || rawTitle || `anime-${Date.now().toString(36)}`);
    if (!id) {
      return new Response(JSON.stringify({ error: '缺少有效番剧 ID 或片名' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const totalEpisodes = Math.max(
      1,
      Number(body.totalEpisodes ?? matched?.totalEpisodes ?? 12)
    );
    let progress =
      body.progress !== undefined
        ? Number(body.progress)
        : matched?.progress ?? 0;
    if (action === 'bump_progress') {
      const delta = Number(body.delta ?? 1);
      progress = (matched?.progress ?? 0) + (Number.isFinite(delta) ? delta : 1);
    }
    progress = Math.max(0, Math.min(totalEpisodes, Math.round(progress)));

    const autoStatus =
      body.status !== undefined
        ? normalizeAnimeStatus(body.status)
        : progress >= totalEpisodes
        ? 'completed'
        : progress > 0
        ? 'watching'
        : matched?.status || 'planned';

    const genre = Array.isArray(body.genre)
      ? body.genre.map((g) => String(g).trim().slice(0, 12)).filter(Boolean).slice(0, 4)
      : matched?.genre;

    const saved = await store.upsert({
      id,
      ...(rawTitle ? { title: rawTitle.slice(0, 80) } : matched ? { title: matched.title } : {}),
      status: autoStatus,
      progress,
      totalEpisodes,
      ...(body.rating !== undefined ? { rating: Math.max(0, Math.min(10, Number(body.rating))) } : {}),
      ...(body.description ? { description: String(body.description).trim().slice(0, 300) } : {}),
      ...(body.cover ? { cover: String(body.cover).trim().slice(0, 300) } : {}),
      ...(body.studio ? { studio: String(body.studio).trim().slice(0, 40) } : {}),
      ...(body.year ? { year: Number(body.year) } : {}),
      ...(body.link ? { link: String(body.link).trim().slice(0, 300) } : {}),
      ...(genre ? { genre } : {}),
      deleted: false,
    });

    return new Response(JSON.stringify({ success: true, anime: saved }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[api/anime POST]', error);
    return new Response(JSON.stringify({ error: '更新追番失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
