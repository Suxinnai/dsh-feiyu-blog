import fs from 'node:fs/promises';
import path from 'node:path';

export interface EngageData {
  globalRice: number;
  riceBySlug: Record<string, number>;
  viewsBySlug: Record<string, number>;
}

export interface EngageStore {
  get(slug?: string): Promise<{ slug: string; views: number; rice: number; globalRice: number }>;
  getAll(): Promise<EngageData>;
  addView(slug: string): Promise<number>;
  feedRice(slug: string, amount?: number): Promise<{ rice: number; globalRice: number }>;
}

const ENGAGE_KEY = 'blog_engage_stats_v1';
const LOCAL_FILE = path.join(process.cwd(), 'data', 'engage.json');

const DEFAULT_DATA: EngageData = {
  globalRice: 18,
  riceBySlug: { dafeiyu: 18 },
  viewsBySlug: {},
};

export function sanitizeEngageSlug(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5/_-]/g, '')
      .slice(0, 100) || 'dafeiyu'
  );
}

async function readLocal(): Promise<EngageData> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<EngageData>;
    return {
      globalRice: Number(parsed.globalRice ?? DEFAULT_DATA.globalRice),
      riceBySlug: parsed.riceBySlug && typeof parsed.riceBySlug === 'object' ? parsed.riceBySlug : { ...DEFAULT_DATA.riceBySlug },
      viewsBySlug: parsed.viewsBySlug && typeof parsed.viewsBySlug === 'object' ? parsed.viewsBySlug : {},
    };
  } catch {
    return {
      globalRice: DEFAULT_DATA.globalRice,
      riceBySlug: { ...DEFAULT_DATA.riceBySlug },
      viewsBySlug: {},
    };
  }
}

async function writeLocal(data: EngageData): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

const localEngageStore: EngageStore = {
  async getAll() {
    return readLocal();
  },
  async get(slug = 'dafeiyu') {
    const key = sanitizeEngageSlug(slug);
    const data = await readLocal();
    return {
      slug: key,
      views: data.viewsBySlug[key] || 0,
      rice: data.riceBySlug[key] || 0,
      globalRice: data.globalRice || 0,
    };
  },
  async addView(slug) {
    const key = sanitizeEngageSlug(slug);
    const data = await readLocal();
    data.viewsBySlug[key] = (data.viewsBySlug[key] || 0) + 1;
    await writeLocal(data);
    return data.viewsBySlug[key];
  },
  async feedRice(slug, amount = 1) {
    const key = sanitizeEngageSlug(slug);
    const inc = Math.max(1, Math.min(5, Math.floor(amount)));
    const data = await readLocal();
    data.riceBySlug[key] = (data.riceBySlug[key] || 0) + inc;
    data.globalRice = (data.globalRice || 0) + inc;
    await writeLocal(data);
    return { rice: data.riceBySlug[key], globalRice: data.globalRice };
  },
};

function createRedisEngageStore(baseUrl: string, token: string): EngageStore {
  const endpoint = baseUrl.replace(/\/$/, '');

  async function readAll(): Promise<EngageData> {
    const res = await fetch(`${endpoint}/get/${encodeURIComponent(ENGAGE_KEY)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Redis GET engage failed: ${res.status}`);
    const json = (await res.json()) as { result?: string | EngageData | null };
    if (!json.result) {
      return {
        globalRice: DEFAULT_DATA.globalRice,
        riceBySlug: { ...DEFAULT_DATA.riceBySlug },
        viewsBySlug: {},
      };
    }
    const parsed =
      typeof json.result === 'string'
        ? (JSON.parse(json.result) as Partial<EngageData>)
        : json.result;
    return {
      globalRice: Number(parsed.globalRice ?? DEFAULT_DATA.globalRice),
      riceBySlug: parsed.riceBySlug && typeof parsed.riceBySlug === 'object' ? parsed.riceBySlug : { ...DEFAULT_DATA.riceBySlug },
      viewsBySlug: parsed.viewsBySlug && typeof parsed.viewsBySlug === 'object' ? parsed.viewsBySlug : {},
    };
  }

  async function writeAll(data: EngageData): Promise<void> {
    const res = await fetch(`${endpoint}/set/${encodeURIComponent(ENGAGE_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`Redis SET engage failed: ${res.status}`);
  }

  return {
    getAll: readAll,
    async get(slug = 'dafeiyu') {
      const key = sanitizeEngageSlug(slug);
      const data = await readAll();
      return {
        slug: key,
        views: data.viewsBySlug[key] || 0,
        rice: data.riceBySlug[key] || 0,
        globalRice: data.globalRice || 0,
      };
    },
    async addView(slug) {
      const key = sanitizeEngageSlug(slug);
      const data = await readAll();
      data.viewsBySlug[key] = (data.viewsBySlug[key] || 0) + 1;
      await writeAll(data);
      return data.viewsBySlug[key];
    },
    async feedRice(slug, amount = 1) {
      const key = sanitizeEngageSlug(slug);
      const inc = Math.max(1, Math.min(5, Math.floor(amount)));
      const data = await readAll();
      data.riceBySlug[key] = (data.riceBySlug[key] || 0) + inc;
      data.globalRice = (data.globalRice || 0) + inc;
      await writeAll(data);
      return { rice: data.riceBySlug[key], globalRice: data.globalRice };
    },
  };
}

let cached: EngageStore | null = null;

export function getEngageStore(): EngageStore {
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
    cached = createRedisEngageStore(restUrl, restToken);
    return cached;
  }
  cached = localEngageStore;
  return cached;
}
