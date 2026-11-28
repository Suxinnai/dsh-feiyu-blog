import fs from 'node:fs/promises';
import path from 'node:path';
import seedData from '../data/dafeiyu-seed.json';

export interface FeiyuDiaryEntry {
  day: string; // YYYY-MM-DD
  title: string;
  excerpt: string;
  content: string;
  highlights?: string[];
}

export interface FeiyuComicEntry {
  day: string; // YYYY-MM-DD
  title: string;
  summary: string;
  cast: string[];
  pages: string[]; // URLs or data URIs (/dafeiyu/comics/...)
  updatedAt?: string;
}

export interface FeiyuFeedData {
  updatedAt: number;
  diaries: FeiyuDiaryEntry[];
  comics: FeiyuComicEntry[];
}

export interface DafeiyuStore {
  get(): Promise<FeiyuFeedData>;
  merge(patch: Partial<FeiyuFeedData>): Promise<FeiyuFeedData>;
}

const FEED_KEY = 'dafeiyu_feed_v1';
const LOCAL_FEED_FILE = path.join(process.cwd(), 'data', 'dafeiyu-feed.json');

const SEED_FEED: FeiyuFeedData = {
  updatedAt: Number((seedData as FeiyuFeedData).updatedAt) || Date.now(),
  diaries: Array.isArray((seedData as FeiyuFeedData).diaries)
    ? (seedData as FeiyuFeedData).diaries
    : [],
  comics: Array.isArray((seedData as FeiyuFeedData).comics)
    ? (seedData as FeiyuFeedData).comics
    : [],
};

function mergeByDay<T extends { day: string }>(
  existing: T[],
  incoming: T[] | undefined,
  maxItems: number
): T[] {
  if (!incoming || incoming.length === 0) return existing;
  const map = new Map<string, T>();
  for (const item of existing) {
    if (item?.day) map.set(item.day, item);
  }
  for (const item of incoming) {
    if (item?.day) map.set(item.day, item);
  }
  return Array.from(map.values())
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, maxItems);
}

const localFeedStore: DafeiyuStore = {
  async get() {
    try {
      const raw = await fs.readFile(LOCAL_FEED_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as FeiyuFeedData;
      return {
        updatedAt: parsed.updatedAt || SEED_FEED.updatedAt,
        diaries: parsed.diaries?.length ? parsed.diaries : SEED_FEED.diaries,
        comics: parsed.comics?.length ? parsed.comics : SEED_FEED.comics,
      };
    } catch {
      return SEED_FEED;
    }
  },
  async merge(patch) {
    const current = await this.get();
    const next: FeiyuFeedData = {
      updatedAt: Date.now(),
      diaries: mergeByDay(current.diaries, patch.diaries, 30),
      comics: mergeByDay(current.comics, patch.comics, 20),
    };
    try {
      await fs.mkdir(path.dirname(LOCAL_FEED_FILE), { recursive: true });
      await fs.writeFile(LOCAL_FEED_FILE, JSON.stringify(next, null, 2), 'utf-8');
    } catch {
      // ignore on read-only fs
    }
    return next;
  },
};

function createRestRedisFeedStore(baseUrl: string, token: string): DafeiyuStore {
  const endpoint = baseUrl.replace(/\/$/, '');

  return {
    async get() {
      const res = await fetch(`${endpoint}/get/${encodeURIComponent(FEED_KEY)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Redis GET failed: ${res.status}`);
      const json = (await res.json()) as { result?: string | FeiyuFeedData | null };
      if (!json.result) return SEED_FEED;
      const parsed =
        typeof json.result === 'string'
          ? (JSON.parse(json.result) as FeiyuFeedData)
          : json.result;
      return {
        updatedAt: parsed.updatedAt || SEED_FEED.updatedAt,
        diaries: parsed.diaries?.length ? parsed.diaries : SEED_FEED.diaries,
        comics: parsed.comics?.length ? parsed.comics : SEED_FEED.comics,
      };
    },
    async merge(patch) {
      const current = await this.get();
      const next: FeiyuFeedData = {
        updatedAt: Date.now(),
        diaries: mergeByDay(current.diaries, patch.diaries, 30),
        comics: mergeByDay(current.comics, patch.comics, 20),
      };
      const res = await fetch(`${endpoint}/set/${encodeURIComponent(FEED_KEY)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error(`Redis SET failed: ${res.status}`);
      return next;
    },
  };
}

export function getDafeiyuStore(): DafeiyuStore {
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
    return createRestRedisFeedStore(restUrl, restToken);
  }
  return localFeedStore;
}

export { SEED_FEED };
