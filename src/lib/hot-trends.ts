import { fetchWithTimeout } from './ttl-cache';

export type TrendCategory = '全网热议' | 'AI与开发' | 'ACG与视频' | '极客社区';

export interface HotTrendItem {
  title: string;
  url: string;
  source: string;
  category: TrendCategory;
  summary?: string;
  heat?: string;
  rank: number;
}

export interface HotTrendsBundle {
  fetchedAt: string;
  sources: Array<{
    name: string;
    ok: boolean;
    count: number;
    error?: string;
  }>;
  items: HotTrendItem[];
}

const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
};

const SPAM_OR_NOISE_RE =
  /开户|免五|免\s*5|返利|抽奖|拼车|代购|佣金|优惠券|低费率|万\s*0\.|推广|招募代理|私信领|离婚|相亲|彩礼|婆媳|催婚|备孕|试管|出轨|丁克/u;
const BLOCKED_V2EX_NODES = new Set([
  '推广',
  '交易',
  '二手交易',
  '优惠信息',
  '酷工作',
  '求职',
  '宽带症候群',
  '水深火热',
]);

function cleanText(raw: unknown, maxLen = 140): string {
  const cleaned = String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/#{1,6}\s*/g, '')
    .replace(/#[^#\s]{1,24}#/g, '')
    .replace(/[*_`~>]+/g, ' ')
    .replace(/[⚠️🔥🚨👇👉🎉]+/gu, ' ')
    .replace(/>>+/g, ' ')
    .replace(/\|/g, '｜')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

function isSpamItem(title: string, summary = ''): boolean {
  return SPAM_OR_NOISE_RE.test(title) || SPAM_OR_NOISE_RE.test(summary);
}

function formatWan(num: unknown): string | undefined {
  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}万`;
  return String(Math.round(n));
}

async function fetchBaiduHot(limit = 8): Promise<HotTrendItem[]> {
  const res = await fetchWithTimeout(
    'https://top.baidu.com/api/board?platform=wise&tab=realtime',
    { headers: DEFAULT_HEADERS },
    6000
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const rawList: any[] = data?.data?.cards?.[0]?.content?.[0]?.content || [];

  const items: HotTrendItem[] = [];
  for (const row of rawList) {
    if (row?.isTop) continue;
    const title = cleanText(row?.word || row?.query, 80);
    if (!title) continue;
    const url =
      typeof row?.url === 'string' && /^https?:\/\//.test(row.url)
        ? row.url
        : `https://www.baidu.com/s?wd=${encodeURIComponent(title)}`;
    items.push({
      title,
      url,
      source: '百度热搜',
      category: '全网热议',
      summary: cleanText(row?.desc, 120) || undefined,
      heat: row?.hotScore ? `${formatWan(row.hotScore) || row.hotScore} 热度` : undefined,
      rank: items.length + 1,
    });
    if (items.length >= limit) break;
  }
  return items;
}

async function fetchBilibiliHot(limit = 6): Promise<HotTrendItem[]> {
  const res = await fetchWithTimeout(
    `https://api.bilibili.com/x/web-interface/popular?ps=${limit + 4}&pn=1`,
    { headers: DEFAULT_HEADERS },
    6000
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const rawList: any[] = data?.data?.list || [];

  const items: HotTrendItem[] = [];
  for (const row of rawList) {
    const title = cleanText(row?.title, 90);
    const bvid = String(row?.bvid || '').trim();
    if (!title || !bvid) continue;
    const tname = cleanText(row?.tname, 20);
    const owner = cleanText(row?.owner?.name, 24);
    const viewStr = formatWan(row?.stat?.view);
    const desc = cleanText(row?.desc, 100);
    items.push({
      title,
      url: `https://www.bilibili.com/video/${encodeURIComponent(bvid)}`,
      source: tname ? `B站热门 · ${tname}` : 'B站热门',
      category: 'ACG与视频',
      summary: desc && desc !== '-' ? desc : owner ? `UP主：${owner}` : undefined,
      heat: viewStr ? `${viewStr} 播放` : undefined,
      rank: items.length + 1,
    });
    if (items.length >= limit) break;
  }
  return items;
}

async function fetchJuejinHot(limit = 6): Promise<HotTrendItem[]> {
  const res = await fetchWithTimeout(
    'https://api.juejin.cn/content_api/v1/content/article_rank?category_id=1&type=hot',
    { headers: DEFAULT_HEADERS },
    6000
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const rawList: any[] = data?.data || [];

  const items: HotTrendItem[] = [];
  for (const row of rawList) {
    const id = String(row?.content?.content_id || '').trim();
    const title = cleanText(row?.content?.title, 90);
    if (!id || !title) continue;
    const brief = cleanText(row?.content?.brief, 110);
    const hot = row?.content_counter?.hot_rank;
    items.push({
      title,
      url: `https://juejin.cn/post/${encodeURIComponent(id)}`,
      source: '掘金热榜',
      category: 'AI与开发',
      summary: brief || undefined,
      heat: hot ? `${hot} 热度` : undefined,
      rank: items.length + 1,
    });
    if (items.length >= limit) break;
  }
  return items;
}

async function fetchHackerNewsHot(limit = 5): Promise<HotTrendItem[]> {
  const res = await fetchWithTimeout(
    'https://hacker-news.firebaseio.com/v0/topstories.json',
    { headers: DEFAULT_HEADERS },
    5000
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ids = ((await res.json()) as number[]).slice(0, limit + 2);

  const settled = await Promise.allSettled(
    ids.map(async (id) => {
      const r = await fetchWithTimeout(
        `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
        { headers: DEFAULT_HEADERS },
        4500
      );
      if (!r.ok) return null;
      return (await r.json()) as any;
    })
  );

  const items: HotTrendItem[] = [];
  for (const s of settled) {
    if (s.status !== 'fulfilled' || !s.value) continue;
    const row = s.value;
    const title = cleanText(row?.title, 100);
    if (!title) continue;
    const url =
      typeof row?.url === 'string' && /^https?:\/\//.test(row.url)
        ? row.url
        : `https://news.ycombinator.com/item?id=${row.id}`;
    items.push({
      title,
      url,
      source: 'Hacker News',
      category: 'AI与开发',
      summary: row?.descendants ? `${row.descendants} 条全球开发者热议` : undefined,
      heat: row?.score ? `${row.score} pts` : undefined,
      rank: items.length + 1,
    });
    if (items.length >= limit) break;
  }
  return items;
}

async function fetchV2exHot(limit = 5): Promise<HotTrendItem[]> {
  const res = await fetchWithTimeout(
    'https://www.v2ex.com/api/topics/hot.json',
    { headers: DEFAULT_HEADERS },
    5500
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rawList = (await res.json()) as any[];
  if (!Array.isArray(rawList)) return [];

  const items: HotTrendItem[] = [];
  for (const row of rawList) {
    const title = cleanText(row?.title, 76);
    const url = typeof row?.url === 'string' ? row.url : '';
    const node = cleanText(row?.node?.title, 20);
    const summary = cleanText(row?.content, 90);
    if (!title || !url) continue;
    if (BLOCKED_V2EX_NODES.has(node) || isSpamItem(title, summary)) continue;
    items.push({
      title,
      url,
      source: node ? `V2EX · ${node}` : 'V2EX 热议',
      category: '极客社区',
      summary: summary || undefined,
      heat: row?.replies ? `${row.replies} 回复` : undefined,
      rank: items.length + 1,
    });
    if (items.length >= limit) break;
  }
  return items;
}

/** 并发抓取全网多源热点，自动容错并去重 */
export async function fetchDailyHotTrends(): Promise<HotTrendsBundle> {
  const runners: Array<{ name: string; fn: () => Promise<HotTrendItem[]> }> = [
    { name: '百度热搜', fn: () => fetchBaiduHot(6) },
    { name: '稀土掘金', fn: () => fetchJuejinHot(5) },
    { name: 'B站热门', fn: () => fetchBilibiliHot(5) },
    { name: 'Hacker News', fn: () => fetchHackerNewsHot(4) },
    { name: 'V2EX 热议', fn: () => fetchV2exHot(4) },
  ];

  const settled = await Promise.all(
    runners.map(async (r) => {
      try {
        const items = await r.fn();
        return { name: r.name, ok: items.length > 0, items };
      } catch (err) {
        return {
          name: r.name,
          ok: false,
          items: [] as HotTrendItem[],
          error: err instanceof Error ? err.message : String(err),
        };
      }
    })
  );

  const seen = new Set<string>();
  const merged: HotTrendItem[] = [];
  for (const res of settled) {
    for (const item of res.items) {
      if (isSpamItem(item.title, item.summary || '')) continue;
      const key = item.title.toLowerCase().replace(/[\s\p{P}]+/gu, '').slice(0, 28);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    sources: settled.map((s) => ({
      name: s.name,
      ok: s.ok,
      count: s.items.length,
      error: 'error' in s ? s.error : undefined,
    })),
    items: merged,
  };
}

/** 对精选热点做二次详情抓取（例如补全掘金文章摘要与互动数据），让编辑与撰稿有真料 */
export async function enrichHotTrends(items: HotTrendItem[]): Promise<HotTrendItem[]> {
  const juejinTargets = items
    .filter((i) => i.source === '掘金热榜' && (!i.summary || i.summary.length < 30))
    .slice(0, 5);

  await Promise.allSettled(
    juejinTargets.map(async (item) => {
      const m = /\/post\/(\d+)/.exec(item.url);
      if (!m) return;
      const res = await fetchWithTimeout(
        'https://api.juejin.cn/content_api/v1/article/detail',
        {
          method: 'POST',
          headers: { ...DEFAULT_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ article_id: m[1] }),
        },
        4500
      );
      if (!res.ok) return;
      const json = (await res.json()) as any;
      const info = json?.data?.article_info;
      const brief = cleanText(info?.brief_content, 160);
      if (brief && brief.length >= 16) {
        item.summary = brief;
      }
      const views = formatWan(info?.view_count);
      const diggs = info?.digg_count;
      if (views && diggs) {
        item.heat = `${views} 阅读 · ${diggs} 赞`;
      }
    })
  );

  return items;
}
