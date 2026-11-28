import fs from 'node:fs/promises';
import path from 'node:path';

export interface CommentItem {
  id: string;
  slug: string;
  parentId?: string | null;
  author: string;
  website?: string;
  avatarId: string;
  avatarUrl?: string;
  mood?: string;
  content: string;
  likes: number;
  isAdmin?: boolean;
  createdAt: number;
}

export interface CommentsStore {
  list(slug: string): Promise<CommentItem[]>;
  add(comment: CommentItem): Promise<CommentItem>;
  like(slug: string, id: string, delta?: 1 | -1): Promise<number | null>;
  remove(slug: string, id: string): Promise<boolean>;
  /** 列出尚未被管理员大肥鱼回复的冒险者留言，供 DSH 插件自动/手动回复 */
  listPendingForBot(limit?: number): Promise<CommentItem[]>;
  /** 列出全站最近留言（含楼中楼），供主人通过 QQ / DSH 插件管理博客 */
  listAllRecent(limit?: number): Promise<CommentItem[]>;
}

const LOCAL_FILE = path.join(process.cwd(), 'data', 'comments.json');

const SEED_GUESTBOOK_COMMENT: CommentItem = {
  id: 'seed-welcome-01',
  slug: 'guestbook',
  parentId: null,
  author: '大肥鱼',
  avatarId: 'dafeiyu',
  mood: 'keeper',
  content:
    '欢迎光临主人 Suxinnai 的异世界酒馆，路过的冒险者！(｡･ω･｡)ﾉ♡\n我是这里的博客管理员大肥鱼——先声明好，鲸鱼才不是鱼，也绝对不许叫我胖哦！设个喜欢的昵称和头像就能留言，说不定我从 NAS 机房吃完白米饭回来就会偷偷回复你呢~',
  likes: 6,
  isAdmin: true,
  createdAt: new Date('2026-11-26T12:00:00+08:00').getTime(),
};

function sanitizeSlugKey(slug: string): string {
  return (
    slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5/_-]/g, '')
      .slice(0, 120) || 'guestbook'
  );
}

function filterPendingInList(list: CommentItem[]): CommentItem[] {
  const repliedRootIds = new Set<string>();
  for (const item of list) {
    if (item.isAdmin && item.avatarId === 'dafeiyu' && item.parentId) {
      repliedRootIds.add(item.parentId);
    }
  }
  return list.filter(
    (item) =>
      !item.isAdmin &&
      !item.parentId &&
      !repliedRootIds.has(item.id)
  );
}

async function readLocalDb(): Promise<Record<string, CommentItem[]>> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf-8');
    return JSON.parse(raw) as Record<string, CommentItem[]>;
  } catch {
    return { guestbook: [SEED_GUESTBOOK_COMMENT] };
  }
}

async function writeLocalDb(db: Record<string, CommentItem[]>): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

const localFileStore: CommentsStore = {
  async list(slug) {
    const key = sanitizeSlugKey(slug);
    const db = await readLocalDb();
    if (!db[key] && key === 'guestbook') {
      return [SEED_GUESTBOOK_COMMENT];
    }
    return db[key] || [];
  },
  async add(comment) {
    const key = sanitizeSlugKey(comment.slug);
    const db = await readLocalDb();
    const list = db[key] || (key === 'guestbook' ? [SEED_GUESTBOOK_COMMENT] : []);
    list.unshift(comment);
    db[key] = list;
    await writeLocalDb(db);
    return comment;
  },
  async like(slug, id, delta = 1) {
    const key = sanitizeSlugKey(slug);
    const db = await readLocalDb();
    const list = db[key] || (key === 'guestbook' ? [SEED_GUESTBOOK_COMMENT] : []);
    const target = list.find((c) => c.id === id);
    if (!target) return null;
    target.likes = Math.max(0, (target.likes || 0) + (delta === -1 ? -1 : 1));
    db[key] = list;
    await writeLocalDb(db);
    return target.likes;
  },
  async remove(slug, id) {
    const key = sanitizeSlugKey(slug);
    const db = await readLocalDb();
    const list = db[key] || [];
    const next = list.filter((c) => c.id !== id && c.parentId !== id);
    if (next.length === list.length) return false;
    db[key] = next;
    await writeLocalDb(db);
    return true;
  },
  async listPendingForBot(limit = 10) {
    const db = await readLocalDb();
    const pending: CommentItem[] = [];
    for (const list of Object.values(db)) {
      pending.push(...filterPendingInList(list));
    }
    pending.sort((a, b) => a.createdAt - b.createdAt);
    return pending.slice(0, limit);
  },
  async listAllRecent(limit = 20) {
    const db = await readLocalDb();
    const all: CommentItem[] = [];
    for (const list of Object.values(db)) {
      all.push(...list);
    }
    all.sort((a, b) => b.createdAt - a.createdAt);
    return all.slice(0, limit);
  },
};

function createRestRedisCommentsStore(baseUrl: string, token: string): CommentsStore {
  const endpoint = baseUrl.replace(/\/$/, '');
  const redisKey = (slug: string) => `anime_comments:${sanitizeSlugKey(slug)}`;
  const SLUG_INDEX_KEY = 'anime_comments_slug_index';

  async function readSlugIndex(): Promise<string[]> {
    const res = await fetch(`${endpoint}/get/${encodeURIComponent(SLUG_INDEX_KEY)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return ['guestbook'];
    const json = (await res.json()) as { result?: string | string[] | null };
    if (!json.result) return ['guestbook'];
    const list =
      typeof json.result === 'string'
        ? (JSON.parse(json.result) as string[])
        : json.result;
    return Array.isArray(list) && list.length > 0 ? list : ['guestbook'];
  }

  async function recordSlug(slug: string): Promise<void> {
    const key = sanitizeSlugKey(slug);
    const existing = await readSlugIndex();
    if (existing.includes(key)) return;
    const next = [...existing, key].slice(-200);
    await fetch(`${endpoint}/set/${encodeURIComponent(SLUG_INDEX_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(next),
    });
  }

  async function readList(slug: string): Promise<CommentItem[]> {
    const res = await fetch(`${endpoint}/get/${encodeURIComponent(redisKey(slug))}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Redis GET failed: ${res.status}`);
    const json = (await res.json()) as { result?: string | CommentItem[] | null };
    if (!json.result) {
      return sanitizeSlugKey(slug) === 'guestbook' ? [SEED_GUESTBOOK_COMMENT] : [];
    }
    return typeof json.result === 'string'
      ? (JSON.parse(json.result) as CommentItem[])
      : json.result;
  }

  async function saveList(slug: string, list: CommentItem[]): Promise<void> {
    const res = await fetch(`${endpoint}/set/${encodeURIComponent(redisKey(slug))}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(list),
    });
    if (!res.ok) throw new Error(`Redis SET failed: ${res.status}`);
  }

  return {
    list: readList,
    async add(comment) {
      const list = await readList(comment.slug);
      list.unshift(comment);
      await saveList(comment.slug, list);
      await recordSlug(comment.slug);
      return comment;
    },
    async like(slug, id, delta = 1) {
      const list = await readList(slug);
      const target = list.find((c) => c.id === id);
      if (!target) return null;
      target.likes = Math.max(0, (target.likes || 0) + (delta === -1 ? -1 : 1));
      await saveList(slug, list);
      return target.likes;
    },
    async remove(slug, id) {
      const list = await readList(slug);
      const next = list.filter((c) => c.id !== id && c.parentId !== id);
      if (next.length === list.length) return false;
      await saveList(slug, next);
      return true;
    },
    async listPendingForBot(limit = 10) {
      const slugs = await readSlugIndex();
      const pending: CommentItem[] = [];
      for (const s of slugs) {
        const list = await readList(s);
        pending.push(...filterPendingInList(list));
      }
      pending.sort((a, b) => a.createdAt - b.createdAt);
      return pending.slice(0, limit);
    },
    async listAllRecent(limit = 20) {
      const slugs = await readSlugIndex();
      const all: CommentItem[] = [];
      for (const s of slugs) {
        const list = await readList(s);
        all.push(...list);
      }
      all.sort((a, b) => b.createdAt - a.createdAt);
      return all.slice(0, limit);
    },
  };
}

export function getCommentsStore(): CommentsStore {
  const restUrl =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    import.meta.env.UPSTASH_REDIS_REST_URL ||
    import.meta.env.KV_REST_API_URL;
  const restToken =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    import.meta.env.UPSTASH_REDIS_REST_TOKEN ||
    import.meta.env.KV_REST_API_TOKEN;

  if (restUrl && restToken) {
    return createRestRedisCommentsStore(restUrl, restToken);
  }
  return localFileStore;
}

export { sanitizeSlugKey, SEED_GUESTBOOK_COMMENT };
