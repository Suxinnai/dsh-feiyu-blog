import fs from 'node:fs/promises';
import path from 'node:path';
import { roadmaps as staticRoadmaps, type Roadmap, type RoadmapItem } from '../data/roadmaps/index';
import { fetchWithTimeout, invalidateTtlCache, withTtlCache } from './ttl-cache';

export interface RoadmapOverrideState {
  activeId?: string;
  items: Record<string, Record<string, boolean>>; // roadmapId -> { itemId: completed }
  updatedAt?: number;
}

export interface RoadmapStore {
  getState(): Promise<RoadmapOverrideState>;
  toggleItem(roadmapId: string, itemId: string, completed?: boolean): Promise<{ roadmapId: string; itemId: string; completed: boolean } | null>;
  setActive(roadmapId: string): Promise<boolean>;
}

const ROADMAP_KEY = 'blog_dynamic_roadmaps_v1';
const LOCAL_FILE = path.join(process.cwd(), 'data', 'roadmaps.json');

const EMPTY_STATE: RoadmapOverrideState = { items: {} };

async function readLocal(): Promise<RoadmapOverrideState> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<RoadmapOverrideState>;
    return {
      activeId: parsed.activeId,
      items: parsed.items && typeof parsed.items === 'object' ? parsed.items : {},
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { items: {} };
  }
}

async function writeLocal(state: RoadmapOverrideState): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function findItemInRoadmap(roadmap: Roadmap, itemId: string): RoadmapItem | null {
  for (const section of roadmap.sections) {
    for (const item of section.items) {
      if (item.id === itemId) return item;
      if (item.children) {
        const child = item.children.find((c) => c.id === itemId);
        if (child) return child;
      }
    }
  }
  return null;
}

function applyOverridesToRoadmap(roadmap: Roadmap, state: RoadmapOverrideState): Roadmap {
  const map = state.items[roadmap.id] || {};
  const isActive = state.activeId ? state.activeId === roadmap.id : roadmap.isActive;
  return {
    ...roadmap,
    isActive,
    sections: roadmap.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((item) => ({
        ...item,
        completed: item.id in map ? Boolean(map[item.id]) : item.completed,
        ...(item.children
          ? {
              children: item.children.map((ch) => ({
                ...ch,
                completed: ch.id in map ? Boolean(map[ch.id]) : ch.completed,
              })),
            }
          : {}),
      })),
    })),
  };
}

function createStore(
  reader: () => Promise<RoadmapOverrideState>,
  writer: (s: RoadmapOverrideState) => Promise<void>
): RoadmapStore {
  return {
    getState: reader,
    async toggleItem(roadmapId, itemId, completed) {
      const targetRoadmap = staticRoadmaps.find((r) => r.id === roadmapId);
      if (!targetRoadmap) return null;
      const baseItem = findItemInRoadmap(targetRoadmap, itemId);
      if (!baseItem) return null;

      const state = await reader();
      const map = state.items[roadmapId] || {};
      const current = itemId in map ? Boolean(map[itemId]) : baseItem.completed;
      const nextVal = typeof completed === 'boolean' ? completed : !current;
      state.items[roadmapId] = { ...map, [itemId]: nextVal };
      state.updatedAt = Date.now();
      await writer(state);
      return { roadmapId, itemId, completed: nextVal };
    },
    async setActive(roadmapId) {
      if (!staticRoadmaps.some((r) => r.id === roadmapId)) return false;
      const state = await reader();
      state.activeId = roadmapId;
      state.updatedAt = Date.now();
      await writer(state);
      return true;
    },
  };
}

let cached: RoadmapStore | null = null;

export function getRoadmapStore(): RoadmapStore {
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
    const endpoint = restUrl.replace(/\/$/, '');
    cached = createStore(
      async () =>
        withTtlCache('redis:dynamic_roadmaps', 30_000, async () => {
          const res = await fetchWithTimeout(`${endpoint}/get/${encodeURIComponent(ROADMAP_KEY)}`, {
            headers: { Authorization: `Bearer ${restToken}` },
          });
          if (!res.ok) throw new Error(`Redis GET roadmaps failed: ${res.status}`);
          const json = (await res.json()) as { result?: string | RoadmapOverrideState | null };
          if (!json.result) return { items: {} };
          const parsed =
            typeof json.result === 'string'
              ? (JSON.parse(json.result) as Partial<RoadmapOverrideState>)
              : json.result;
          return {
            activeId: parsed.activeId,
            items: parsed.items && typeof parsed.items === 'object' ? parsed.items : {},
            updatedAt: parsed.updatedAt,
          };
        }),
      async (state) => {
        const res = await fetchWithTimeout(`${endpoint}/set/${encodeURIComponent(ROADMAP_KEY)}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${restToken}`,
            'Content-Type': 'text/plain',
          },
          body: JSON.stringify(state),
        }, 6000);
        if (!res.ok) throw new Error(`Redis SET roadmaps failed: ${res.status}`);
        invalidateTtlCache('redis:dynamic_roadmaps');
      }
    );
    return cached;
  }

  cached = createStore(readLocal, writeLocal);
  return cached;
}

export async function getMergedRoadmaps(): Promise<Roadmap[]> {
  let state: RoadmapOverrideState = EMPTY_STATE;
  try {
    state = await getRoadmapStore().getState();
  } catch (err) {
    console.warn('[roadmap-store] fallback to static roadmaps:', err);
  }
  return staticRoadmaps.map((r) => applyOverridesToRoadmap(r, state));
}

export async function getMergedActiveRoadmap(): Promise<Roadmap> {
  const all = await getMergedRoadmaps();
  return all.find((r) => r.isActive) || all[0];
}

export async function getMergedRoadmapById(id: string): Promise<Roadmap | undefined> {
  const all = await getMergedRoadmaps();
  return all.find((r) => r.id === id);
}
