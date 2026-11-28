import type { APIRoute } from 'astro';
import {
  getStatusStore,
  type ActivityCategory,
  type DeviceStatus,
  type FeiyuEmotionDims,
  type FeiyuLiveState,
  type FeiyuScene,
  type FeiyuTravelInfo,
} from '../../../lib/status-store';

export const prerender = false;

const VALID_CATEGORIES = new Set<ActivityCategory>([
  'coding',
  'browser',
  'chat',
  'music',
  'other',
  'offline',
]);

function extractToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const url = new URL(request.url);
  return url.searchParams.get('secret');
}

function sanitizeDims(raw?: Record<string, unknown>): FeiyuEmotionDims {
  const keys = [
    'happy',
    'calm',
    'sweet',
    'heartache',
    'worry',
    'sad',
    'jealous',
    'angry',
  ] as const;
  const result: FeiyuEmotionDims = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const key of keys) {
    const val = Number(raw[key]);
    if (Number.isFinite(val)) {
      result[key] = Math.max(0, Math.min(100, Math.round(val * 100) / 100));
    }
  }
  return result;
}

const VALID_SCENES = new Set<FeiyuScene>([
  'private_chat',
  'group_chat',
  'travel',
  'selfie',
  'comic',
  'social_study',
  'blog_duty',
  'diary',
  'slacking',
]);

function sanitizeTravel(raw: unknown): FeiyuTravelInfo | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const destination = String(obj.destination || '').trim().slice(0, 48);
  if (!destination) return undefined;
  return {
    destination,
    day: Math.max(1, Math.min(30, Math.floor(Number(obj.day) || 1))),
    plannedDays: Math.max(1, Math.min(30, Math.floor(Number(obj.plannedDays) || 3))),
    why: obj.why ? String(obj.why).trim().slice(0, 120) : undefined,
    mood: obj.mood ? String(obj.mood).trim().slice(0, 48) : undefined,
  };
}

function sanitizeFeiyu(raw: unknown): FeiyuLiveState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const score = Number(obj.moodScore);
  const sceneRaw = String(obj.scene || '').trim() as FeiyuScene;
  const scene = VALID_SCENES.has(sceneRaw) ? sceneRaw : undefined;
  const activeChatRaw = String(obj.activeChat || '').trim();
  const activeChat =
    activeChatRaw === 'private' || activeChatRaw === 'group' || activeChatRaw === 'idle'
      ? activeChatRaw
      : undefined;
  const travel = sanitizeTravel(obj.travel);

  return {
    moodScore: Number.isFinite(score)
      ? Math.max(0, Math.min(100, Math.round(score * 10) / 10))
      : 70,
    dims: sanitizeDims(obj.dims as Record<string, unknown> | undefined),
    innerThought: String(obj.innerThought || '').trim().slice(0, 220),
    activity: String(obj.activity || '待命中').trim().slice(0, 48),
    ...(scene ? { scene } : {}),
    ...(obj.sceneDetail ? { sceneDetail: String(obj.sceneDetail).trim().slice(0, 120) } : {}),
    ...(activeChat ? { activeChat } : {}),
    ...(travel ? { travel } : {}),
    sessionsOnline: Math.max(0, Math.min(99, Math.floor(Number(obj.sessionsOnline) || 0))),
    dshHealthy: obj.dshHealthy !== false,
    updatedAt: Number(obj.updatedAt) || Date.now(),
  };
}

export const POST: APIRoute = async ({ request }) => {
  const expectedSecret = process.env.STATUS_SECRET || import.meta.env.STATUS_SECRET;

  if (!expectedSecret) {
    return new Response(
      JSON.stringify({ error: 'STATUS_SECRET is not configured on the server' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const providedToken = extractToken(request);
  if (!providedToken || providedToken !== expectedSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await request.json()) as Partial<DeviceStatus>;
    const category: ActivityCategory = VALID_CATEGORIES.has(
      body.category as ActivityCategory
    )
      ? (body.category as ActivityCategory)
      : 'other';

    const feiyu = sanitizeFeiyu(body.feiyu);

    const dataToSave: DeviceStatus = {
      app: String(body.app || 'System Idle').slice(0, 120),
      pkg: body.pkg ? String(body.pkg).slice(0, 200) : undefined,
      track: body.track ? String(body.track).slice(0, 160) : null,
      mood: body.mood ? String(body.mood).slice(0, 180) : undefined,
      category,
      network: String(body.network || 'Online').slice(0, 40),
      location: String(body.location || '重庆').slice(0, 60),
      device: String(body.device || 'Workstation').slice(0, 80),
      battery: typeof body.battery === 'number' ? body.battery : undefined,
      isCharging: Boolean(body.isCharging),
      isOffline: false,
      lastUpdate: Date.now(),
      source: body.source === 'dafeiyu' ? 'dafeiyu' : 'pc-sync',
      ...(feiyu ? { feiyu } : {}),
    };

    const store = getStatusStore();
    await store.set(dataToSave, 86_400);

    return new Response(JSON.stringify({ success: true, source: dataToSave.source }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[status/update] Failed to persist status:', error);
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
