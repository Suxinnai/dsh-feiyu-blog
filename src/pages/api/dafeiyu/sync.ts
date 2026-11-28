import type { APIRoute } from 'astro';
import {
  getDafeiyuStore,
  type FeiyuComicEntry,
  type FeiyuDiaryEntry,
} from '../../../lib/dafeiyu-store';

export const prerender = false;

function extractToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  const url = new URL(request.url);
  return url.searchParams.get('secret');
}

function sanitizeDiaries(raw: unknown): FeiyuDiaryEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const clean: FeiyuDiaryEntry[] = [];
  for (const item of raw.slice(0, 30)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const day = String(obj.day || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    clean.push({
      day,
      title: String(obj.title || `${day} · 大肥鱼值班日记`).slice(0, 120),
      excerpt: String(obj.excerpt || '').slice(0, 220),
      content: String(obj.content || '').slice(0, 12_000),
      highlights: Array.isArray(obj.highlights)
        ? obj.highlights.map((h) => String(h).slice(0, 260)).slice(0, 6)
        : undefined,
    });
  }
  return clean;
}

function sanitizeComics(raw: unknown): FeiyuComicEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const clean: FeiyuComicEntry[] = [];
  for (const item of raw.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const day = String(obj.day || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const pages = Array.isArray(obj.pages)
      ? obj.pages
          .map((p) => String(p).trim())
          .filter(
            (p) =>
              p.startsWith('/') ||
              p.startsWith('https://') ||
              p.startsWith('http://') ||
              p.startsWith('data:image/')
          )
          .slice(0, 4)
      : [];
    if (pages.length === 0) continue;
    clean.push({
      day,
      title: String(obj.title || `${day} 每日小漫画`).slice(0, 120),
      summary: String(obj.summary || '').slice(0, 360),
      cast: Array.isArray(obj.cast)
        ? obj.cast.map((c) => String(c).slice(0, 32)).slice(0, 8)
        : [],
      pages,
      updatedAt: obj.updatedAt ? String(obj.updatedAt).slice(0, 40) : undefined,
    });
  }
  return clean;
}

export const POST: APIRoute = async ({ request }) => {
  const expectedSecret = process.env.STATUS_SECRET || import.meta.env.STATUS_SECRET;
  if (!expectedSecret) {
    return new Response(
      JSON.stringify({ error: 'STATUS_SECRET is not configured on the server' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const token = extractToken(request);
  if (!token || token !== expectedSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const diaries = sanitizeDiaries(body.diaries);
    const comics = sanitizeComics(body.comics);

    const store = getDafeiyuStore();
    const updated = await store.merge({ diaries, comics });

    return new Response(
      JSON.stringify({
        success: true,
        diariesCount: updated.diaries.length,
        comicsCount: updated.comics.length,
        updatedAt: updated.updatedAt,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[api/dafeiyu/sync POST]', error);
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
