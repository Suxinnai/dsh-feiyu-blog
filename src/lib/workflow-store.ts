import fs from 'node:fs/promises';
import path from 'node:path';
import { fetchWithTimeout, invalidateTtlCache, withTtlCache } from './ttl-cache';

export interface WorkflowRunRecord {
  id: string;
  timestamp: string;
  date: string; // Beijing YYYY-MM-DD
  trigger: 'auto' | 'manual' | 'cron';
  job: 'all' | 'daily-hot' | 'solar-term';
  status: 'ok' | 'skipped' | 'partial' | 'error';
  summary: string;
  durationMs: number;
  publishedSlugs: string[];
  details?: Record<string, unknown>;
}

interface WorkflowStore {
  list(limit?: number): Promise<WorkflowRunRecord[]>;
  record(run: WorkflowRunRecord): Promise<WorkflowRunRecord>;
}

const WORKFLOW_KEY = 'blog_workflow_runs_v1';
const LOCAL_FILE = path.join(process.cwd(), 'data', 'workflow-runs.json');
const MAX_RUNS = 40;

async function readLocal(): Promise<WorkflowRunRecord[]> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as WorkflowRunRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocal(runs: WorkflowRunRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(runs.slice(0, MAX_RUNS), null, 2), 'utf-8');
}

const localStore: WorkflowStore = {
  async list(limit = 20) {
    const all = await readLocal();
    return all.slice(0, limit);
  },
  async record(run) {
    const all = await readLocal();
    const next = [run, ...all].slice(0, MAX_RUNS);
    await writeLocal(next);
    return run;
  },
};

function createRedisWorkflowStore(baseUrl: string, token: string): WorkflowStore {
  const endpoint = baseUrl.replace(/\/$/, '');

  async function fetchFresh(): Promise<WorkflowRunRecord[]> {
    const res = await fetchWithTimeout(`${endpoint}/get/${encodeURIComponent(WORKFLOW_KEY)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Redis GET workflow runs failed: ${res.status}`);
    const json = (await res.json()) as { result?: string | WorkflowRunRecord[] | null };
    if (!json.result) return [];
    const parsed =
      typeof json.result === 'string'
        ? (JSON.parse(json.result) as WorkflowRunRecord[])
        : json.result;
    return Array.isArray(parsed) ? parsed : [];
  }

  async function readAll(): Promise<WorkflowRunRecord[]> {
    return withTtlCache('redis:workflow_runs', 15_000, fetchFresh);
  }

  async function writeAll(runs: WorkflowRunRecord[]): Promise<void> {
    const res = await fetchWithTimeout(
      `${endpoint}/set/${encodeURIComponent(WORKFLOW_KEY)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(runs.slice(0, MAX_RUNS)),
      },
      6000
    );
    if (!res.ok) throw new Error(`Redis SET workflow runs failed: ${res.status}`);
    invalidateTtlCache('redis:workflow_runs');
  }

  return {
    async list(limit = 20) {
      const all = await readAll();
      return all.slice(0, limit);
    },
    async record(run) {
      const all = await readAll();
      const next = [run, ...all].slice(0, MAX_RUNS);
      await writeAll(next);
      return run;
    },
  };
}

export function getWorkflowStore(): WorkflowStore {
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
    return createRedisWorkflowStore(restUrl, restToken);
  }
  return localStore;
}
