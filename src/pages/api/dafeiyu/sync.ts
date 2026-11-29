import type { APIRoute } from 'astro';
import {
  getDafeiyuStore,
  type FeiyuComicEntry,
  type FeiyuDiaryEntry,
  type FeiyuTravelData,
  type FeiyuTravelEvent,
  type FeiyuTravelJournal,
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

function sanitizeTravel(raw: unknown): FeiyuTravelData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const destination = String(obj.destination || '').trim().slice(0, 64);
  if (!destination && !Array.isArray(obj.journals)) return undefined;

  const events: FeiyuTravelEvent[] = Array.isArray(obj.events)
    ? obj.events
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .slice(0, 30)
        .map((e, idx) => ({
          day: Math.max(1, Math.floor(Number(e.day) || idx + 1)),
          date: String(e.date || '').trim().slice(0, 20),
          did: String(e.did || '').trim().slice(0, 600),
          spent: Math.max(0, Number(e.spent) || 0),
          felt: String(e.felt || '').trim().slice(0, 600),
        }))
    : [];

  const journals: FeiyuTravelJournal[] = Array.isArray(obj.journals)
    ? obj.journals
        .filter((j): j is Record<string, unknown> => Boolean(j && typeof j === 'object'))
        .slice(0, 12)
        .map((j) => ({
          file: String(j.file || '').trim().slice(0, 120),
          title: String(j.title || destination || '大肥鱼云游记').trim().slice(0, 120),
          day: String(j.day || '').trim().slice(0, 20),
          destination: String(j.destination || destination).trim().slice(0, 64),
          content: String(j.content || '').trim().slice(0, 24_000),
        }))
        .filter((j) => j.content.length > 0)
    : [];

  const plannedDays = Math.max(1, Math.min(366, Math.floor(Number(obj.plannedDays) || 3)));
  const completedDays = Math.max(
    0,
    Math.min(plannedDays, Math.floor(Number(obj.completedDays ?? events.length) || 0))
  );

  return {
    traveling: Boolean(obj.traveling),
    destination,
    why: String(obj.why || '').trim().slice(0, 240),
    startedAt: String(obj.startedAt || '').trim().slice(0, 20),
    day: Math.max(1, Math.min(366, Math.floor(Number(obj.day) || 1))),
    completedDays,
    plannedDays,
    budgetYuan: Math.max(0, Number(obj.budgetYuan) || 0),
    spentYuan: Math.max(0, Number(obj.spentYuan) || 0),
    mood: String(obj.mood || '').trim().slice(0, 80),
    lastProcessedOn: obj.lastProcessedOn ? String(obj.lastProcessedOn).slice(0, 20) : null,
    nextScheduleAt: obj.nextScheduleAt ? String(obj.nextScheduleAt).slice(0, 40) : null,
    lastScheduleAt: obj.lastScheduleAt ? String(obj.lastScheduleAt).slice(0, 40) : null,
    qqPushStatus: obj.qqPushStatus ? String(obj.qqPushStatus).slice(0, 40) : '返程后推送',
    events,
    journals,
    updatedAt: Number(obj.updatedAt) || Date.now(),
  };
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
    const travel = sanitizeTravel(body.travel);

    const store = getDafeiyuStore();
    const updated = await store.merge({ diaries, comics, ...(travel ? { travel } : {}) });

    return new Response(
      JSON.stringify({
        success: true,
        diariesCount: updated.diaries.length,
        comicsCount: updated.comics.length,
        hasTravel: Boolean(updated.travel),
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
