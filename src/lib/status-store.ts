import fs from 'node:fs/promises';
import path from 'node:path';
import { fetchWithTimeout, invalidateTtlCache, withTtlCache } from './ttl-cache';

export type ActivityCategory = 'coding' | 'browser' | 'chat' | 'music' | 'other' | 'offline';

export interface FeiyuEmotionDims {
  happy?: number;
  calm?: number;
  sweet?: number;
  heartache?: number;
  worry?: number;
  sad?: number;
  jealous?: number;
  angry?: number;
}

export type FeiyuScene =
  | 'private_chat'
  | 'group_chat'
  | 'travel'
  | 'selfie'
  | 'comic'
  | 'social_study'
  | 'blog_duty'
  | 'diary'
  | 'slacking';

export interface FeiyuTravelInfo {
  destination: string;
  day: number;
  plannedDays: number;
  why?: string;
  mood?: string;
}

export interface FeiyuLiveState {
  moodScore: number;
  dims: FeiyuEmotionDims;
  innerThought: string;
  activity: string;
  scene?: FeiyuScene;
  sceneDetail?: string;
  activeChat?: 'private' | 'group' | 'idle';
  travel?: FeiyuTravelInfo;
  sessionsOnline: number;
  dshHealthy: boolean;
  updatedAt: number;
}

export interface DeviceStatus {
  app: string;
  pkg?: string;
  track?: string | null;
  mood?: string;
  category: ActivityCategory;
  network: string;
  location: string;
  device: string;
  battery?: number;
  isCharging?: boolean;
  isOffline?: boolean;
  lastUpdate?: number;
  /** 标识状态来源：PC 同步 / NAS 大肥鱼 DSH / 默认兜底 */
  source?: 'pc-sync' | 'dafeiyu' | 'mock';
  /** 「大肥鱼 / DeepSeek Harness」的实时状态 */
  feiyu?: FeiyuLiveState;
}

export interface StatusStore {
  get(): Promise<DeviceStatus | null>;
  set(status: DeviceStatus, ttlSeconds?: number): Promise<void>;
}

const PC_OFFLINE_TIMEOUT_MS = 45_000;
const DAFEIU_OFFLINE_TIMEOUT_MS = 20 * 60_000; // NAS cron 每 2-5 分钟推送一次
const STATUS_KEY = 'my_device_status';
const LOCAL_STATUS_FILE = path.join(process.cwd(), 'data', 'status.json');

export const DEFAULT_OFFLINE_STATUS: DeviceStatus = {
  app: '大肥鱼摸鱼中',
  mood: '正在深海小窝边啃白米饭边打理我的异世界博客~ 绝对不许说我胖！',
  category: 'offline',
  network: 'DeepSea Net',
  location: '深海机房 · 云端小窝',
  device: 'DeepSeek Harness',
  battery: 100,
  isCharging: true,
  isOffline: true,
  source: 'mock',
};

// 本地文件 + 内存混合缓存（开发环境或未配置 Redis 时持久化）
let memoryCache: { data: DeviceStatus; expiresAt: number } | null = null;

const localStore: StatusStore = {
  async get() {
    if (memoryCache && Date.now() <= memoryCache.expiresAt) {
      return memoryCache.data;
    }
    try {
      const raw = await fs.readFile(LOCAL_STATUS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DeviceStatus;
      memoryCache = {
        data: parsed,
        expiresAt: Date.now() + 10_000,
      };
      return parsed;
    } catch {
      return memoryCache?.data ?? null;
    }
  },
  async set(status, ttlSeconds = 86_400) {
    memoryCache = {
      data: status,
      expiresAt: Date.now() + Math.min(ttlSeconds, 10) * 1000,
    };
    try {
      await fs.mkdir(path.dirname(LOCAL_STATUS_FILE), { recursive: true });
      await fs.writeFile(LOCAL_STATUS_FILE, JSON.stringify(status, null, 2), 'utf-8');
    } catch {
      // 只读文件系统（如无 Redis 的 serverless）下回退到纯内存
      memoryCache = {
        data: status,
        expiresAt: Date.now() + ttlSeconds * 1000,
      };
    }
  },
};

/**
 * Upstash / REST Redis 适配器（兼容标准 UPSTASH_REDIS_REST_URL / KV_REST_API_URL）
 */
function createRestRedisStore(baseUrl: string, token: string): StatusStore {
  const endpoint = baseUrl.replace(/\/$/, '');

  return {
    async get() {
      return withTtlCache('redis:device_status', 12_000, async () => {
        const res = await fetchWithTimeout(`${endpoint}/get/${encodeURIComponent(STATUS_KEY)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`Redis GET failed: ${res.status}`);
        const json = (await res.json()) as { result?: string | DeviceStatus | null };
        if (!json.result) return null;
        return typeof json.result === 'string'
          ? (JSON.parse(json.result) as DeviceStatus)
          : json.result;
      });
    },
    async set(status, ttlSeconds = 86_400) {
      const res = await fetchWithTimeout(
        `${endpoint}/set/${encodeURIComponent(STATUS_KEY)}?EX=${ttlSeconds}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(status),
        },
        6000
      );
      if (!res.ok) throw new Error(`Redis SET failed: ${res.status}`);
      invalidateTtlCache('redis:device_status');
    },
  };
}

export function getStatusStore(): StatusStore {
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
    return createRestRedisStore(restUrl, restToken);
  }
  return localStore;
}

export function normalizeStatus(raw: DeviceStatus | null): DeviceStatus {
  if (!raw) {
    return { ...DEFAULT_OFFLINE_STATUS };
  }

  const data: DeviceStatus = { ...raw };
  if (data.source === 'dafeiyu') {
    if (data.lastUpdate) {
      data.isOffline = Date.now() - data.lastUpdate > DAFEIU_OFFLINE_TIMEOUT_MS;
    } else {
      data.isOffline = Boolean(data.isOffline);
    }
  } else if (data.lastUpdate) {
    data.isOffline = Date.now() - data.lastUpdate > PC_OFFLINE_TIMEOUT_MS;
  } else {
    data.isOffline = Boolean(data.isOffline);
  }
  return data;
}
