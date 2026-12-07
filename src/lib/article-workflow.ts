import {
  enrichHotTrends,
  fetchDailyHotTrends,
  type HotTrendItem,
  type HotTrendsBundle,
  type TrendCategory,
} from './hot-trends';
import { getAllPosts } from './posts';
import { getPostsStore, type DynamicPostRecord } from './posts-store';
import {
  buildSolarTermCoverUrl,
  composeSolarTermMarkdown,
  getBeijingDateString,
  getSolarTermState,
  matchSolarTermOrder,
  SOLAR_SERIES_NAME,
  SOLAR_TERMS,
  type SolarTermSpec,
} from './solar-terms';
import { getWorkflowStore, type WorkflowRunRecord } from './workflow-store';
import { fetchWithTimeout } from './ttl-cache';

export const DAILY_HOT_SERIES_NAME = '每日热点速递';

export interface WorkflowJobResult {
  job: 'daily-hot' | 'solar-term';
  status: 'published' | 'updated' | 'skipped' | 'completed' | 'error';
  message: string;
  slug?: string;
  title?: string;
  url?: string;
  coverPrompt?: string;
  editorMode?: 'ai' | 'template';
  meta?: Record<string, unknown>;
}

export interface WorkflowOptions {
  date?: string; // YYYY-MM-DD (Beijing)
  force?: boolean;
  dryRun?: boolean;
  termOrder?: number; // 1..24 manual override for solar term
  trigger?: 'auto' | 'manual' | 'cron';
}

interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

function getLlmConfig(): LlmConfig | null {
  const apiKey =
    process.env.AI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.DEEPSEEK_API_KEY ||
    import.meta.env.AI_API_KEY ||
    import.meta.env.OPENAI_API_KEY ||
    import.meta.env.DEEPSEEK_API_KEY ||
    '';
  if (!apiKey.trim()) return null;

  const rawBase =
    process.env.AI_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    import.meta.env.AI_BASE_URL ||
    import.meta.env.OPENAI_BASE_URL ||
    (process.env.DEEPSEEK_API_KEY || import.meta.env.DEEPSEEK_API_KEY
      ? 'https://api.deepseek.com/v1'
      : 'https://api.openai.com/v1');

  const model =
    process.env.AI_MODEL ||
    import.meta.env.AI_MODEL ||
    (rawBase.includes('deepseek') ? 'deepseek-chat' : 'gpt-4o-mini');

  return {
    apiKey: apiKey.trim(),
    baseUrl: rawBase.replace(/\/+$/, ''),
    model: model.trim(),
  };
}

async function callEditorialLlm(
  systemPrompt: string,
  userPrompt: string
): Promise<{ title?: string; description?: string; body: string } | null> {
  const cfg = getLlmConfig();
  if (!cfg) return null;

  try {
    const res = await fetchWithTimeout(
      `${cfg.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.72,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      },
      28_000
    );
    if (!res.ok) return null;
    const json = (await res.json()) as any;
    const raw = String(json?.choices?.[0]?.message?.content || '').trim();
    if (!raw || raw.length < 180) return null;

    // 尝试解析头部 TITLE / DESC 元数据行
    let title: string | undefined;
    let description: string | undefined;
    const lines = raw.split('\n');
    let bodyStart = 0;

    for (let i = 0; i < Math.min(6, lines.length); i++) {
      const line = lines[i].trim();
      if (/^TITLE\s*[:：]/i.test(line)) {
        title = line.replace(/^TITLE\s*[:：]\s*/i, '').replace(/^["'《「]+|["'》」]+$/g, '').trim();
        bodyStart = Math.max(bodyStart, i + 1);
      } else if (/^DESC\s*[:：]/i.test(line)) {
        description = line.replace(/^DESC\s*[:：]\s*/i, '').trim();
        bodyStart = Math.max(bodyStart, i + 1);
      } else if (line === '---' && bodyStart > 0) {
        bodyStart = i + 1;
        break;
      }
    }

    const body = lines.slice(bodyStart).join('\n').trim() || raw;
    return { title, description, body };
  } catch {
    return null;
  }
}

function buildDailyHotCoverPrompt(dateStr: string, items: HotTrendItem[]): string {
  const keywords = items
    .slice(0, 3)
    .map((i) => i.title.slice(0, 18))
    .join('、');
  return `16:9 横版高清日系轻粉彩动漫插画封面（画面不要任何文字与水印）。主角为大肥鱼自己的蓝发双耳鳍小鲸鱼女仆形象：大肥鱼坐在明亮柔和的淡紫樱粉异世界档案馆书桌前，开心地刷着全息轻粉彩热点气泡，桌上有笔记本电脑、热腾腾白米饭和小鲸鱼抱枕；氛围轻盈治愈、赛璐璐厚涂质感，灵感对应 ${dateStr} 热点主题：${keywords}。`;
}

function buildSolarTermCoverPrompt(term: SolarTermSpec): string {
  const seasonAtmosphere: Record<SolarTermSpec['season'], string> = {
    spring: '春日嫩绿与樱花粉柔和色调、微风花瓣与温暖日光',
    summer: '夏日清澈晴空蓝与薄荷微光、荷风树影与通透阳光',
    autumn: '秋日温柔杏金与浅枫红、桂花清风与明亮晴空',
    winter: '冬日冰川淡紫与雪白微光、窗外飘雪与室内暖黄小灯',
  };
  const foodHint = term.cuisine[0]?.name || '热腾腾白米饭';
  return `16:9 横版高清日系轻粉彩动漫插画封面（画面不要任何文字与水印）。主角为大肥鱼自己的蓝发双耳鳍小鲸鱼女仆形象，换上应季可爱穿搭，置身中国传统二十四节气「${term.name}」（${seasonAtmosphere[term.season]}）诗意场景中，画面自然融入时令风物（${term.sanHou.join('、')}）与美食元素（${foodHint}），轻盈画册质感，禁止深黑沉重背景。`;
}

function buildHotCoverUrl(): string {
  return '/covers/daily-hot-cover.jpg';
}

function formatMonthDayCN(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${Number(m)}月${Number(d)}日`;
}

function sanitizeHeadlineText(raw: string): string {
  return raw
    .replace(/\|/g, '｜')
    .replace(/\r?\n/g, ' ')
    .replace(/\[|\]/g, (ch) => (ch === '[' ? '【' : '】'))
    .trim();
}

function composeFallbackHotArticle(dateStr: string, bundle: HotTrendsBundle): {
  title: string;
  description: string;
  body: string;
  tags: string[];
} {
  const mdLabel = formatMonthDayCN(dateStr);
  const items = bundle.items;

  const grouped = new Map<TrendCategory, HotTrendItem[]>();
  const order: TrendCategory[] = ['AI与开发', 'ACG与视频', '全网热议', '极客社区'];
  for (const cat of order) grouped.set(cat, []);
  for (const item of items) {
    grouped.get(item.category)?.push(item);
  }

  const devTop = grouped.get('AI与开发') || [];
  const acgTop = grouped.get('ACG与视频') || [];
  const newsTop = grouped.get('全网热议') || [];
  const geekTop = grouped.get('极客社区') || [];

  // 精选 2 条有真实摘要的头版深聊（1 条技术/AI + 1 条 ACG/游戏/文化）
  const leadStories: HotTrendItem[] = [];
  const firstDev = devTop.find((i) => i.summary && i.summary.length >= 24) || devTop[0];
  const firstAcg = acgTop.find((i) => i.summary && i.summary.length >= 24) || acgTop[0];
  if (firstDev) leadStories.push(firstDev);
  if (firstAcg && firstAcg.url !== firstDev?.url) leadStories.push(firstAcg);
  if (leadStories.length < 2 && newsTop[0]) leadStories.push(newsTop[0]);

  const leadUrls = new Set(leadStories.map((s) => s.url));

  // 精选 6 条高信噪比快讯雷达（跨频道均衡分配，不重复头版）
  const radarPool: HotTrendItem[] = [
    ...devTop.filter((i) => !leadUrls.has(i.url)).slice(0, 2),
    ...acgTop.filter((i) => !leadUrls.has(i.url)).slice(0, 2),
    ...newsTop.filter((i) => !leadUrls.has(i.url)).slice(0, 2),
    ...geekTop.filter((i) => !leadUrls.has(i.url)).slice(0, 1),
  ].slice(0, 7);

  const activeTopics: string[] = [];
  if (devTop.length > 0) activeTopics.push('AI 工程与开发');
  if (acgTop.length > 0) activeTopics.push('ACG 新作与热门视频');
  if (newsTop.length > 0) activeTopics.push('今日要闻');
  const title = `异世界每日观察（${mdLabel}）：${activeTopics.slice(0, 2).join('与') || '今日精选风向'}`;

  const leadSection = leadStories
    .map((item, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const cleanTitle = sanitizeHeadlineText(item.title);
      const meta = [item.category, item.source, item.heat].filter(Boolean).join(' · ');
      const bodyParagraph =
        item.summary && item.summary.length >= 16
          ? item.summary
          : `这条内容今天在 ${item.source} 热度攀升很快，围绕「${cleanTitle}」展开了密集实操讨论。`;
      return `### ${num} · ${cleanTitle}

${bodyParagraph}

*${meta}* · [阅读原文 ↗](${item.url})`;
    })
    .join('\n\n');

  const radarSection = radarPool
    .map((item) => {
      const cleanTitle = sanitizeHeadlineText(item.title);
      const meta = [item.source, item.heat].filter(Boolean).join(' · ');
      const brief =
        item.summary && item.summary.length >= 14
          ? ` — ${item.summary}`
          : '';
      return `- **【${item.category}】** [${cleanTitle}](${item.url})${brief} *（${meta}）*`;
    })
    .join('\n');

  const focusHint = leadStories[0] ? sanitizeHeadlineText(leadStories[0].title).slice(0, 28) : '今日科技与二次元动态';
  const description = `北京时间 ${dateStr} 精选观察：聚焦「${focusHint}」等 ${leadStories.length + radarPool.length} 条高信噪比动态，剔除推广水贴，三分钟读懂今日技术与文化风向。`;

  const body = `今天是 **${dateStr}**。筛掉一轮营销推广和情绪水贴之后，从技术圈、视频区与全网热搜里挑出了 **${leadStories.length + radarPool.length}** 条真正耐看的新鲜事，按「头版精读 + 快讯雷达」整理成这期小报。

## 头版精读

${leadSection}

## 快讯雷达

${radarSection}

## 大肥鱼夜话

> 🐋 **大肥鱼**：今天最让我忍不住多看两眼的是「${focusHint}」——每次逛完一圈技术区和二次元区，都觉得这个世界一边在疯狂折腾新工具，一边又没忘记做有趣的好作品。刚盛了一碗热腾腾的白米饭，如果上面有哪条你也正好在追，欢迎在下面评论区跟我唠两句！`;

  const tags = ['每日热点', '深度观察'];
  if (devTop.length > 0) tags.push('AI与开发');
  if (acgTop.length > 0) tags.push('ACG');

  return { title, description, body, tags };
}

/** 工作流 1：自动抓取每日网络热点 -> AI/结构化编辑 -> 自动发布文章 */
export async function runDailyHotWorkflow(options: WorkflowOptions = {}): Promise<WorkflowJobResult> {
  const dateStr = options.date || getBeijingDateString();
  const slug = `daily-hot-${dateStr}`;

  const existingPosts = await getAllPosts({ includeDrafts: true });
  const existing = existingPosts.find((p) => p.id === slug);
  if (existing && !options.force) {
    return {
      job: 'daily-hot',
      status: 'skipped',
      message: `今日（${dateStr}）热点文章已发布，自动跳过防重复`,
      slug: existing.id,
      title: existing.data.title,
      url: `/blog/${encodeURIComponent(existing.id)}/`,
    };
  }

  const bundle = await fetchDailyHotTrends();
  if (bundle.items.length === 0) {
    return {
      job: 'daily-hot',
      status: 'error',
      message: '所有热点源暂时均未返回数据，请稍后重试',
      meta: { sources: bundle.sources },
    };
  }

  await enrichHotTrends(bundle.items);

  const fallback = composeFallbackHotArticle(dateStr, bundle);
  let title = fallback.title;
  let description = fallback.description;
  let body = fallback.body;
  let editorMode: 'ai' | 'template' = 'template';

  // 若配置了 LLM 环境变量，则由大肥鱼编辑部进行深度改写与反 AI 腔润色
  const digestContext = bundle.items
    .slice(0, 14)
    .map(
      (it, i) =>
        `${i + 1}. [${it.category} / ${it.source}] ${it.title} (${it.heat || '热门'}) -> ${it.url}${it.summary ? `\n   真实详情摘要: ${it.summary}` : ''}`
    )
    .join('\n');

  const aiDraft = await callEditorialLlm(
    `你是“大肥鱼（DaFeiyu.World 异世界档案馆馆长）”，一位思维敏锐、幽默有品位、爱吃热白米饭的二次元小鲸鱼女仆博主。
请将今天真实抓取并补充了详情摘要的网络热点，写成一篇**真正像精装杂志专栏一样耐读的中文观察文章**（Markdown 格式）。
严格要求：
1. 第一行：TITLE: <克制、精准、有杂志感的标题，含日期如（12月7日），禁止标题党和半截截断>
2. 第二行：DESC: <70-110字精炼导语>
3. 第三行：---
4. 正文严格采用四段式轻盈杂志结构（绝对不要画 Markdown 表格，也不要按平台搬运）：
   - 开头 2 句自然切入的导语（禁止写“欢迎翻开”“让我们一起来看看”）
   - \`## 头版精读\`：只挑今天最有含金量的 2 个话题（如 1 个 AI/技术突破 + 1 个 ACG/游戏/文化热点），每篇用 \`### 01 · 简洁标题\` 写成 220-320 字真正有背景、有观点、有温度的迷你短评，末尾附 \`*来源 · 热度* · [阅读原文 ↗](原链接)\`
   - \`## 快讯雷达\`：用无序列表精选 5-6 条高信噪比情报，每条格式为 \`- **【分类】** [简洁标题](原链接) — 一句话硬核要点与背景 *（来源 · 热度）*\`
   - \`## 大肥鱼夜话\`：以 \`> 🐋 **大肥鱼**：...\` 写一段 80-120 字真诚有趣的个人感想，紧扣今天某条具体热点或季节日常，不要客服话术。
5. 严禁使用 AI 套话：禁止出现“引发广泛热议”“值得关注”“不得不说”“总的来说”“堪称”“令人惊叹”“让我们一起”。严禁编造素材里没有的具体数字或事实。`,
    `今天是北京时间 ${dateStr}，以下是实时抓取并补全详情的精选素材：\n\n${digestContext}`
  );

  if (aiDraft?.body) {
    editorMode = 'ai';
    if (aiDraft.title) title = aiDraft.title.slice(0, 100);
    if (aiDraft.description) description = aiDraft.description.slice(0, 260);
    body = aiDraft.body;
  }

  const coverPrompt = buildDailyHotCoverPrompt(dateStr, bundle.items);
  const coverImage = existing?.data.coverImage?.startsWith('/api/posts/cover')
    ? existing.data.coverImage
    : buildHotCoverUrl();
  const seriesOrder = Number(dateStr.replace(/-/g, ''));

  const record: DynamicPostRecord = {
    id: slug,
    title,
    description,
    body,
    pubDate: new Date().toISOString(),
    updatedDate: existing ? new Date().toISOString() : undefined,
    coverImage,
    tags: fallback.tags,
    series: DAILY_HOT_SERIES_NAME,
    seriesOrder,
    draft: false,
    author: '大肥鱼',
    deleted: false,
  };

  if (!options.dryRun) {
    await getPostsStore().upsert(record);
  }

  return {
    job: 'daily-hot',
    status: existing ? 'updated' : 'published',
    message: options.dryRun
      ? `演练模式：已生成今日热点文章《${title}》（未写入存储）`
      : `已自动抓取 ${bundle.items.length} 条全网热点并发布《${title}》`,
    slug: record.id,
    title: record.title,
    url: `/blog/${encodeURIComponent(record.id)}/`,
    coverPrompt,
    editorMode,
    meta: {
      fetchedCount: bundle.items.length,
      sources: bundle.sources,
      dryRun: Boolean(options.dryRun),
    },
  };
}

/** 汇总二十四节气专栏当前的已发布映射（1~24） */
export async function getSolarSeriesProgress(dateStr: string = getBeijingDateString()) {
  const posts = await getAllPosts({ includeDrafts: false });
  const state = getSolarTermState(dateStr);

  const publishedMap = new Map<
    number,
    { id: string; title: string; pubDate: string; url: string; source: string }
  >();

  for (const post of posts) {
    const order = matchSolarTermOrder(post);
    if (!order) continue;
    if (!publishedMap.has(order)) {
      publishedMap.set(order, {
        id: post.id,
        title: post.data.title,
        pubDate: post.data.pubDate.toISOString().slice(0, 10),
        url: `/blog/${encodeURIComponent(post.id)}/`,
        source: post.source,
      });
    }
  }

  const items = state.calendar.map((entry) => ({
    order: entry.term.order,
    name: entry.term.name,
    pinyin: entry.term.pinyin,
    season: entry.term.season,
    seasonLabel: entry.term.seasonLabel,
    yearDate: entry.yearDate,
    nextDate: entry.nextDate,
    daysUntil: entry.daysUntil,
    isCurrent: entry.term.order === state.currentTerm.order,
    isToday: state.todayTerm?.order === entry.term.order,
    published: publishedMap.get(entry.term.order) || null,
  }));

  return {
    date: state.date,
    publishedCount: publishedMap.size,
    totalCount: 24,
    completed: publishedMap.size >= 24,
    todayTerm: state.todayTerm
      ? { order: state.todayTerm.order, name: state.todayTerm.name, datetime: state.todayDatetime }
      : null,
    currentTerm: {
      order: state.currentTerm.order,
      name: state.currentTerm.name,
      date: state.currentTermDate,
      daysSince: state.daysSinceCurrent,
    },
    nextTerm: {
      order: state.nextTerm.order,
      name: state.nextTerm.name,
      date: state.nextTermDate,
      daysUntil: state.daysUntilNext,
    },
    items,
  };
}

/** 工作流 2：根据北京时间节气自动更新「二十四节气」专栏，按 01~24 顺序排列直至全部更新完 */
export async function runSolarTermWorkflow(options: WorkflowOptions = {}): Promise<WorkflowJobResult> {
  const dateStr = options.date || getBeijingDateString();
  const progress = await getSolarSeriesProgress(dateStr);

  if (progress.completed && !options.force && !options.termOrder) {
    return {
      job: 'solar-term',
      status: 'completed',
      message: '「二十四节气」专栏已圆满收录全部 24 / 24 篇节气，自动进入完结状态！',
      meta: { publishedCount: 24, totalCount: 24 },
    };
  }

  let targetTerm: SolarTermSpec | undefined;

  if (typeof options.termOrder === 'number' && options.termOrder >= 1 && options.termOrder <= 24) {
    targetTerm = SOLAR_TERMS.find((t) => t.order === options.termOrder);
  } else if (progress.todayTerm) {
    targetTerm = SOLAR_TERMS.find((t) => t.order === progress.todayTerm!.order);
  } else if (progress.currentTerm.daysSince <= 2) {
    // 2 天宽限期：防止定时任务偶发延迟导致漏发刚到的节气
    const currentItem = progress.items.find((i) => i.order === progress.currentTerm.order);
    if (!currentItem?.published) {
      targetTerm = SOLAR_TERMS.find((t) => t.order === progress.currentTerm.order);
    }
  }

  if (!targetTerm) {
    return {
      job: 'solar-term',
      status: 'skipped',
      message: `今天（${dateStr}）不是新节气交节日；当前处于「${progress.currentTerm.name}」，下一个节气「${progress.nextTerm.name}」将于 ${progress.nextTerm.date} 到来（还有 ${progress.nextTerm.daysUntil} 天）。`,
      meta: {
        publishedCount: progress.publishedCount,
        totalCount: 24,
        nextTerm: progress.nextTerm,
      },
    };
  }

  const existingEntry = progress.items.find((i) => i.order === targetTerm!.order)?.published;
  if (existingEntry && !options.force) {
    return {
      job: 'solar-term',
      status: 'skipped',
      message: `第 ${String(targetTerm.order).padStart(2, '0')} 节气「${targetTerm.name}」已在专栏中（${existingEntry.title}），自动跳过防重复。`,
      slug: existingEntry.id,
      title: existingEntry.title,
      url: existingEntry.url,
      meta: { order: targetTerm.order, publishedCount: progress.publishedCount },
    };
  }

  let title = targetTerm.headline;
  let description = targetTerm.summary;
  let body = composeSolarTermMarkdown(targetTerm, dateStr);
  let editorMode: 'ai' | 'template' = 'template';

  const aiDraft = await callEditorialLlm(
    `你是“大肥鱼（DaFeiyu.World 异世界档案馆馆长）”。请依据提供的节气底稿，润色并扩展成一篇文采斐然、温暖治愈、带有文化厚度的二十四节气专栏长文（Markdown）。
严格要求：
1. 第一行：TITLE: <优美的节气文章标题，必须包含“${targetTerm.name}”二字>
2. 第二行：DESC: <80-120字精炼导语>
3. 第三行：---
4. 正文保留引诗、天时三候、传统民俗、时令美食、顺时养生、以及文末温馨的“大肥鱼的节气手记”。不得篡改三候与诗词归属。`,
    `今日北京时间：${dateStr}\n节气顺序：第 ${String(targetTerm.order).padStart(2, '0')} / 24 节气\n\n参考底稿：\n${body}`
  );

  if (aiDraft?.body) {
    editorMode = 'ai';
    if (aiDraft.title && aiDraft.title.includes(targetTerm.name)) {
      title = aiDraft.title.slice(0, 100);
    }
    if (aiDraft.description) {
      description = aiDraft.description.slice(0, 260);
    }
    body = aiDraft.body;
  }

  const slug = existingEntry?.id || targetTerm.slug;
  const coverPrompt = buildSolarTermCoverPrompt(targetTerm);
  const coverImage = buildSolarTermCoverUrl(targetTerm);
  const record: DynamicPostRecord = {
    id: slug,
    title,
    description,
    body,
    pubDate: new Date().toISOString(),
    updatedDate: existingEntry ? new Date().toISOString() : undefined,
    coverImage,
    tags: ['节气', '传统文化', targetTerm.name],
    series: SOLAR_SERIES_NAME,
    seriesOrder: targetTerm.order,
    draft: false,
    author: '大肥鱼',
    deleted: false,
  };

  if (!options.dryRun) {
    await getPostsStore().upsert(record);
  }

  const nextCount = existingEntry ? progress.publishedCount : progress.publishedCount + 1;

  return {
    job: 'solar-term',
    status: existingEntry ? 'updated' : 'published',
    message: options.dryRun
      ? `演练模式：已生成第 ${String(targetTerm.order).padStart(2, '0')} 节气「${targetTerm.name}」（未写入存储）`
      : `已按序更新第 ${String(targetTerm.order).padStart(2, '0')} / 24 节气「${targetTerm.name}」至「${SOLAR_SERIES_NAME}」专栏（进度 ${nextCount}/24）`,
    slug: record.id,
    title: record.title,
    url: `/blog/${encodeURIComponent(record.id)}/`,
    coverPrompt,
    editorMode,
    meta: {
      order: targetTerm.order,
      termName: targetTerm.name,
      publishedCount: nextCount,
      totalCount: 24,
      dryRun: Boolean(options.dryRun),
    },
  };
}

/** 统一执行发布工作流并写入运行日志 */
export async function executePublishWorkflow(
  job: 'all' | 'daily-hot' | 'solar-term',
  options: WorkflowOptions = {}
) {
  const startedAt = Date.now();
  const dateStr = options.date || getBeijingDateString();
  const results: WorkflowJobResult[] = [];

  if (job === 'all' || job === 'daily-hot') {
    results.push(await runDailyHotWorkflow({ ...options, date: dateStr }));
  }
  if (job === 'all' || job === 'solar-term') {
    results.push(await runSolarTermWorkflow({ ...options, date: dateStr }));
  }

  const publishedSlugs = results
    .filter((r) => (r.status === 'published' || r.status === 'updated') && r.slug)
    .map((r) => r.slug!);
  const hasError = results.some((r) => r.status === 'error');
  const hasPublished = publishedSlugs.length > 0;

  const overallStatus: WorkflowRunRecord['status'] = hasError
    ? hasPublished
      ? 'partial'
      : 'error'
    : hasPublished
    ? 'ok'
    : 'skipped';

  const summary = results.map((r) => r.message).join('；');
  const runRecord: WorkflowRunRecord = {
    id: `wf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    date: dateStr,
    trigger: options.trigger || 'manual',
    job,
    status: overallStatus,
    summary,
    durationMs: Date.now() - startedAt,
    publishedSlugs,
    details: { results },
  };

  if (!options.dryRun) {
    await getWorkflowStore()
      .record(runRecord)
      .catch(() => null);
  }

  return {
    ok: !hasError || hasPublished,
    run: runRecord,
    results,
  };
}
