import type { APIRoute } from 'astro';
import {
  getCommentsStore,
  sanitizeSlugKey,
  SEED_GUESTBOOK_COMMENT,
  type CommentItem,
} from '../../lib/comments-store';
import { checkRateLimit, detectSpamContent } from '../../lib/rate-limit';

export const prerender = false;

const ALLOWED_AVATARS = new Set([
  'starlight',
  'wing',
  'wave',
  'breeze',
  'neko',
  'crescent',
  'sakura',
  'sky',
  'star',
  'cat',
  'clover',
  'moon',
  'mascot',
  'dafeiyu',
]);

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

/** 仅允许 QQ 头像官方链接或压缩后的安全本地图片 DataURL（<= 25KB） */
function sanitizeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (/^https:\/\/q[1-4]\.qlogo\.cn\/g\?b=qq&nk=\d{5,12}&s=(40|100|140|640)$/.test(trimmed)) {
    return trimmed;
  }

  if (
    /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= 26_000
  ) {
    return trimmed;
  }

  return undefined;
}

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);

  const checkRepliesRaw = url.searchParams.get('checkReplies');
  if (checkRepliesRaw) {
    const ids = Array.from(
      new Set(
        checkRepliesRaw
          .split(',')
          .map((s) => s.trim())
          .filter((s) => /^[a-z0-9_-]{6,64}$/i.test(s))
      )
    ).slice(0, 20);
    if (ids.length === 0) {
      return new Response(JSON.stringify({ notifications: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }
    try {
      const recent = await getCommentsStore().listAllRecent(80);
      const idSet = new Set(ids);
      const notifications = recent
        .filter((c) => c.parentId && idSet.has(c.parentId) && c.isAdmin)
        .map((c) => ({
          id: c.id,
          parentId: c.parentId,
          slug: c.slug,
          author: c.author,
          avatarId: c.avatarId,
          content: c.content.slice(0, 120),
          createdAt: c.createdAt,
          url: c.slug === 'guestbook' ? `/guestbook#cmt-${c.id}` : `/${c.slug}/#cmt-${c.id}`,
        }))
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 10);
      return new Response(JSON.stringify({ notifications }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, max-age=15',
        },
      });
    } catch (error) {
      console.warn('[api/comments GET checkReplies] fallback:', error);
      return new Response(JSON.stringify({ notifications: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  if (url.searchParams.get('pending') === '1') {
    if (!isAuthorizedAdmin(request)) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    try {
      const limit = Math.max(1, Math.min(30, Number(url.searchParams.get('limit')) || 10));
      const pending = await getCommentsStore().listPendingForBot(limit);
      return new Response(JSON.stringify({ total: pending.length, pending }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      });
    } catch (error) {
      console.error('[api/comments GET pending]', error);
      return new Response(JSON.stringify({ error: '读取待回复留言失败' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  if (url.searchParams.get('all') === '1') {
    if (!isAuthorizedAdmin(request)) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    try {
      const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit')) || 20));
      const comments = await getCommentsStore().listAllRecent(limit);
      return new Response(JSON.stringify({ total: comments.length, comments }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      });
    } catch (error) {
      console.error('[api/comments GET all]', error);
      return new Response(JSON.stringify({ error: '读取全站留言失败' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  const slug = sanitizeSlugKey(url.searchParams.get('slug') || 'guestbook');

  try {
    const store = getCommentsStore();
    const comments = await store.list(slug);
    return new Response(
      JSON.stringify({ slug, total: comments.length, comments }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    console.warn('[api/comments GET] store fallback:', error);
    const fallback = slug === 'guestbook' ? [SEED_GUESTBOOK_COMMENT] : [];
    return new Response(
      JSON.stringify({ slug, total: fallback.length, comments: fallback, degraded: true }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      }
    );
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || 'create');
    const slug = sanitizeSlugKey(String(body.slug || 'guestbook'));
    const store = getCommentsStore();

    if (action === 'like' || action === 'unlike') {
      if (!isAuthorizedAdmin(request)) {
        const rl = await checkRateLimit(request, 'comment-like', 30, 300);
        if (!rl.allowed) {
          return new Response(JSON.stringify({ error: '点赞太快啦，请稍等几分钟再试~' }), {
            status: 429,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      const id = String(body.id || '').trim();
      if (!id) {
        return new Response(JSON.stringify({ error: '缺少评论 ID' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const delta: 1 | -1 = action === 'unlike' || body.delta === -1 ? -1 : 1;
      const likes = await store.like(slug, id, delta);
      if (likes === null) {
        return new Response(JSON.stringify({ error: '评论不存在' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ id, likes, liked: delta === 1 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (action === 'delete') {
      if (!isAuthorizedAdmin(request)) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const id = String(body.id || '').trim();
      const removed = await store.remove(slug, id);
      return new Response(JSON.stringify({ removed }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (action === 'bot_reply') {
      if (!isAuthorizedAdmin(request)) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const parentId = String(body.parentId || '').trim().slice(0, 64);
      const content = String(body.content || '').trim().slice(0, 600);
      const asMaster = Boolean(body.asMaster);
      const force = Boolean(body.force);
      if (!parentId || !content) {
        return new Response(
          JSON.stringify({ error: '缺少 parentId 或回复内容' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (!force && !asMaster) {
        const existing = await store.list(slug);
        const alreadyReplied = existing.some(
          (c) => c.parentId === parentId && c.isAdmin && c.avatarId === 'dafeiyu'
        );
        if (alreadyReplied) {
          return new Response(
            JSON.stringify({ skipped: true, reason: 'Already replied by dafeiyu' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
      }

      const reply: CommentItem = {
        id: `${asMaster ? 'master' : 'feiyu'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        slug,
        parentId,
        author: asMaster ? 'Suxinnai' : '大肥鱼',
        avatarId: asMaster ? 'mascot' : 'dafeiyu',
        mood: body.mood ? String(body.mood).slice(0, 20) : 'keeper',
        content,
        likes: 0,
        isAdmin: true,
        createdAt: Date.now(),
      };
      await store.add(reply);
      let parentLikes: number | null = null;
      if (body.autoLike) {
        parentLikes = await store.like(slug, parentId, 1);
      }
      return new Response(JSON.stringify({ comment: reply, parentLikes }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (action === 'admin_post') {
      if (!isAuthorizedAdmin(request)) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const content = String(body.content || '').trim().slice(0, 600);
      const asMaster = Boolean(body.asMaster);
      if (!content) {
        return new Response(JSON.stringify({ error: '动态内容不能为空' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const post: CommentItem = {
        id: `${asMaster ? 'master' : 'feiyu'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        slug,
        parentId: null,
        author: asMaster ? 'Suxinnai' : '大肥鱼',
        avatarId: asMaster ? 'mascot' : 'dafeiyu',
        mood: body.mood ? String(body.mood).slice(0, 20) : 'chat',
        content,
        likes: 0,
        isAdmin: true,
        createdAt: Date.now(),
      };
      await store.add(post);
      return new Response(JSON.stringify({ comment: post }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (body.honeypot && String(body.honeypot).trim().length > 0) {
      return new Response(JSON.stringify({ error: 'Rejected' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const rl = await checkRateLimit(request, 'comment-create', 5, 600);
    if (!rl.allowed) {
      return new Response(
        JSON.stringify({ error: '发送太频繁啦，大肥鱼忙不过来了，请稍等片刻再留言~' }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const author = String(body.author || '').trim().slice(0, 24);
    const content = String(body.content || '').trim().slice(0, 600);

    if (!author) {
      return new Response(JSON.stringify({ error: '请先填写一个冒险者昵称~' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (!content) {
      return new Response(JSON.stringify({ error: '留言内容不能为空哦~' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const spamReason = detectSpamContent(content);
    if (spamReason) {
      return new Response(JSON.stringify({ error: spamReason }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const rawAvatar = String(body.avatarId || 'starlight');
    const avatarId = ALLOWED_AVATARS.has(rawAvatar) ? rawAvatar : 'starlight';
    const avatarUrl = sanitizeAvatarUrl(body.avatarUrl);
    const mood = body.mood ? String(body.mood).trim().slice(0, 20) : undefined;
    const parentId = body.parentId ? String(body.parentId).trim().slice(0, 64) : null;

    const comment: CommentItem = {
      id: `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      slug,
      parentId,
      author,
      avatarId,
      ...(avatarUrl ? { avatarUrl } : {}),
      mood,
      content,
      likes: 0,
      createdAt: Date.now(),
    };

    await store.add(comment);

    return new Response(JSON.stringify({ comment }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[api/comments POST]', error);
    return new Response(
      JSON.stringify({ error: '提交失败，请稍后重试' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
