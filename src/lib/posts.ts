import { getCollection, type CollectionEntry } from 'astro:content';
import { getPostsStore, sanitizePostSlug, type DynamicPostRecord } from './posts-store';

export type StaticBlogPost = CollectionEntry<'blog'>;

export interface BlogPostData {
  title: string;
  description: string;
  pubDate: Date;
  updatedDate?: Date;
  coverImage: string;
  tags: string[];
  series?: string;
  seriesOrder?: number;
  draft: boolean;
  author?: 'Suxinnai' | '大肥鱼';
}

export interface BlogPost {
  id: string;
  body: string;
  data: BlogPostData;
  source: 'static' | 'dynamic' | 'override';
  staticEntry?: StaticBlogPost;
}

const DEFAULT_COVER = '/images/cover-1.jpg';

function toUnifiedStatic(entry: StaticBlogPost): BlogPost {
  return {
    id: entry.id,
    body: entry.body || '',
    data: {
      title: entry.data.title,
      description: entry.data.description,
      pubDate: entry.data.pubDate,
      updatedDate: entry.data.updatedDate,
      coverImage: entry.data.coverImage || DEFAULT_COVER,
      tags: entry.data.tags || [],
      series: entry.data.series,
      seriesOrder: entry.data.seriesOrder,
      draft: Boolean(entry.data.draft),
      author: 'Suxinnai',
    },
    source: 'static',
    staticEntry: entry,
  };
}

function toUnifiedDynamic(rec: DynamicPostRecord, hasStatic: boolean): BlogPost {
  return {
    id: rec.id,
    body: rec.body || '',
    data: {
      title: rec.title,
      description: rec.description,
      pubDate: new Date(rec.pubDate || Date.now()),
      updatedDate: rec.updatedDate ? new Date(rec.updatedDate) : undefined,
      coverImage: rec.coverImage || DEFAULT_COVER,
      tags: Array.isArray(rec.tags) ? rec.tags : [],
      series: rec.series || undefined,
      seriesOrder: typeof rec.seriesOrder === 'number' ? rec.seriesOrder : undefined,
      draft: Boolean(rec.draft),
      author: rec.author || 'Suxinnai',
    },
    source: hasStatic ? 'override' : 'dynamic',
  };
}

/** 合并静态内容集合与 Redis 动态/编辑文章（同 slug 时动态版本覆盖静态版本） */
export async function getAllPosts(options?: { includeDrafts?: boolean }): Promise<BlogPost[]> {
  const includeDrafts = Boolean(options?.includeDrafts);
  const [staticEntries, dynamicRecords] = await Promise.all([
    getCollection('blog'),
    getPostsStore()
      .list()
      .catch(() => [] as DynamicPostRecord[]),
  ]);

  const staticIds = new Set(staticEntries.map((e) => e.id));
  const map = new Map<string, BlogPost>();

  for (const entry of staticEntries) {
    map.set(entry.id, toUnifiedStatic(entry));
  }

  for (const rec of dynamicRecords) {
    if (!rec?.id) continue;
    if (rec.deleted) {
      map.delete(rec.id);
      continue;
    }
    const existing = map.get(rec.id);
    const merged = toUnifiedDynamic(rec, staticIds.has(rec.id));
    // 如果编辑覆盖时保留原静态文章的封面/日期兜底
    if (existing && !rec.coverImage) {
      merged.data.coverImage = existing.data.coverImage;
    }
    map.set(rec.id, merged);
  }

  const all = Array.from(map.values()).filter((p) => includeDrafts || !p.data.draft);
  return all.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

/** 获取所有已发布文章（自动过滤 draft: true），默认按发布日期倒序 */
export async function getPublishedPosts(): Promise<BlogPost[]> {
  return getAllPosts({ includeDrafts: false });
}

/** 按 slug 查找文章（支持中文 URL 解码与标准化） */
export async function getPostBySlug(rawSlug: string, includeDrafts = false): Promise<BlogPost | null> {
  const decoded = decodeURIComponent(rawSlug).replace(/^\/+|\/+$/g, '');
  const normalized = sanitizePostSlug(decoded);
  const posts = await getAllPosts({ includeDrafts });
  return (
    posts.find((p) => p.id === decoded || p.id === rawSlug || p.id === normalized) || null
  );
}

/** 获取文章阅读时长（区分中文字符与英文单词） */
export function getReadingStats(body: string = '') {
  const cleaned = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_\-\[\]()!]/g, ' ');

  const chineseChars = (cleaned.match(/[\u4e00-\u9fa5]/g) || []).length;
  const englishWords = (cleaned.match(/[A-Za-z0-9]+/g) || []).length;
  const totalWords = chineseChars + englishWords;
  const minutes = Math.max(1, Math.ceil(chineseChars / 320 + englishWords / 200));

  return { totalWords, minutes };
}

/** 格式化中文日期 */
export function formatDateCN(date: Date): string {
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
