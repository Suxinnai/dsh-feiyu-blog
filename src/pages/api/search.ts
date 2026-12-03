import type { APIRoute } from 'astro';
import { getPublishedPosts } from '../../lib/posts';
import { getMergedAnimeList } from '../../lib/anime-store';
import { getDafeiyuStore, SEED_FEED } from '../../lib/dafeiyu-store';
import { getMergedRoadmaps } from '../../lib/roadmap-store';

export const prerender = false;

export interface SearchItem {
  id: string;
  type: 'post' | 'anime' | 'comic' | 'diary' | 'travel' | 'roadmap' | 'page';
  title: string;
  subtitle: string;
  keywords: string;
  url: string;
  badge?: string;
}

const STATIC_PAGES: SearchItem[] = [
  { id: 'page-home', type: 'page', title: '首页 · Suxinnai.World', subtitle: '数字异世界概览与大肥鱼实时灵动岛', keywords: 'home 首页 灵动岛', url: '/', badge: '页面' },
  { id: 'page-blog', type: 'page', title: '冒险日志 · 全部文章', subtitle: '技术、设计与生活深度文章列表', keywords: 'blog 文章 博客', url: '/blog', badge: '页面' },
  { id: 'page-dafeiyu', type: 'page', title: '大肥鱼日常 & 每日漫画', subtitle: 'NAS 实时情绪光谱、每日四格漫画、云旅行与值班日记', keywords: 'dafeiyu 大肥鱼 漫画 日记', url: '/dafeiyu', badge: '页面' },
  { id: 'page-travel', type: 'page', title: '大肥鱼 · 云旅行足迹与游记', subtitle: '同步自飞牛 NAS dsh-feiyu-cloud 插件的旅途动态', keywords: 'travel 云旅行 游记 旅游', url: '/dafeiyu?tab=travel', badge: '云旅行' },
  { id: 'page-anime', type: 'page', title: '追番画册', subtitle: '二次元追番记录、评分与观看进度', keywords: 'anime 追番 动漫', url: '/anime', badge: '页面' },
  { id: 'page-guestbook', type: 'page', title: '异世界留言酒馆', subtitle: '给 Suxinnai 和大肥鱼留言，大肥鱼会偷偷巡逻回复哦', keywords: 'guestbook 留言 评论 酒馆', url: '/guestbook', badge: '页面' },
  { id: 'page-series', type: 'page', title: '专栏连载', subtitle: '体系化的系列文章合集', keywords: 'series 专栏 连载', url: '/series', badge: '页面' },
  { id: 'page-learning', type: 'page', title: '学习路线图', subtitle: 'AI Coding 与全栈技能树进度', keywords: 'learning roadmap 学习 路线', url: '/learning', badge: '页面' },
  { id: 'page-about', type: 'page', title: '角色档案 · 关于 Suxinnai', subtitle: '属性雷达、装备清单与社交链接', keywords: 'about 关于 档案', url: '/about', badge: '页面' },
  { id: 'page-admin', type: 'page', title: '轻运维控制台 (/admin)', subtitle: '主人应急管理后台（文章 / 留言 / 追番 / NAS 心跳）', keywords: 'admin 后台 管理', url: '/admin', badge: '后台' },
];

export const GET: APIRoute = async () => {
  try {
    const [posts, anime, feed, roadmaps] = await Promise.all([
      getPublishedPosts().catch(() => []),
      getMergedAnimeList().catch(() => []),
      getDafeiyuStore().get().catch(() => SEED_FEED),
      getMergedRoadmaps().catch(() => []),
    ]);

    const items: SearchItem[] = [...STATIC_PAGES];

    for (const p of posts) {
      items.push({
        id: `post-${p.id}`,
        type: 'post',
        title: p.data.title,
        subtitle: p.data.description,
        keywords: `${p.data.tags.join(' ')} ${p.data.series || ''} ${p.id}`,
        url: `/blog/${encodeURIComponent(p.id)}/`,
        badge: p.data.tags[0] ? `#${p.data.tags[0]}` : '文章',
      });
    }

    for (const a of anime) {
      items.push({
        id: `anime-${a.id}`,
        type: 'anime',
        title: a.title,
        subtitle: `${a.studio} · ${a.year} · ★${a.rating} (${a.progress}/${a.totalEpisodes} 集)`,
        keywords: `${a.genre.join(' ')} ${a.studio} ${a.description}`,
        url: '/anime',
        badge: a.status === 'watching' ? '追番中' : a.status === 'completed' ? '已看完' : '想看',
      });
    }

    if (feed.travel) {
      items.push({
        id: 'feiyu-travel-active',
        type: 'travel',
        title: `云旅行 · ${feed.travel.destination}`,
        subtitle: feed.travel.why || `已完成 ${feed.travel.completedDays}/${feed.travel.plannedDays} 天`,
        keywords: `${feed.travel.destination} ${feed.travel.mood} 云旅行 游记`,
        url: '/dafeiyu?tab=travel',
        badge: feed.travel.traveling ? '旅途中' : '游记',
      });
    }

    for (const c of (feed.comics || []).slice(0, 12)) {
      items.push({
        id: `comic-${c.day}`,
        type: 'comic',
        title: c.title,
        subtitle: `${c.day} · ${c.summary}`,
        keywords: `${c.day} ${c.cast.join(' ')} 漫画`,
        url: '/dafeiyu?tab=comics',
        badge: '漫画',
      });
    }

    for (const d of (feed.diaries || []).slice(0, 14)) {
      items.push({
        id: `diary-${d.day}`,
        type: 'diary',
        title: `${d.day} · ${d.title}`,
        subtitle: d.excerpt,
        keywords: `${d.day} ${d.title} 日记`,
        url: '/dafeiyu?tab=diaries',
        badge: '日记',
      });
    }

    for (const r of roadmaps) {
      items.push({
        id: `roadmap-${r.id}`,
        type: 'roadmap',
        title: r.title,
        subtitle: r.description,
        keywords: `${r.id} 路线图 学习`,
        url: `/learning/${encodeURIComponent(r.id)}`,
        badge: '路线图',
      });
    }

    return new Response(JSON.stringify({ total: items.length, items }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    console.error('[api/search GET]', error);
    return new Response(JSON.stringify({ total: STATIC_PAGES.length, items: STATIC_PAGES }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
