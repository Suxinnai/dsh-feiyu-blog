import type { APIRoute } from 'astro';
import { getPostBySlug } from '../../../lib/posts';
import { getPostsStore, sanitizePostSlug } from '../../../lib/posts-store';

export const prerender = false;

function extractToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  const url = new URL(request.url);
  return url.searchParams.get('secret');
}

function isAuthorized(request: Request): boolean {
  const expected = process.env.STATUS_SECRET || import.meta.env.STATUS_SECRET;
  if (!expected) return false;
  const token = extractToken(request);
  return Boolean(token && token === expected);
}

/**
 * GET /api/posts/cover?slug=<slug>
 * 读取由大肥鱼生图工具生成并上传的文章封面图（支持 Vercel Blob 302 或 Redis/本地二进制直出）
 */
export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const rawSlug = String(url.searchParams.get('slug') || '').trim();
  const safeSlug = sanitizePostSlug(rawSlug);
  if (!safeSlug) {
    return new Response('Missing slug', { status: 400 });
  }

  try {
    const stored = await getPostsStore().getCover(safeSlug);
    if (!stored) {
      return new Response('Cover not found', { status: 404 });
    }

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
      return new Response('Corrupted cover image', { status: 500 });
    }

    const bytes = Buffer.from(match[2], 'base64');
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': match[1],
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000',
      },
    });
  } catch (error) {
    console.error('[api/posts/cover GET]', error);
    return new Response('Internal Server Error', { status: 500 });
  }
};

/**
 * POST /api/posts/cover
 * 上传由大肥鱼生图生成的文章封面图（WebP/JPEG/PNG dataUrl），并自动绑定至目标文章的 coverImage
 */
export const POST: APIRoute = async ({ request }) => {
  if (!isAuthorized(request)) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawSlug = String(body.slug || '').trim();
    const safeSlug = sanitizePostSlug(rawSlug);
    const dataUrl = String(body.dataUrl || '').trim();
    const bindPost = body.bindPost !== false;

    if (!safeSlug) {
      return new Response(JSON.stringify({ ok: false, error: '缺少文章 slug' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (
      !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) ||
      dataUrl.length > 950_000
    ) {
      return new Response(
        JSON.stringify({ ok: false, error: '无效的图片 dataUrl 或超过 950KB 上限' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const blobToken =
      process.env.BLOB_READ_WRITE_TOKEN || import.meta.env.BLOB_READ_WRITE_TOKEN;
    let storedValue = dataUrl;
    let publicUrl = `/api/posts/cover?slug=${encodeURIComponent(safeSlug)}&v=${Date.now().toString(36)}`;
    let storage: 'blob' | 'redis' = 'redis';

    if (blobToken) {
      const m = /^data:(image\/(webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (m) {
        try {
          const ext = m[2] === 'jpeg' ? 'jpg' : m[2];
          const bytes = Buffer.from(m[3], 'base64');
          const pathname = `posts/covers/${safeSlug}.${ext}`;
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
          console.warn('[api/posts/cover] Blob upload fallback to Redis:', blobErr);
        }
      }
    }

    const store = getPostsStore();
    await store.saveCover(safeSlug, storedValue);

    let boundPostId: string | null = null;
    if (bindPost) {
      const existing = await getPostBySlug(rawSlug, true);
      if (existing) {
        await store.upsert({
          id: existing.id,
          title: existing.data.title,
          description: existing.data.description,
          body: existing.body,
          pubDate: existing.data.pubDate.toISOString(),
          updatedDate: new Date().toISOString(),
          coverImage: publicUrl,
          tags: existing.data.tags,
          series: existing.data.series,
          seriesOrder: existing.data.seriesOrder,
          draft: existing.data.draft,
          author: existing.data.author || '大肥鱼',
          deleted: false,
        });
        boundPostId = existing.id;
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        slug: safeSlug,
        url: publicUrl,
        storage,
        boundPostId,
        size: dataUrl.length,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[api/posts/cover POST]', error);
    return new Response(JSON.stringify({ ok: false, error: '保存文章封面失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
