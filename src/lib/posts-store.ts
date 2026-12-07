import fs from 'node:fs/promises';
import path from 'node:path';
import { fetchWithTimeout, invalidateTtlCache, withTtlCache } from './ttl-cache';

export interface DynamicPostRecord {
  id: string;
  title: string;
  description: string;
  body: string;
  pubDate: string; // ISO string
  updatedDate?: string;
  coverImage: string;
  tags: string[];
  series?: string;
  seriesOrder?: number;
  draft?: boolean;
  author?: 'Suxinnai' | '大肥鱼';
  deleted?: boolean;
}

export interface PostsStore {
  list(): Promise<DynamicPostRecord[]>;
  get(id: string): Promise<DynamicPostRecord | null>;
  upsert(record: DynamicPostRecord): Promise<DynamicPostRecord>;
  remove(id: string): Promise<boolean>;
  getCover(slug: string): Promise<string | null>;
  saveCover(slug: string, value: string): Promise<void>;
}

const POSTS_KEY = 'blog_dynamic_posts_v1';
const COVER_KEY_PREFIX = 'blog_post_cover_v1:';
const LOCAL_POSTS_FILE = path.join(process.cwd(), 'data', 'posts.json');
const LOCAL_COVERS_DIR = path.join(process.cwd(), 'data', 'post-covers');

export function sanitizePostSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/^blog\//, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

async function readLocalPosts(): Promise<DynamicPostRecord[]> {
  try {
    const raw = await fs.readFile(LOCAL_POSTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as DynamicPostRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalPosts(posts: DynamicPostRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_POSTS_FILE), { recursive: true });
  await fs.writeFile(LOCAL_POSTS_FILE, JSON.stringify(posts, null, 2), 'utf-8');
}

const localPostsStore: PostsStore = {
  async list() {
    return readLocalPosts();
  },
  async get(id) {
    const slug = sanitizePostSlug(id);
    const list = await readLocalPosts();
    return list.find((p) => p.id === slug) || null;
  },
  async upsert(record) {
    const list = await readLocalPosts();
    const idx = list.findIndex((p) => p.id === record.id);
    if (idx >= 0) {
      list[idx] = record;
    } else {
      list.unshift(record);
    }
    await writeLocalPosts(list);
    return record;
  },
  async remove(id) {
    const slug = sanitizePostSlug(id);
    const list = await readLocalPosts();
    const next = list.filter((p) => p.id !== slug);
    if (next.length === list.length) return false;
    await writeLocalPosts(next);
    return true;
  },
  async getCover(slug) {
    const safe = sanitizePostSlug(slug);
    if (!safe) return null;
    try {
      const raw = await fs.readFile(path.join(LOCAL_COVERS_DIR, `${safe}.txt`), 'utf-8');
      return raw.trim() || null;
    } catch {
      return null;
    }
  },
  async saveCover(slug, value) {
    const safe = sanitizePostSlug(slug);
    if (!safe) return;
    await fs.mkdir(LOCAL_COVERS_DIR, { recursive: true });
    await fs.writeFile(path.join(LOCAL_COVERS_DIR, `${safe}.txt`), value, 'utf-8');
  },
};

function createRestRedisPostsStore(baseUrl: string, token: string): PostsStore {
  const endpoint = baseUrl.replace(/\/$/, '');

  async function fetchFresh(): Promise<DynamicPostRecord[]> {
    const res = await fetchWithTimeout(`${endpoint}/get/${encodeURIComponent(POSTS_KEY)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Redis GET posts failed: ${res.status}`);
    const json = (await res.json()) as { result?: string | DynamicPostRecord[] | null };
    if (!json.result) return [];
    const parsed =
      typeof json.result === 'string'
        ? (JSON.parse(json.result) as DynamicPostRecord[])
        : json.result;
    return Array.isArray(parsed) ? parsed : [];
  }

  async function readAll(): Promise<DynamicPostRecord[]> {
    return withTtlCache('redis:dynamic_posts', 20_000, fetchFresh);
  }

  async function writeAll(posts: DynamicPostRecord[]): Promise<void> {
    const res = await fetchWithTimeout(`${endpoint}/set/${encodeURIComponent(POSTS_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(posts),
    }, 6000);
    if (!res.ok) throw new Error(`Redis SET posts failed: ${res.status}`);
    invalidateTtlCache('redis:dynamic_posts');
  }

  return {
    list: readAll,
    async get(id) {
      const slug = sanitizePostSlug(id);
      const list = await readAll();
      return list.find((p) => p.id === slug) || null;
    },
    async upsert(record) {
      const list = await readAll();
      const idx = list.findIndex((p) => p.id === record.id);
      if (idx >= 0) {
        list[idx] = record;
      } else {
        list.unshift(record);
      }
      await writeAll(list);
      return record;
    },
    async remove(id) {
      const slug = sanitizePostSlug(id);
      const list = await readAll();
      const next = list.filter((p) => p.id !== slug);
      if (next.length === list.length) return false;
      await writeAll(next);
      return true;
    },
    async getCover(slug) {
      const safe = sanitizePostSlug(slug);
      if (!safe) return null;
      const key = `${COVER_KEY_PREFIX}${safe}`;
      return withTtlCache(`redis:post_cover:${safe}`, 60_000, async () => {
        const res = await fetchWithTimeout(`${endpoint}/get/${encodeURIComponent(key)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return null;
        const json = (await res.json()) as { result?: string | null };
        return typeof json.result === 'string' && json.result.trim() ? json.result.trim() : null;
      });
    },
    async saveCover(slug, value) {
      const safe = sanitizePostSlug(slug);
      if (!safe) return;
      const key = `${COVER_KEY_PREFIX}${safe}`;
      const res = await fetchWithTimeout(
        `${endpoint}/set/${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'text/plain; charset=utf-8',
          },
          body: value,
        },
        8000
      );
      if (!res.ok) throw new Error(`Redis SET post cover failed: ${res.status}`);
      invalidateTtlCache(`redis:post_cover:${safe}`);
    },
  };
}

export function getPostsStore(): PostsStore {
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
    return createRestRedisPostsStore(restUrl, restToken);
  }
  return localPostsStore;
}
