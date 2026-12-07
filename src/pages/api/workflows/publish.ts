import type { APIRoute } from 'astro';
import {
  executePublishWorkflow,
  getSolarSeriesProgress,
} from '../../../lib/article-workflow';
import { enrichHotTrends, fetchDailyHotTrends } from '../../../lib/hot-trends';
import { getBeijingDateString } from '../../../lib/solar-terms';
import { getWorkflowStore } from '../../../lib/workflow-store';

export const prerender = false;

function extractToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  const url = new URL(request.url);
  return url.searchParams.get('secret');
}

function isAuthorized(request: Request): boolean {
  const token = extractToken(request);
  if (!token) return false;
  const secrets = [
    process.env.STATUS_SECRET,
    import.meta.env.STATUS_SECRET,
    process.env.CRON_SECRET,
    import.meta.env.CRON_SECRET,
  ]
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean);
  return secrets.includes(token);
}

function hasLlmConfigured(): boolean {
  return Boolean(
    process.env.AI_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.DEEPSEEK_API_KEY ||
      import.meta.env.AI_API_KEY ||
      import.meta.env.OPENAI_API_KEY ||
      import.meta.env.DEEPSEEK_API_KEY
  );
}

/**
 * GET /api/workflows/publish
 * 返回二十四节气 01~24 更新进度、近期工作流执行记录；带鉴权且 ?preview=trends 时返回实时热点抓取预览
 */
export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const dateParam = url.searchParams.get('date') || getBeijingDateString();
  const authed = isAuthorized(request);
  const previewTrends = url.searchParams.get('preview') === 'trends';
  const enrichParam = url.searchParams.get('enrich') === '1';

  try {
    const [solar, runs, trends] = await Promise.all([
      getSolarSeriesProgress(dateParam),
      authed ? getWorkflowStore().list(15) : Promise.resolve([]),
      authed && previewTrends
        ? fetchDailyHotTrends().then(async (b) => {
            if (enrichParam) await enrichHotTrends(b.items);
            return b;
          })
        : Promise.resolve(null),
    ]);

    return new Response(
      JSON.stringify({
        ok: true,
        date: dateParam,
        llmConfigured: hasLlmConfigured(),
        solar,
        runs: authed ? runs : undefined,
        trends: trends || undefined,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    console.error('[api/workflows/publish GET]', error);
    return new Response(JSON.stringify({ ok: false, error: '读取工作流状态失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

/**
 * POST /api/workflows/publish
 * 鉴权触发文章发布工作流（每日热点自动抓取发布 + 二十四节气按时间自动更新）
 */
export const POST: APIRoute = async ({ request }) => {
  if (!isAuthorized(request)) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const rawJob = String(raw.job || 'all');
    const job: 'all' | 'daily-hot' | 'solar-term' =
      rawJob === 'daily-hot' || rawJob === 'solar-term' ? rawJob : 'all';

    const date =
      typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date.trim())
        ? raw.date.trim()
        : getBeijingDateString();

    const termOrder =
      raw.termOrder !== undefined && Number.isFinite(Number(raw.termOrder))
        ? Math.max(1, Math.min(24, Math.floor(Number(raw.termOrder))))
        : undefined;

    const trigger: 'auto' | 'manual' | 'cron' =
      raw.trigger === 'auto' || raw.trigger === 'cron' ? raw.trigger : 'manual';

    const outcome = await executePublishWorkflow(job, {
      date,
      force: Boolean(raw.force),
      dryRun: Boolean(raw.dryRun),
      termOrder,
      trigger,
    });

    return new Response(JSON.stringify(outcome), {
      status: outcome.ok ? 200 : 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('[api/workflows/publish POST]', error);
    return new Response(
      JSON.stringify({
        ok: false,
        error: error instanceof Error ? error.message : '执行工作流失败',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
