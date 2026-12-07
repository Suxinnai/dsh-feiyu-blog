import React, { useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  FileText,
  Flame,
  KeyRound,
  Layers,
  LogOut,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Tv,
  Workflow,
} from 'lucide-react';
import type { CommentItem } from '../lib/comments-store';
import type { AnimeEntry } from '../data/anime';

const SESSION_KEY = 'suxinnai_admin_secret_v1';

interface PostSummary {
  id: string;
  title: string;
  description: string;
  tags: string[];
  series?: string;
  draft?: boolean;
  source: 'static' | 'dynamic';
  pubDate: string;
}

interface RoadmapSummary {
  id: string;
  title: string;
  isActive: boolean;
  completed: number;
  total: number;
  percent: number;
  sections: Array<{
    title: string;
    items: Array<{ id: string; text: string; completed: boolean }>;
  }>;
}

export default function AdminDashboard() {
  const [secret, setSecret] = useState('');
  const [inputSecret, setInputSecret] = useState('');
  const [authed, setAuthed] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'workflows' | 'comments' | 'posts' | 'anime' | 'roadmaps'>('overview');
  const [loading, setLoading] = useState(false);

  // Data slices
  const [statusData, setStatusData] = useState<any>(null);
  const [feedData, setFeedData] = useState<any>(null);
  const [engageData, setEngageData] = useState<any>(null);
  const [workflowData, setWorkflowData] = useState<any>(null);
  const [trendPreview, setTrendPreview] = useState<any>(null);
  const [runningWorkflow, setRunningWorkflow] = useState<string | null>(null);
  const [workflowForce, setWorkflowForce] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [anime, setAnime] = useState<AnimeEntry[]>([]);
  const [roadmaps, setRoadmaps] = useState<RoadmapSummary[]>([]);

  // Reply inline state
  const [replyTarget, setReplyTarget] = useState<CommentItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyAsMaster, setReplyAsMaster] = useState(true);

  // Post editor state
  const [editSlug, setEditSlug] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editSeries, setEditSeries] = useState('');
  const [editBody, setEditBody] = useState('');
  const [savingPost, setSavingPost] = useState(false);

  // New anime quick form
  const [newAnimeTitle, setNewAnimeTitle] = useState('');
  const [newAnimeTotal, setNewAnimeTotal] = useState('12');
  const [newAnimeRating, setNewAnimeRating] = useState('9.0');

  const apiFetch = (url: string, init: RequestInit = {}, overrideSecret?: string) => {
    const token = overrideSecret ?? secret;
    return fetch(url, {
      ...init,
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  };

  const loadAll = async (token: string) => {
    setLoading(true);
    try {
      const [stRes, fdRes, egRes, wfRes, cmtRes, pendRes, postRes, aniRes, rmRes] = await Promise.all([
        fetch('/api/status/get', { cache: 'no-store' }),
        fetch('/api/dafeiyu/feed', { cache: 'no-store' }),
        fetch('/api/engage?slug=dafeiyu', { cache: 'no-store' }),
        apiFetch('/api/workflows/publish', {}, token),
        apiFetch('/api/comments?all=1&limit=40', {}, token),
        apiFetch('/api/comments?pending=1&limit=20', {}, token),
        apiFetch('/api/posts?includeDrafts=1', {}, token),
        fetch('/api/anime', { cache: 'no-store' }),
        fetch('/api/roadmaps', { cache: 'no-store' }),
      ]);

      if (cmtRes.status === 401) {
        setAuthed(false);
        setAuthError('密钥校验失败，请检查 STATUS_SECRET');
        sessionStorage.removeItem(SESSION_KEY);
        return false;
      }

      if (stRes.ok) setStatusData(await stRes.json());
      if (fdRes.ok) setFeedData((await fdRes.json()).feed);
      if (egRes.ok) setEngageData(await egRes.json());
      if (wfRes.ok) setWorkflowData(await wfRes.json());
      if (cmtRes.ok) setComments((await cmtRes.json()).comments || []);
      if (pendRes.ok) setPendingCount((await pendRes.json()).total || 0);
      if (postRes.ok) setPosts((await postRes.json()).posts || []);
      if (aniRes.ok) setAnime((await aniRes.json()).anime || []);
      if (rmRes.ok) setRoadmaps((await rmRes.json()).roadmaps || []);

      setAuthed(true);
      setAuthError(null);
      return true;
    } catch {
      setAuthError('加载后台数据失败，请稍后重试');
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        setSecret(saved);
        loadAll(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleLogin = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = inputSecret.trim();
    if (!trimmed) {
      setAuthError('请输入 STATUS_SECRET');
      return;
    }
    const ok = await loadAll(trimmed);
    if (ok) {
      setSecret(trimmed);
      sessionStorage.setItem(SESSION_KEY, trimmed);
      setInputSecret('');
      window.showSakugaToast?.('管理员鉴权通过！');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setSecret('');
    setAuthed(false);
  };

  const handleDeleteComment = async (c: CommentItem) => {
    const res = await apiFetch('/api/comments', {
      method: 'POST',
      body: JSON.stringify({ action: 'delete', slug: c.slug, id: c.id }),
    });
    if (res.ok) {
      setComments((prev) => prev.filter((item) => item.id !== c.id && item.parentId !== c.id));
      window.showSakugaToast?.('已删除该留言');
    }
  };

  const handleSendReply = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!replyTarget || !replyText.trim()) return;
    const res = await apiFetch('/api/comments', {
      method: 'POST',
      body: JSON.stringify({
        action: 'bot_reply',
        slug: replyTarget.slug,
        parentId: replyTarget.parentId || replyTarget.id,
        content: replyText.trim(),
        asMaster: replyAsMaster,
        force: true,
        autoLike: true,
      }),
    });
    if (res.ok) {
      setReplyTarget(null);
      setReplyText('');
      window.showSakugaToast?.('回复成功！');
      loadAll(secret);
    }
  };

  const handleLoadPostForEdit = async (slug: string) => {
    const res = await apiFetch(`/api/posts?slug=${encodeURIComponent(slug)}&includeDrafts=1`);
    if (!res.ok) return;
    const { post } = await res.json();
    if (!post) return;
    setEditSlug(post.id);
    setEditTitle(post.title);
    setEditDesc(post.description || '');
    setEditTags((post.tags || []).join(', '));
    setEditSeries(post.series || '');
    setEditBody(post.body || '');
    window.showSakugaToast?.(`已载入《${post.title}》`);
  };

  const handleSavePost = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editTitle.trim() || !editBody.trim()) {
      window.showSakugaToast?.('标题和正文不能为空');
      return;
    }
    setSavingPost(true);
    try {
      const tags = editTags
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const isEdit = posts.some((p) => p.id === editSlug.trim());
      const res = await apiFetch('/api/posts', {
        method: 'POST',
        body: JSON.stringify({
          action: isEdit ? 'edit' : 'publish',
          slug: editSlug.trim() || undefined,
          title: editTitle.trim(),
          description: editDesc.trim() || undefined,
          tags,
          series: editSeries.trim() || undefined,
          body: editBody,
          author: 'Suxinnai',
        }),
      });
      if (res.ok) {
        window.showSakugaToast?.(isEdit ? '文章已更新！' : '新文章已上线！');
        loadAll(secret);
      } else {
        const d = await res.json();
        window.showSakugaToast?.(d.error || '保存失败');
      }
    } finally {
      setSavingPost(false);
    }
  };

  const handleDeletePost = async (slug: string) => {
    const res = await apiFetch('/api/posts', {
      method: 'POST',
      body: JSON.stringify({ action: 'delete', slug }),
    });
    if (res.ok) {
      window.showSakugaToast?.(`已删除文章 ${slug}`);
      loadAll(secret);
    }
  };

  const handleBumpAnime = async (entry: AnimeEntry, delta: number) => {
    const res = await apiFetch('/api/anime', {
      method: 'POST',
      body: JSON.stringify({ action: 'bump_progress', id: entry.id, delta }),
    });
    if (res.ok) {
      window.showSakugaToast?.(`《${entry.title}》进度已更新`);
      loadAll(secret);
    }
  };

  const handleAddAnime = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newAnimeTitle.trim()) return;
    const res = await apiFetch('/api/anime', {
      method: 'POST',
      body: JSON.stringify({
        action: 'upsert',
        title: newAnimeTitle.trim(),
        totalEpisodes: Number(newAnimeTotal) || 12,
        rating: Number(newAnimeRating) || 9.0,
        status: 'watching',
        progress: 1,
      }),
    });
    if (res.ok) {
      setNewAnimeTitle('');
      window.showSakugaToast?.('新番剧已加入追番画册！');
      loadAll(secret);
    }
  };

  const handleToggleRoadmap = async (roadmapId: string, itemId: string, completed: boolean) => {
    const res = await apiFetch('/api/roadmaps', {
      method: 'POST',
      body: JSON.stringify({ action: 'toggle_item', roadmapId, itemId, completed: !completed }),
    });
    if (res.ok) {
      window.showSakugaToast?.('路线图任务已同步！');
      loadAll(secret);
    }
  };

  const handleRunWorkflow = async (
    job: 'all' | 'daily-hot' | 'solar-term',
    extra: { termOrder?: number; force?: boolean } = {}
  ) => {
    const key = extra.termOrder ? `solar-${extra.termOrder}` : job;
    setRunningWorkflow(key);
    try {
      const res = await apiFetch('/api/workflows/publish', {
        method: 'POST',
        body: JSON.stringify({
          job,
          force: extra.force ?? workflowForce,
          termOrder: extra.termOrder,
          trigger: 'manual',
        }),
      });
      const data = await res.json();
      if (res.ok && data?.run?.summary) {
        window.showSakugaToast?.(data.run.summary.slice(0, 72));
        await loadAll(secret);
      } else {
        window.showSakugaToast?.(data?.error || '工作流执行失败');
      }
    } catch {
      window.showSakugaToast?.('工作流请求超时或网络异常');
    } finally {
      setRunningWorkflow(null);
    }
  };

  const handlePreviewTrends = async () => {
    setRunningWorkflow('preview');
    try {
      const res = await apiFetch('/api/workflows/publish?preview=trends');
      const data = await res.json();
      if (res.ok && data?.trends) {
        setTrendPreview(data.trends);
        window.showSakugaToast?.(`已实时抓取 ${data.trends.items?.length || 0} 条网络热点！`);
      } else {
        window.showSakugaToast?.('抓取实时热点失败');
      }
    } finally {
      setRunningWorkflow(null);
    }
  };

  if (!authed) {
    return (
      <div className="max-w-md mx-auto card-sk-ink p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--sk-pri)]/14 text-[var(--sk-pri)] flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-display font-bold text-[var(--sk-ink)]">后台密钥验证</h2>
            <p className="text-xs text-[var(--sk-dim)]">密钥仅缓存在当前浏览器标签页会话</p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <input
            type="password"
            value={inputSecret}
            onChange={(e) => setInputSecret(e.target.value)}
            placeholder="输入 STATUS_SECRET..."
            autoComplete="current-password"
            className="w-full px-4 py-2.5 rounded-xl bg-[var(--sk-card-muted)] border border-[var(--sk-border-subtle)] text-sm text-[var(--sk-ink)] focus:outline-none focus:border-[var(--sk-pri)]"
          />
          {authError && <p className="text-xs font-semibold text-[var(--sk-acc)]">{authError}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[var(--sk-ink)] text-[var(--sk-card)] font-bold text-sm hover:bg-[var(--sk-pri)] transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? '正在验证...' : '进入轻运维控制台'}
          </button>
        </form>
      </div>
    );
  }

  const feiyu = statusData?.feiyu;
  const lastSyncMin = feiyu?.updatedAt
    ? Math.max(0, Math.round((Date.now() - feiyu.updatedAt) / 60_000))
    : null;

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['overview', '系统心跳', Activity],
              ['workflows', '发布工作流', Workflow],
              ['comments', `留言 (${comments.length})`, MessageSquare],
              ['posts', `文章 (${posts.length})`, FileText],
              ['anime', `追番 (${anime.length})`, Tv],
              ['roadmaps', '学习路线', Layers],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                tab === id
                  ? 'bg-[var(--sk-ink)] text-[var(--sk-card)] border-[var(--sk-ink)]'
                  : 'bg-[var(--sk-card)] text-[var(--sk-dim)] border-[var(--sk-border-subtle)] hover:text-[var(--sk-ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadAll(secret)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--sk-card)] border border-[var(--sk-border-subtle)] text-xs font-bold text-[var(--sk-ink)] hover:border-[var(--sk-pri)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--sk-card-muted)] text-xs font-bold text-[var(--sk-dim)] hover:text-[var(--sk-acc)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            退出
          </button>
        </div>
      </div>

      {/* Tab 1: Overview */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-sk p-5 space-y-1.5">
            <div className="text-xs font-mono text-[var(--sk-dim)]">大肥鱼 DSH 实时状态</div>
            <div className="text-lg font-bold text-[var(--sk-ink)] truncate">
              {feiyu?.activity || '离线'}
            </div>
            <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
              {lastSyncMin !== null ? `${lastSyncMin} 分钟前同步 · 心情 ${feiyu?.moodScore ?? '—'}` : '暂无心跳'}
            </div>
          </div>

          <div className="card-sk p-5 space-y-1.5">
            <div className="text-xs font-mono text-[var(--sk-dim)]">大肥鱼归档同步</div>
            <div className="text-lg font-bold text-[var(--sk-ink)]">
              {feedData?.comics?.length || 0} 漫画 · {feedData?.diaries?.length || 0} 日记
            </div>
            <div className="text-xs text-[var(--sk-dim)] truncate">
              云旅行：{feedData?.travel?.destination || '未同步'}
            </div>
          </div>

          <div className="card-sk p-5 space-y-1.5">
            <div className="text-xs font-mono text-[var(--sk-dim)]">待回复冒险者留言</div>
            <div className="text-2xl font-mono font-black text-[var(--sk-acc)]">{pendingCount}</div>
            <div className="text-xs text-[var(--sk-dim)]">大肥鱼会自动巡逻点赞回复</div>
          </div>

          <div className="card-sk p-5 space-y-1.5">
            <div className="text-xs font-mono text-[var(--sk-dim)]">全站投喂白米饭</div>
            <div className="text-2xl font-mono font-black text-[var(--sk-pri)]">
              🍚 {engageData?.globalRice ?? 0}
            </div>
            <div className="text-xs text-[var(--sk-dim)]">文章总数：{posts.length} 篇</div>
          </div>
        </div>
      )}

      {/* Tab 1.5: Publish Workflows */}
      {tab === 'workflows' && (
        <div className="space-y-6">
          {/* Action Deck */}
          <div className="card-sk p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-display font-bold text-[var(--sk-ink)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--sk-acc)]" />
                  自动发布文章工作流
                </h3>
                <p className="text-xs text-[var(--sk-dim)] mt-0.5">
                  每日自动抓取多源全网热点编辑成文 + 按北京时间自动更新二十四节气专栏（立春 01 → 大寒 24）
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-[var(--sk-card-muted)] border border-[var(--sk-border-subtle)] text-[var(--sk-pri)] self-start">
                {workflowData?.llmConfigured ? '✨ AI 深度改写已就绪' : '📝 结构化模板编辑模式'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={Boolean(runningWorkflow)}
                onClick={() => handleRunWorkflow('all')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#6c63ec] to-[#ff5fa8] text-white text-xs font-bold shadow-sm hover:opacity-95 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                {runningWorkflow === 'all' ? '正在执行全部...' : '一键运行完整工作流'}
              </button>
              <button
                type="button"
                disabled={Boolean(runningWorkflow)}
                onClick={() => handleRunWorkflow('daily-hot')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] border border-[var(--sk-pri)]/30 text-[var(--sk-pri)] text-xs font-bold hover:bg-[var(--sk-pri)]/10 cursor-pointer disabled:opacity-50"
              >
                <Flame className="w-3.5 h-3.5 text-[var(--sk-acc)]" />
                {runningWorkflow === 'daily-hot' ? '抓取发布中...' : '抓取今日热点并发布'}
              </button>
              <button
                type="button"
                disabled={Boolean(runningWorkflow)}
                onClick={() => handleRunWorkflow('solar-term')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] border border-[var(--sk-border-subtle)] text-[var(--sk-ink)] text-xs font-bold hover:border-[var(--sk-pri)] cursor-pointer disabled:opacity-50"
              >
                <Calendar className="w-3.5 h-3.5 text-[var(--sk-pri)]" />
                {runningWorkflow === 'solar-term' ? '检测节气中...' : '按今日节气检测更新'}
              </button>
              <button
                type="button"
                disabled={Boolean(runningWorkflow)}
                onClick={handlePreviewTrends}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--sk-card)] border border-[var(--sk-border-subtle)] text-[var(--sk-dim)] text-xs font-bold hover:text-[var(--sk-ink)] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${runningWorkflow === 'preview' ? 'animate-spin' : ''}`} />
                预览实时热点源
              </button>

              <label className="inline-flex items-center gap-1.5 text-xs text-[var(--sk-dim)] ml-auto cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={workflowForce}
                  onChange={(e) => setWorkflowForce(e.target.checked)}
                />
                <span>强制覆盖已有文章</span>
              </label>
            </div>
          </div>

          {/* Live Trends Preview */}
          {trendPreview?.items?.length > 0 && (
            <div className="card-sk p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[var(--sk-ink)]">
                  实时热点采集预览（共 {trendPreview.items.length} 条）
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(trendPreview.sources || []).map((s: any) => (
                    <span
                      key={s.name}
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold ${
                        s.ok
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/12 text-rose-600'
                      }`}
                    >
                      {s.name} {s.ok ? `(${s.count})` : '✗'}
                    </span>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {trendPreview.items.slice(0, 12).map((it: any, idx: number) => (
                  <a
                    key={`${it.source}-${idx}`}
                    href={it.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2.5 rounded-xl bg-[var(--sk-card-muted)]/60 hover:bg-[var(--sk-card-muted)] border border-transparent hover:border-[var(--sk-pri)]/30 transition-colors flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--sk-ink)] truncate">{it.title}</div>
                      <div className="text-[10.5px] font-mono text-[var(--sk-dim)] mt-0.5">
                        {it.source}{it.heat ? ` · ${it.heat}` : ''}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* 24 Solar Terms Control Grid */}
          {workflowData?.solar && (
            <div className="card-sk p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[var(--sk-ink)]">
                    二十四节气专栏进度（{workflowData.solar.publishedCount} / 24）
                  </h4>
                  <p className="text-xs text-[var(--sk-dim)] mt-0.5">
                    北京时间 {workflowData.solar.date} · 当前节气：{workflowData.solar.currentTerm?.name} · 下一节气：{workflowData.solar.nextTerm?.name}（{workflowData.solar.nextTerm?.date}，还有 {workflowData.solar.nextTerm?.daysUntil} 天）
                  </p>
                </div>
                <a
                  href="/series/%E4%BA%8C%E5%8D%81%E5%9B%9B%E8%8A%82%E6%B0%94"
                  className="text-xs font-bold text-[var(--sk-pri)] hover:underline"
                >
                  查看节气专栏 ↗
                </a>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {(workflowData.solar.items || []).map((item: any) => {
                  const busy = runningWorkflow === `solar-${item.order}`;
                  return (
                    <div
                      key={item.order}
                      className={`p-2.5 rounded-xl border text-xs transition-all ${
                        item.published
                          ? 'bg-emerald-500/8 border-emerald-500/30'
                          : item.isCurrent
                          ? 'bg-[var(--sk-acc)]/8 border-[var(--sk-acc)]/45'
                          : 'bg-[var(--sk-card-muted)]/55 border-[var(--sk-border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-[var(--sk-dim)]">
                        <span>#{String(item.order).padStart(2, '0')}</span>
                        <span>{item.seasonLabel}</span>
                      </div>
                      <div className="font-bold text-[var(--sk-ink)] mt-0.5 flex items-center justify-between">
                        <span>{item.name}</span>
                        {item.published && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-1">
                        <span className="text-[10px] font-mono text-[var(--sk-dim)]">
                          {item.published ? '已发布' : item.nextDate.slice(5)}
                        </span>
                        {!item.published && (
                          <button
                            type="button"
                            disabled={Boolean(runningWorkflow)}
                            onClick={() => handleRunWorkflow('solar-term', { termOrder: item.order, force: true })}
                            className="text-[10px] font-bold text-[var(--sk-pri)] hover:underline cursor-pointer disabled:opacity-40"
                          >
                            {busy ? '...' : '提前发布'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Execution History */}
          <div className="card-sk p-5 space-y-3">
            <h4 className="text-sm font-bold text-[var(--sk-ink)]">最近执行记录</h4>
            {(workflowData?.runs || []).length === 0 ? (
              <p className="text-xs text-[var(--sk-dim)]">暂无执行日志，点击上方按钮即可立即实测一次。</p>
            ) : (
              <div className="space-y-2">
                {(workflowData.runs || []).map((run: any) => (
                  <div
                    key={run.id}
                    className="p-3 rounded-xl bg-[var(--sk-card-muted)]/60 border border-[var(--sk-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                        <span className="font-bold text-[var(--sk-ink)]">{run.date}</span>
                        <span className="px-1.5 py-0.5 rounded bg-[var(--sk-card)] text-[var(--sk-pri)]">{run.job}</span>
                        <span className="px-1.5 py-0.5 rounded bg-[var(--sk-card)] text-[var(--sk-dim)]">{run.trigger}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold ${
                            run.status === 'ok'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : run.status === 'skipped'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-500/15 text-rose-600'
                          }`}
                        >
                          {run.status}
                        </span>
                        <span className="text-[var(--sk-dim)]">{run.durationMs}ms</span>
                      </div>
                      <p className="text-xs text-[var(--sk-ink)]/85 mt-1 break-words">{run.summary}</p>
                    </div>
                    {Array.isArray(run.publishedSlugs) && run.publishedSlugs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 flex-shrink-0">
                        {run.publishedSlugs.map((slug: string) => (
                          <a
                            key={slug}
                            href={`/blog/${encodeURIComponent(slug)}/`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-[var(--sk-card)] border border-[var(--sk-pri)]/30 text-[11px] font-bold text-[var(--sk-pri)] hover:bg-[var(--sk-pri)] hover:text-white transition-colors"
                          >
                            查看文章 ↗
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Comments */}
      {tab === 'comments' && (
        <div className="space-y-4">
          {replyTarget && (
            <form onSubmit={handleSendReply} className="card-sk p-4 space-y-3 border-[var(--sk-pri)]">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>回复 {replyTarget.author}（{replyTarget.slug}）</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replyAsMaster}
                    onChange={(e) => setReplyAsMaster(e.target.checked)}
                  />
                  <span>以伙伴 Suxinnai 身份回复（取消则以大肥鱼）</span>
                </label>
              </div>
              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="输入回复内容..."
                className="w-full p-3 rounded-xl bg-[var(--sk-card-muted)] text-sm text-[var(--sk-ink)] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-[var(--sk-dim)] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--sk-pri)] text-white text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  发送并点赞
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {comments.map((c) => (
              <div
                key={c.id}
                className="card-sk p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[var(--sk-ink)]">{c.author}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--sk-card-muted)] font-mono text-[10.5px] text-[var(--sk-pri)]">
                      {c.slug}
                    </span>
                    {c.isAdmin && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--sk-acc)]/14 text-[var(--sk-acc)] font-bold text-[10px]">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--sk-ink)]/90 break-words">{c.content}</p>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setReplyTarget(c)}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--sk-card-muted)] text-xs font-bold text-[var(--sk-pri)] hover:bg-[var(--sk-pri)]/15 cursor-pointer"
                  >
                    回复
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteComment(c)}
                    className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                    title="删除留言"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Posts */}
      {tab === 'posts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--sk-ink)]">全站文章</h3>
              <button
                type="button"
                onClick={() => {
                  setEditSlug('');
                  setEditTitle('');
                  setEditDesc('');
                  setEditTags('');
                  setEditSeries('');
                  setEditBody('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sk-pri)]/12 text-xs font-bold text-[var(--sk-pri)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> 新文章
              </button>
            </div>
            {posts.map((p) => (
              <div key={p.id} className="card-sk p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--sk-ink)] truncate">{p.title}</div>
                  <div className="text-[11px] font-mono text-[var(--sk-dim)]">
                    {p.id} · {p.source}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLoadPostForEdit(p.id)}
                    className="px-2.5 py-1 rounded-lg bg-[var(--sk-card-muted)] text-xs font-bold text-[var(--sk-pri)] cursor-pointer"
                  >
                    编辑
                  </button>
                  {p.source === 'dynamic' && (
                    <button
                      type="button"
                      onClick={() => handleDeletePost(p.id)}
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSavePost} className="lg:col-span-7 card-sk p-5 space-y-3">
            <h3 className="text-sm font-bold text-[var(--sk-ink)]">Markdown 文章编辑器</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="文章标题 *"
                className="px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] text-sm text-[var(--sk-ink)] focus:outline-none"
              />
              <input
                type="text"
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
                placeholder="Slug（留空自动生成）"
                className="px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] text-sm font-mono text-[var(--sk-ink)] focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder="一句话简介"
              className="w-full px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] text-sm text-[var(--sk-ink)] focus:outline-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                placeholder="标签（逗号分隔，如 Astro, AI）"
                className="px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] text-sm text-[var(--sk-ink)] focus:outline-none"
              />
              <input
                type="text"
                value={editSeries}
                onChange={(e) => setEditSeries(e.target.value)}
                placeholder="专栏名（可选）"
                className="px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] text-sm text-[var(--sk-ink)] focus:outline-none"
              />
            </div>
            <textarea
              rows={11}
              value={editBody}
              onChange={(e) => setEditBody(e.target.value)}
              placeholder="输入 Markdown 正文..."
              className="w-full p-3.5 rounded-xl bg-[var(--sk-card-muted)] font-mono text-xs sm:text-sm text-[var(--sk-ink)] focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPost}
                className="px-5 py-2 rounded-xl bg-[var(--sk-ink)] text-[var(--sk-card)] text-xs font-bold hover:bg-[var(--sk-pri)] transition-colors cursor-pointer disabled:opacity-60"
              >
                {savingPost ? '发布中...' : '保存并上线'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 4: Anime */}
      {tab === 'anime' && (
        <div className="space-y-4">
          <form onSubmit={handleAddAnime} className="card-sk p-4 flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={newAnimeTitle}
              onChange={(e) => setNewAnimeTitle(e.target.value)}
              placeholder="新增追番片名..."
              className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] text-sm text-[var(--sk-ink)] focus:outline-none"
            />
            <input
              type="number"
              value={newAnimeTotal}
              onChange={(e) => setNewAnimeTotal(e.target.value)}
              placeholder="总集数"
              className="w-24 px-3 py-2 rounded-xl bg-[var(--sk-card-muted)] text-sm font-mono text-[var(--sk-ink)]"
            />
            <input
              type="number"
              step="0.1"
              value={newAnimeRating}
              onChange={(e) => setNewAnimeRating(e.target.value)}
              placeholder="评分"
              className="w-24 px-3 py-2 rounded-xl bg-[var(--sk-card-muted)] text-sm font-mono text-[var(--sk-ink)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[var(--sk-pri)] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> 添加追番
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {anime.map((a) => (
              <div key={a.id} className="card-sk p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--sk-ink)] truncate">{a.title}</div>
                  <div className="text-xs font-mono text-[var(--sk-dim)]">
                    {a.status} · {a.progress}/{a.totalEpisodes} 集 · ★{a.rating}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleBumpAnime(a, -1)}
                    className="w-7 h-7 rounded-lg bg-[var(--sk-card-muted)] text-xs font-bold text-[var(--sk-ink)] cursor-pointer"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBumpAnime(a, 1)}
                    className="px-2.5 h-7 rounded-lg bg-[var(--sk-pri)] text-white text-xs font-bold cursor-pointer"
                  >
                    +1 集
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Roadmaps */}
      {tab === 'roadmaps' && (
        <div className="space-y-5">
          {roadmaps.map((rm) => (
            <div key={rm.id} className="card-sk p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--sk-ink)]">{rm.title}</h3>
                <span className="text-xs font-mono font-bold text-[var(--sk-pri)]">
                  {rm.completed}/{rm.total} ({rm.percent}%)
                </span>
              </div>
              <div className="space-y-3">
                {rm.sections.map((sec) => (
                  <div key={sec.title} className="space-y-1.5">
                    <div className="text-xs font-bold text-[var(--sk-dim)]">{sec.title}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {sec.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleToggleRoadmap(rm.id, item.id, item.completed)}
                          className={`text-left px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                            item.completed
                              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                              : 'bg-[var(--sk-card-muted)]/60 border-transparent text-[var(--sk-ink)] hover:border-[var(--sk-pri)]'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 flex-shrink-0 ${
                              item.completed ? 'text-emerald-500' : 'text-[var(--sk-dim)] opacity-40'
                            }`}
                          />
                          <span className="truncate">{item.text}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
