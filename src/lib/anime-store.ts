import fs from 'node:fs/promises';
import path from 'node:path';
import { animeList as staticAnimeList, type AnimeEntry, type AnimeStatus } from '../data/anime';
import { fetchWithTimeout, invalidateTtlCache, withTtlCache } from './ttl-cache';

export interface DynamicAnimeOverride extends Partial<AnimeEntry> {
  id: string;
  deleted?: boolean;
  updatedAt?: number;
}

export interface AnimeStore {
  listOverrides(): Promise<DynamicAnimeOverride[]>;
  upsert(entry: DynamicAnimeOverride): Promise<DynamicAnimeOverride>;
  remove(id: string): Promise<boolean>;
}

const ANIME_KEY = 'blog_dynamic_anime_v1';
const LOCAL_FILE = path.join(process.cwd(), 'data', 'anime.json');

export function sanitizeAnimeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

export function normalizeAnimeStatus(raw: unknown): AnimeStatus {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'watching' || s === '在看') return 'watching';
  if (s === 'completed' || s === '已看' || s === '完结') return 'completed';
  if (s === 'planned' || s === '想看' || s === '计划') return 'planned';
  return 'watching';
}

async function readLocal(): Promise<DynamicAnimeOverride[]> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as DynamicAnimeOverride[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocal(list: DynamicAnimeOverride[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

const localStore: AnimeStore = {
  async listOverrides() {
    return readLocal();
  },
  async upsert(entry) {
    const list = await readLocal();
    const idx = list.findIndex((a) => a.id === entry.id);
    const nextEntry = { ...entry, updatedAt: Date.now() };
    if (idx >= 0) list[idx] = { ...list[idx], ...nextEntry };
    else list.unshift(nextEntry);
    await writeLocal(list);
    return nextEntry;
  },
  async remove(id) {
    const clean = sanitizeAnimeId(id);
    const list = await readLocal();
    const isStatic = staticAnimeList.some((a) => a.id === clean);
    if (isStatic) {
      const idx = list.findIndex((a) => a.id === clean);
      const marker: DynamicAnimeOverride = { id: clean, deleted: true, updatedAt: Date.now() };
      if (idx >= 0) list[idx] = marker;
      else list.unshift(marker);
      await writeLocal(list);
      return true;
    }
    const next = list.filter((a) => a.id !== clean);
    if (next.length === list.length) return false;
    await writeLocal(next);
    return true;
  },
};

function createRedisAnimeStore(baseUrl: string, token: string): AnimeStore {
  const endpoint = baseUrl.replace(/\/$/, '');

  async function fetchFresh(): Promise<DynamicAnimeOverride[]> {
    const res = await fetchWithTimeout(`${endpoint}/get/${encodeURIComponent(ANIME_KEY)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Redis GET anime failed: ${res.status}`);
    const json = (await res.json()) as { result?: string | DynamicAnimeOverride[] | null };
    if (!json.result) return [];
    const parsed =
      typeof json.result === 'string'
        ? (JSON.parse(json.result) as DynamicAnimeOverride[])
        : json.result;
    return Array.isArray(parsed) ? parsed : [];
  }

  async function readAll(): Promise<DynamicAnimeOverride[]> {
    return withTtlCache('redis:dynamic_anime', 30_000, fetchFresh);
  }

  async function writeAll(list: DynamicAnimeOverride[]): Promise<void> {
    const res = await fetchWithTimeout(`${endpoint}/set/${encodeURIComponent(ANIME_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify(list),
    }, 6000);
    if (!res.ok) throw new Error(`Redis SET anime failed: ${res.status}`);
    invalidateTtlCache('redis:dynamic_anime');
  }

  return {
    listOverrides: readAll,
    async upsert(entry) {
      const list = await readAll();
      const idx = list.findIndex((a) => a.id === entry.id);
      const nextEntry = { ...entry, updatedAt: Date.now() };
      if (idx >= 0) list[idx] = { ...list[idx], ...nextEntry };
      else list.unshift(nextEntry);
      await writeAll(list);
      return nextEntry;
    },
    async remove(id) {
      const clean = sanitizeAnimeId(id);
      const list = await readAll();
      const isStatic = staticAnimeList.some((a) => a.id === clean);
      if (isStatic) {
        const idx = list.findIndex((a) => a.id === clean);
        const marker: DynamicAnimeOverride = { id: clean, deleted: true, updatedAt: Date.now() };
        if (idx >= 0) list[idx] = marker;
        else list.unshift(marker);
        await writeAll(list);
        return true;
      }
      const next = list.filter((a) => a.id !== clean);
      if (next.length === list.length) return false;
      await writeAll(next);
      return true;
    },
  };
}

let cached: AnimeStore | null = null;

export function getAnimeStore(): AnimeStore {
  if (cached) return cached;
  const restUrl =
    process.env.UPSTASH_REDIS_REST_URL ||
    import.meta.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    import.meta.env.KV_REST_API_URL;
  const restToken =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    import.meta.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    import.meta.env.KV_REST_API_TOKEN;
  if (restUrl && restToken) {
    cached = createRedisAnimeStore(restUrl, restToken);
    return cached;
  }
  cached = localStore;
  return cached;
}

export async function getMergedAnimeList(): Promise<AnimeEntry[]> {
  let overrides: DynamicAnimeOverride[] = [];
  try {
    overrides = await getAnimeStore().listOverrides();
  } catch (err) {
    console.warn('[anime-store] fallback to static anime list:', err);
  }

  const overrideMap = new Map<string, DynamicAnimeOverride>();
  for (const ov of overrides) {
    if (ov?.id) overrideMap.set(ov.id, ov);
  }

  const merged: AnimeEntry[] = [];
  const seen = new Set<string>();

  // Brand-new dynamic anime added via QQ / Admin first
  for (const ov of overrides) {
    if (!ov?.id || ov.deleted) continue;
    if (staticAnimeList.some((s) => s.id === ov.id)) continue;
    if (!ov.title) continue;
    seen.add(ov.id);
    const total = Math.max(1, Number(ov.totalEpisodes) || 12);
    const progress = Math.max(0, Math.min(total, Number(ov.progress) || 0));
    merged.push({
      id: ov.id,
      title: String(ov.title).slice(0, 80),
      status: normalizeAnimeStatus(ov.status),
      rating: Math.max(0, Math.min(10, Number(ov.rating) || 8.5)),
      cover: String(ov.cover || '/images/cover-2.jpg'),
      description: String(ov.description || '大肥鱼的追番画册记录~').slice(0, 300),
      year: Number(ov.year) || new Date().getFullYear(),
      genre: Array.isArray(ov.genre) && ov.genre.length > 0 ? ov.genre.slice(0, 4) : ['日常'],
      studio: String(ov.studio || 'Anime Studio').slice(0, 40),
      link: String(ov.link || 'https://www.bilibili.com/anime/'),
      progress,
      totalEpisodes: total,
    });
  }

  // Static anime with any dynamic overrides merged
  for (const base of staticAnimeList) {
    const ov = overrideMap.get(base.id);
    if (ov?.deleted) continue;
    seen.add(base.id);
    if (!ov) {
      merged.push(base);
      continue;
    }
    const total = Math.max(1, Number(ov.totalEpisodes ?? base.totalEpisodes));
    const progress = Math.max(0, Math.min(total, Number(ov.progress ?? base.progress)));
    merged.push({
      ...base,
      ...(ov.title ? { title: String(ov.title).slice(0, 80) } : {}),
      ...(ov.status ? { status: normalizeAnimeStatus(ov.status) } : {}),
      ...(ov.rating !== undefined ? { rating: Math.max(0, Math.min(10, Number(ov.rating))) } : {}),
      ...(ov.cover ? { cover: String(ov.cover) } : {}),
      ...(ov.description ? { description: String(ov.description).slice(0, 300) } : {}),
      ...(ov.year ? { year: Number(ov.year) } : {}),
      ...(Array.isArray(ov.genre) && ov.genre.length > 0 ? { genre: ov.genre.slice(0, 4) } : {}),
      ...(ov.studio ? { studio: String(ov.studio).slice(0, 40) } : {}),
      ...(ov.link ? { link: String(ov.link) } : {}),
      progress,
      totalEpisodes: total,
    });
  }

  return merged;
}
