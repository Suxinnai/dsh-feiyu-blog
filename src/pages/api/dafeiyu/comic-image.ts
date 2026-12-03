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
    const stored = await getDafeiyuStore().getComicImage(day, page);
    if (!stored) {
      return new Response('Not Found', { status: 404 });
    }

    // If stored as an external Vercel Blob / R2 HTTPS URL, redirect cleanly with long CDN cache
    if (/^https?:\/\//i.test(stored)) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: stored,
          'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000',
        },
      });
    }

    const match = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(stored);
    if (!match) {
      return new Response('Corrupted image data', { status: 500 });
    }

    const mime = match[1];
    const bytes = Buffer.from(match[2], 'base64');
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000',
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

    // Optional Vercel Blob offload: when BLOB_READ_WRITE_TOKEN is configured in Vercel,
    // upload image bytes directly to Vercel Blob and store only the lightweight URL in Redis!
    const blobToken =
      process.env.BLOB_READ_WRITE_TOKEN || import.meta.env.BLOB_READ_WRITE_TOKEN;
    let storedValue = dataUrl;
    let publicUrl = `/api/dafeiyu/comic-image?day=${day}&page=${page}`;
    let storage: 'blob' | 'redis' = 'redis';

    if (blobToken) {
      const m = /^data:(image\/(webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (m) {
        try {
          const ext = m[2] === 'jpeg' ? 'jpg' : m[2];
          const bytes = Buffer.from(m[3], 'base64');
          const pathname = `dafeiyu/comics/${day}-p${page}.${ext}`;
          const blobRes = await fetch(
            `https://blob.vercel-storage.com/${encodeURIComponent(pathname)}`,
            {
              method: 'PUT',
              headers: {
                Authorization: `Bearer ${blobToken}`,
                'x-content-type': m[1],
                'x-add-random-suffix': '0',
                'x-api-version': '7',
              },
              body: bytes,
            }
          );
          if (blobRes.ok) {
            const blobJson = (await blobRes.json()) as { url?: string };
            if (blobJson.url) {
              storedValue = blobJson.url;
              publicUrl = blobJson.url;
              storage = 'blob';
            }
          }
        } catch (blobErr) {
          console.warn('[api/dafeiyu/comic-image] Vercel Blob upload failed, falling back to Redis:', blobErr);
        }
      }
    }

    await getDafeiyuStore().saveComicImage(day, page, storedValue);

    return new Response(
      JSON.stringify({
        success: true,
        day,
        page,
        url: publicUrl,
        storage,
        size: dataUrl.length,
      }),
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
