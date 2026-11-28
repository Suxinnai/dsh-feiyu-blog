import type { APIRoute } from 'astro';
import { getDafeiyuStore } from '../../../lib/dafeiyu-store';

export const prerender = false;

function extractToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  const url = new URL(request.url);
  return url.searchParams.get('secret');
}

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const day = String(url.searchParams.get('day') || '').trim();
  const page = Number(url.searchParams.get('page'));

  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(page) || page < 0 || page > 9) {
    return new Response('Invalid parameters', { status: 400 });
  }

  try {
    const dataUrl = await getDafeiyuStore().getComicImage(day, page);
    if (!dataUrl) {
      return new Response('Not Found', { status: 404 });
    }

    const match = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return new Response('Corrupted image data', { status: 500 });
    }

    const mime = match[1];
    const bytes = Buffer.from(match[2], 'base64');
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (error) {
    console.error('[api/dafeiyu/comic-image GET]', error);
    return new Response('Internal Server Error', { status: 500 });
  }
};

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
    const day = String(body.day || '').trim();
    const page = Number(body.page);
    const dataUrl = String(body.dataUrl || '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      return new Response(JSON.stringify({ error: 'Invalid day format (YYYY-MM-DD)' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (!Number.isInteger(page) || page < 0 || page > 9) {
      return new Response(JSON.stringify({ error: 'Invalid page index (0-9)' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (
      !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) ||
      dataUrl.length > 900_000
    ) {
      return new Response(
        JSON.stringify({ error: 'Invalid image dataUrl or exceeds 900KB limit' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    await getDafeiyuStore().saveComicImage(day, page, dataUrl);
    const publicUrl = `/api/dafeiyu/comic-image?day=${day}&page=${page}`;

    return new Response(
      JSON.stringify({ success: true, day, page, url: publicUrl, size: dataUrl.length }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[api/dafeiyu/comic-image POST]', error);
    return new Response(JSON.stringify({ error: 'Failed to store comic image' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
