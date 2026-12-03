import type { APIRoute } from 'astro';
import { getAllPosts, getPostBySlug, getReadingStats } from '../../lib/posts';
import {
  getPostsStore,
  sanitizePostSlug,
  type DynamicPostRecord,
} from '../../lib/posts-store';

export const prerender = false;

const COVER_POOL = [
  '/images/cover-1.jpg',
  '/images/cover-2.jpg',
  '/images/cover-3.jpg',
  '/images/cover-4.jpg',
  '/images/cover-5.jpg',
];

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  const url = new URL(request.url);
  return url.searchParams.get('secret');
}

function isAuthorizedAdmin(request: Request): boolean {
  const expected = process.env.STATUS_SECRET || import.meta.env.STATUS_SECRET;
  if (!expected) return false;
  const token = extractBearerToken(request);
  return Boolean(token && token === expected);
}

function sanitizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((t) => String(t || '').trim().replace(/^#+/, '').slice(0, 24))
        .filter(Boolean)
    )
  ).slice(0, 8);
}

function sanitizeCover(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') || /^https?:\/\//.test(trimmed)) {
    return trimmed.slice(0, 300);
  }
  return undefined;
}

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const authed = isAuthorizedAdmin(request);
  const slugParam = url.searchParams.get('slug');
  const randomMode = url.searchParams.get('random') === '1';
  const includeDrafts = authed && url.searchParams.get('includeDrafts') === '1';

  try {
    if (randomMode) {
      const posts = await getAllPosts({ includeDrafts: false });
      const ids = posts.map((p) => p.id);
      const exclude = url.searchParams.get('exclude') || '';
      const pool = ids.filter((id) => id !== exclude);
      const pick =
        pool.length > 0
          ? pool[Math.floor(Math.random() * pool.length)]
          : ids[0] || '';
      return new Response(JSON.stringify({ ids, random: pick }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      });
    }

    if (slugParam) {
      const post = await getPostBySlug(slugParam, includeDrafts || authed);
      if (!post) {
        return new Response(JSON.stringify({ error: '文章不存在' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const { totalWords, minutes } = getReadingStats(post.body);
      return new Response(
        JSON.stringify({
          post: {
            id: post.id,
            title: post.data.title,
            description: post.data.description,
            body: post.body,
            pubDate: post.data.pubDate.toISOString(),
            updatedDate: post.data.updatedDate?.toISOString(),
            coverImage: post.data.coverImage,
            tags: post.data.tags,
            series: post.data.series,
            seriesOrder: post.data.seriesOrder,
            draft: post.data.draft,
            author: post.data.author,
            source: post.source,
            totalWords,
            minutes,
          },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        }
      );
    }

    const posts = await getAllPosts({ includeDrafts });
    return new Response(
      JSON.stringify({
        total: posts.length,
        posts: posts.map((p) => {
          const { totalWords, minutes } = getReadingStats(p.body);
          return {
            id: p.id,
            title: p.data.title,
            description: p.data.description,
            pubDate: p.data.pubDate.toISOString(),
            updatedDate: p.data.updatedDate?.toISOString(),
            coverImage: p.data.coverImage,
            tags: p.data.tags,
            series: p.data.series,
            seriesOrder: p.data.seriesOrder,
            draft: p.data.draft,
            author: p.data.author,
            source: p.source,
            totalWords,
            minutes,
            url: `/blog/${encodeURIComponent(p.id)}/`,
          };
        }),
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  } catch (error) {
    console.error('[api/posts GET]', error);
    return new Response(JSON.stringify({ error: '读取文章列表失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

export const POST: APIRoute = async ({ request }) => {
  if (!isAuthorizedAdmin(request)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || 'publish');
    const store = getPostsStore();

    if (action === 'delete') {
      const rawSlug = String(body.slug || body.id || '').trim();
      const existing = rawSlug ? await getPostBySlug(rawSlug, true) : null;
      if (!existing) {
        return new Response(JSON.stringify({ error: '未找到要删除的文章' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (existing.source === 'dynamic') {
        const removed = await store.remove(existing.id);
        return new Response(JSON.stringify({ ok: true, removed, id: existing.id }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      // 静态文章使用 deleted 软隐藏标记
      await store.upsert({
        id: existing.id,
        title: existing.data.title,
        description: existing.data.description,
        body: existing.body,
        pubDate: existing.data.pubDate.toISOString(),
        updatedDate: new Date().toISOString(),
        coverImage: existing.data.coverImage,
        tags: existing.data.tags,
        series: existing.data.series,
        seriesOrder: existing.data.seriesOrder,
        draft: true,
        deleted: true,
      });
      return new Response(JSON.stringify({ ok: true, removed: true, id: existing.id }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (action === 'edit') {
      const rawSlug = String(body.slug || body.id || '').trim();
      if (!rawSlug) {
        return new Response(JSON.stringify({ error: '编辑文章需要提供 slug' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const existing = await getPostBySlug(rawSlug, true);
      if (!existing) {
        return new Response(JSON.stringify({ error: `未找到文章：${rawSlug}` }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const nextTitle =
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 120)
          : existing.data.title;
      const nextDesc =
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim().slice(0, 320)
          : existing.data.description;
      const nextBody =
        typeof body.content === 'string' && body.content.trim()
          ? body.content.trim().slice(0, 60_000)
          : typeof body.body === 'string' && body.body.trim()
          ? body.body.trim().slice(0, 60_000)
          : existing.body;
      const nextTags = body.tags !== undefined ? sanitizeTags(body.tags) : existing.data.tags;
      const nextCover = sanitizeCover(body.coverImage) || existing.data.coverImage;
      const nextSeries =
        body.series !== undefined
          ? String(body.series || '').trim().slice(0, 60) || undefined
          : existing.data.series;
      const nextOrder =
        body.seriesOrder !== undefined && Number.isFinite(Number(body.seriesOrder))
          ? Number(body.seriesOrder)
          : existing.data.seriesOrder;
      const nextDraft =
        typeof body.draft === 'boolean' ? body.draft : existing.data.draft;

      const updated: DynamicPostRecord = {
        id: existing.id,
        title: nextTitle,
        description: nextDesc,
        body: nextBody,
        pubDate: existing.data.pubDate.toISOString(),
        updatedDate: new Date().toISOString(),
        coverImage: nextCover,
        tags: nextTags.length > 0 ? nextTags : ['日常'],
        series: nextSeries,
        seriesOrder: nextOrder,
        draft: nextDraft,
        author: body.asMaster === false ? '大肥鱼' : existing.data.author || 'Suxinnai',
        deleted: false,
      };

      await store.upsert(updated);
      return new Response(
        JSON.stringify({
          ok: true,
          action: 'edit',
          post: { ...updated, url: `/blog/${encodeURIComponent(updated.id)}/` },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Default: publish new article
    const title = String(body.title || '').trim().slice(0, 120);
    const content = String(body.content || body.body || '').trim().slice(0, 60_000);
    if (!title || !content) {
      return new Response(JSON.stringify({ error: '发布文章需要提供 title 和 content' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const slugCandidate = sanitizePostSlug(String(body.slug || title));
    const id = slugCandidate || `post-${Date.now().toString(36)}`;
    const plainDesc = content
      .replace(/```[\s\S]*?```/g, '')
      .replace(/[#>*`_\-\[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);
    const description = String(body.description || plainDesc || title).trim().slice(0, 320);
    const tags = sanitizeTags(body.tags);
    const coverImage =
      sanitizeCover(body.coverImage) ||
      COVER_POOL[Math.floor(Math.random() * COVER_POOL.length)];
    const series =
      typeof body.series === 'string' && body.series.trim()
        ? body.series.trim().slice(0, 60)
        : undefined;
    const seriesOrder =
      body.seriesOrder !== undefined && Number.isFinite(Number(body.seriesOrder))
        ? Number(body.seriesOrder)
        : undefined;

    const record: DynamicPostRecord = {
      id,
      title,
      description,
      body: content,
      pubDate: new Date().toISOString(),
      coverImage,
      tags: tags.length > 0 ? tags : ['随笔'],
      series,
      seriesOrder,
      draft: Boolean(body.draft),
      author: body.asMaster === false ? '大肥鱼' : 'Suxinnai',
      deleted: false,
    };

    await store.upsert(record);
    return new Response(
      JSON.stringify({
        ok: true,
        action: 'publish',
        post: { ...record, url: `/blog/${encodeURIComponent(record.id)}/` },
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[api/posts POST]', error);
    return new Response(JSON.stringify({ error: '操作文章失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
