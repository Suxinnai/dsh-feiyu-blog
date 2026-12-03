import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Compass,
  Flame,
  Heart,
  ImagePlus,
  Lightbulb,
  MessageCircle,
  PencilLine,
  Reply,
  ShieldCheck,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import type { CommentItem } from '../lib/comments-store';
import type { SakugaButtonElement } from '../types/sakuga';
import AvatarView from './AvatarView';
import {
  AVATAR_PRESETS,
  GUEST_PROFILE_EVENT,
  getGuestProfile,
  openGuestLoginModal,
  saveGuestProfile,
  type GuestProfile,
} from '../lib/guest-profile';
import { recordVisitorCommentId } from './FeiyuReplyBell';

interface Props {
  slug: string;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  showMoodPicker?: boolean;
}

interface TagConfig {
  id: string;
  label: string;
  activeCls: string;
  badgeCls: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const COMMENT_TAGS: TagConfig[] = [
  {
    id: 'checkin',
    label: '打卡',
    activeCls: 'bg-[var(--sk-acc)]/14 text-[var(--sk-acc)] border-[var(--sk-acc)]/45',
    badgeCls: 'bg-[var(--sk-acc)]/12 text-[var(--sk-acc)]',
    Icon: Compass,
  },
  {
    id: 'chat',
    label: '闲聊',
    activeCls: 'bg-[var(--sk-pri)]/14 text-[var(--sk-pri)] border-[var(--sk-pri)]/45',
    badgeCls: 'bg-[var(--sk-pri)]/12 text-[var(--sk-pri)]',
    Icon: MessageCircle,
  },
  {
    id: 'recommend',
    label: '安利',
    activeCls: 'bg-amber-500/14 text-amber-600 dark:text-amber-300 border-amber-500/40',
    badgeCls: 'bg-amber-500/12 text-amber-600 dark:text-amber-300',
    Icon: Bookmark,
  },
  {
    id: 'idea',
    label: '建议',
    activeCls: 'bg-sky-500/14 text-sky-600 dark:text-sky-300 border-sky-500/40',
    badgeCls: 'bg-sky-500/12 text-sky-600 dark:text-sky-300',
    Icon: Lightbulb,
  },
  {
    id: 'cheer',
    label: '应援',
    activeCls: 'bg-rose-500/14 text-rose-600 dark:text-rose-300 border-rose-500/40',
    badgeCls: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
    Icon: Flame,
  },
];

const QUICK_KAOMOJIS = [
  '(｡･ω･｡)ﾉ♡',
  '(≧▽≦)',
  '(๑•̀ㅂ•́)و✧',
  'ドン!',
  '(´・ω・｀)',
  '(*^▽^*)',
  '(ノへ￣、)',
  'Σ(っ °Д °;)っ',
];

const FEIYU_STICKERS: Array<{ id: string; label: string; caption: string; img: string; accent: string }> = [
  { id: '干饭', label: '🍚 干饭大肥鱼', caption: '白米饭真香!', img: '/dafeiyu-avatar.png', accent: 'bg-amber-500/12 border-amber-500/30 text-amber-700 dark:text-amber-300' },
  { id: '傲娇', label: '😤 才不是鱼', caption: '鲸鱼才不是鱼!', img: '/dafeiyu-avatar.png', accent: 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-300' },
  { id: '摸鱼', label: '🫧 深海摸鱼', caption: '机房摸鱼中~', img: '/dafeiyu-chibi.png', accent: 'bg-sky-500/12 border-sky-500/30 text-sky-700 dark:text-sky-300' },
  { id: '贴贴', label: '💖 冒险者贴贴', caption: '贴贴 ♡', img: '/dafeiyu-avatar.png', accent: 'bg-pink-500/12 border-pink-500/30 text-pink-700 dark:text-pink-300' },
  { id: '旅行', label: '🧳 云旅行出发', caption: '去看世界!', img: '/dafeiyu-chibi.png', accent: 'bg-indigo-500/12 border-indigo-500/30 text-indigo-700 dark:text-indigo-300' },
  { id: '加油', label: '✨ 冲呀', caption: '今天也要加油!', img: '/dafeiyu-chibi.png', accent: 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300' },
];

function renderCommentContent(text: string) {
  const regex = /\[贴纸:([^\]]{1,12})\]/g;
  const parts: Array<string | (typeof FEIYU_STICKERS)[number]> = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIdx) parts.push(text.slice(lastIdx, m.index));
    const found = FEIYU_STICKERS.find((s) => s.id === m![1]);
    if (found) parts.push(found);
    else parts.push(m[0]);
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < text.length) parts.push(text.slice(lastIdx));
  if (parts.length === 1 && typeof parts[0] === 'string') return text;

  return parts.map((p, idx) =>
    typeof p === 'string' ? (
      <span key={idx}>{p}</span>
    ) : (
      <span
        key={idx}
        className={`inline-flex items-center gap-1.5 align-middle mx-1 my-0.5 pl-1 pr-2.5 py-0.5 rounded-xl border text-xs font-bold ${p.accent}`}
      >
        <img
          src={p.img}
          alt={p.caption}
          className="w-6 h-6 rounded-lg object-cover bg-white/80 flex-shrink-0"
        />
        <span>{p.caption}</span>
      </span>
    )
  );
}

function resolveTagBadge(raw?: string): {
  label: string;
  cls: string;
  Icon: React.ComponentType<{ className?: string }>;
} | null {
  if (!raw || raw === 'keeper' || raw.includes('值班')) return null;

  const byId = COMMENT_TAGS.find((t) => t.id === raw);
  if (byId) return { label: byId.label, cls: byId.badgeCls, Icon: byId.Icon };

  if (raw.includes('打卡')) return { label: '打卡', cls: COMMENT_TAGS[0].badgeCls, Icon: Compass };
  if (raw.includes('交流') || raw.includes('闲聊'))
    return { label: '闲聊', cls: COMMENT_TAGS[1].badgeCls, Icon: MessageCircle };
  if (raw.includes('安利')) return { label: '安利', cls: COMMENT_TAGS[2].badgeCls, Icon: Bookmark };
  if (raw.includes('建议')) return { label: '建议', cls: COMMENT_TAGS[3].badgeCls, Icon: Lightbulb };
  if (raw.includes('鼓励') || raw.includes('应援'))
    return { label: '应援', cls: COMMENT_TAGS[4].badgeCls, Icon: Flame };

  const cleaned = raw.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  if (!cleaned) return null;
  return {
    label: cleaned,
    cls: 'bg-[var(--sk-card-muted)] text-[var(--sk-dim)]',
    Icon: Sparkles,
  };
}

/** 显式按北京时间 UTC+8 格式化真实发布时间 */
function formatRealTime(timestamp: number): { display: string; full: string } {
  const bjt = new Date(timestamp + 8 * 3600_000);
  const nowBjt = new Date(Date.now() + 8 * 3600_000);

  const y = bjt.getUTCFullYear();
  const m = String(bjt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(bjt.getUTCDate()).padStart(2, '0');
  const hh = String(bjt.getUTCHours()).padStart(2, '0');
  const mm = String(bjt.getUTCMinutes()).padStart(2, '0');
  const ss = String(bjt.getUTCSeconds()).padStart(2, '0');
  const full = `${y}-${m}-${d} ${hh}:${mm}:${ss}`;

  const sameDay =
    y === nowBjt.getUTCFullYear() &&
    bjt.getUTCMonth() === nowBjt.getUTCMonth() &&
    bjt.getUTCDate() === nowBjt.getUTCDate();

  const yesterday = new Date(nowBjt.getTime() - 86_400_000);
  const isYesterday =
    y === yesterday.getUTCFullYear() &&
    bjt.getUTCMonth() === yesterday.getUTCMonth() &&
    bjt.getUTCDate() === yesterday.getUTCDate();

  if (sameDay) return { display: `今天 ${hh}:${mm}`, full };
  if (isYesterday) return { display: `昨天 ${hh}:${mm}`, full };
  if (y === nowBjt.getUTCFullYear()) return { display: `${m}-${d} ${hh}:${mm}`, full };
  return { display: `${y}-${m}-${d} ${hh}:${mm}`, full };
}

export default function CommentBoard({
  slug,
  title = '冒险者讨论区',
  subtitle = '支持游客登录 · 设置昵称与 QQ / 自定义头像',
  placeholder = '写下你的想法、吐槽或一句简单的打卡吧...',
  showMoodPicker = true,
}: Props) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [guest, setGuest] = useState<GuestProfile | null>(null);
  const [quickAuthor, setQuickAuthor] = useState('');
  const [quickAvatarId, setQuickAvatarId] = useState('starlight');
  const [showPresetPicker, setShowPresetPicker] = useState(false);

  const [tagId, setTagId] = useState<string>(COMMENT_TAGS[0].id);
  const [content, setContent] = useState('');
  const [showEmojiBar, setShowEmojiBar] = useState(false);

  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [likingIds, setLikingIds] = useState<Set<string>>(new Set());

  const submitBtnRef = useRef<SakugaButtonElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const syncGuest = () => {
      const g = getGuestProfile();
      setGuest(g);
      if (g) {
        setQuickAuthor(g.nickname);
        setQuickAvatarId(g.avatarId);
        setShowPresetPicker(false);
      }
    };
    syncGuest();

    try {
      const savedLikes = localStorage.getItem('anime_comment_likes');
      if (savedLikes) setLikedIds(JSON.parse(savedLikes) as string[]);
    } catch {
      // ignore
    }

    window.addEventListener(GUEST_PROFILE_EVENT, syncGuest);
    return () => window.removeEventListener(GUEST_PROFILE_EVENT, syncGuest);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/comments?slug=${encodeURIComponent(slug)}`,
          { cache: 'no-store' }
        );
        if (res.ok && active) {
          const data = (await res.json()) as { comments: CommentItem[] };
          setComments(data.comments || []);
        }
      } catch (e) {
        console.error('Failed to load comments', e);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  const { rootComments, repliesMap } = useMemo(() => {
    const roots: CommentItem[] = [];
    const map = new Map<string, CommentItem[]>();
    for (const c of comments) {
      if (c.parentId) {
        const arr = map.get(c.parentId) || [];
        arr.push(c);
        map.set(c.parentId, arr);
      } else {
        roots.push(c);
      }
    }
    map.forEach((arr) => arr.sort((a, b) => a.createdAt - b.createdAt));
    return { rootComments: roots, repliesMap: map };
  }, [comments]);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const activeAuthor = (guest?.nickname || quickAuthor).trim();
    const activeAvatarId = guest?.avatarId || quickAvatarId;
    const activeAvatarUrl = guest?.avatarUrl;

    if (!activeAuthor) {
      setError('请先填写你的冒险者昵称，或点击「游客登录」设置身份~');
      return;
    }
    if (!content.trim()) {
      setError('写点什么再投递吧~');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          slug,
          author: activeAuthor,
          avatarId: activeAvatarId,
          avatarUrl: activeAvatarUrl,
          mood: showMoodPicker && !replyTo ? tagId : undefined,
          parentId: replyTo ? replyTo.parentId || replyTo.id : null,
          content:
            replyTo && replyTo.parentId
              ? `@${replyTo.author} ${content.trim()}`
              : content.trim(),
        }),
      });

      const data = (await res.json()) as {
        comment?: CommentItem;
        error?: string;
      };
      if (!res.ok || !data.comment) {
        setError(data.error || '发送失败，请稍后重试');
        return;
      }

      if (!guest) {
        saveGuestProfile({
          nickname: activeAuthor,
          avatarType: 'preset',
          avatarId: activeAvatarId,
          loggedInAt: Date.now(),
        });
      }

      setComments((prev) => [data.comment!, ...prev]);
      recordVisitorCommentId(data.comment.id);
      if (/大胖鱼|好胖|胖鱼|太胖/u.test(content)) {
        window.dispatchEvent(
          new CustomEvent('feiyu:anti-fat', {
            detail: { reason: '💢 留言已收到…但是不许在酒馆里说我胖！！鲸鱼是流线型的！！🐋' },
          })
        );
      }
      setContent('');
      setReplyTo(null);
      setShowEmojiBar(false);

      submitBtnRef.current?.done?.();
      window.showSakugaToast?.('留言投递成功！');
    } catch {
      setError('网络开了小差，请稍后再试');
    } finally {
      setSubmitting(false);
    }
  };

  /** 真实服务端持久化点赞 / 取消点赞切换 */
  const handleToggleLike = async (
    id: string,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (likingIds.has(id)) return;
    const alreadyLiked = likedIds.includes(id);
    const delta: 1 | -1 = alreadyLiked ? -1 : 1;

    if (!alreadyLiked) {
      const fx = window.SakugaFX;
      if (fx?.at) {
        const c = fx.at(e.currentTarget);
        fx.shards?.(c.x, c.y, { n: 6, speed: 150, size: 5, life: 0.65, arc: 6.28, grav: 220 });
        fx.kira?.(c.x, c.y - 18, { r: 10 });
        fx.sfx?.('pon', c.x + 12, c.y - 42, { size: 70, rot: -0.1, ...(fx.hollow?.() || {}) });
      }
    }

    const nextLiked = alreadyLiked
      ? likedIds.filter((item) => item !== id)
      : [...likedIds, id];

    setLikedIds(nextLiked);
    setLikingIds((prev) => new Set(prev).add(id));
    setComments((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, likes: Math.max(0, (c.likes || 0) + delta) } : c
      )
    );

    try {
      localStorage.setItem('anime_comment_likes', JSON.stringify(nextLiked));
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: alreadyLiked ? 'unlike' : 'like',
          delta,
          slug,
          id,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { likes?: number };
        if (typeof json.likes === 'number') {
          setComments((prev) =>
            prev.map((c) => (c.id === id ? { ...c, likes: json.likes! } : c))
          );
        }
      }
    } catch {
      // keep optimistic update
    } finally {
      setLikingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const insertToken = (token: string) => {
    setContent((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${token}`);
    textareaRef.current?.focus();
  };

  return (
    <div className="space-y-6">
      {/* === 极简画廊级发帖卡片 === */}
      <div className="card-sk overflow-visible">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--sk-border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--sk-acc)]/12 text-[var(--sk-acc)] flex items-center justify-center flex-shrink-0">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-[15px] sm:text-base text-[var(--sk-ink)] leading-tight truncate">
                {title}
              </h2>
              <p className="text-[11.5px] sm:text-xs text-[var(--sk-dim)] truncate mt-0.5">{subtitle}</p>
            </div>
          </div>

          <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--sk-card-muted)] text-[var(--sk-pri)] flex-shrink-0">
            {loading ? '...' : `${comments.length} 条`}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3.5">
          {replyTo && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] border border-[var(--sk-border-hover)] text-xs text-[var(--sk-ink)]">
              <span className="truncate">
                正在回复 <strong className="text-[var(--sk-acc)]">@{replyTo.author}</strong>：
                <span className="text-[var(--sk-dim)]">{replyTo.content.slice(0, 46)}</span>
              </span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="p-1 hover:bg-[var(--sk-soft)]/30 rounded-full cursor-pointer flex-shrink-0"
                aria-label="取消回复"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Layer 1: 单行紧凑冒险者身份条 */}
          {guest ? (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-2xl bg-[var(--sk-card-muted)]/65 border border-[var(--sk-border-subtle)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <AvatarView
                  avatarId={guest.avatarId}
                  avatarUrl={guest.avatarUrl}
                  name={guest.nickname}
                  size="sm"
                />
                <span className="text-sm font-bold text-[var(--sk-ink)] truncate">
                  {guest.nickname}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--sk-pri)]/12 text-[var(--sk-pri)] flex-shrink-0">
                  冒险者
                </span>
              </div>

              <button
                type="button"
                onClick={openGuestLoginModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--sk-dim)] hover:text-[var(--sk-pri)] hover:bg-[var(--sk-card)] transition-colors cursor-pointer flex-shrink-0"
              >
                <PencilLine className="w-3.5 h-3.5" />
                切换身份
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPresetPicker((v) => !v)}
                  title="点击切换矢量徽章头像"
                  className="relative rounded-xl ring-2 ring-[var(--sk-border-hover)] hover:ring-[var(--sk-pri)] transition-all cursor-pointer flex-shrink-0"
                >
                  <AvatarView avatarId={quickAvatarId} size="sm" />
                </button>

                <input
                  type="text"
                  value={quickAuthor}
                  onChange={(e) => setQuickAuthor(e.target.value)}
                  maxLength={24}
                  placeholder="填写冒险者昵称..."
                  className="flex-1 min-w-0 h-10 sm:h-9 px-3.5 rounded-xl bg-[var(--sk-card-muted)]/60 border-[1.5px] border-[var(--sk-border-subtle)] text-base sm:text-sm font-medium text-[var(--sk-ink)] placeholder:text-[var(--sk-dim)] focus:outline-none focus:bg-[var(--sk-card)] focus:border-[var(--sk-pri)] transition-colors"
                />

                <button
                  type="button"
                  onClick={openGuestLoginModal}
                  className="inline-flex items-center gap-1.5 h-10 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-[var(--sk-card-muted)]/85 hover:bg-[var(--sk-pri)]/12 border border-[var(--sk-border-subtle)] hover:border-[var(--sk-pri)]/45 text-xs font-bold text-[var(--sk-pri)] transition-colors cursor-pointer flex-shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span className="xs:hidden">头像</span>
                  <span className="hidden xs:inline">QQ / 上传头像</span>
                </button>
              </div>

              {showPresetPicker && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--sk-card-muted)]/75 border border-[var(--sk-border-subtle)] flex-wrap">
                  <span className="text-[11px] font-semibold text-[var(--sk-dim)] mr-1">
                    选择徽章：
                  </span>
                  {AVATAR_PRESETS.map((preset) => {
                    const selected = quickAvatarId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setQuickAvatarId(preset.id);
                          setShowPresetPicker(false);
                        }}
                        className={`inline-flex items-center gap-1.5 pr-2.5 pl-1 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          selected
                            ? 'bg-[var(--sk-card)] text-[var(--sk-pri)] ring-1 ring-[var(--sk-pri)]/50'
                            : 'text-[var(--sk-dim)] hover:bg-[var(--sk-card)]/70'
                        }`}
                      >
                        <AvatarView avatarId={preset.id} size="xs" />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Layer 2: 一体化正文与工具容器 */}
          <div className="rounded-2xl bg-[var(--sk-card-muted)]/55 border-[1.5px] border-[var(--sk-border-subtle)] focus-within:bg-[var(--sk-card)] focus-within:border-[var(--sk-pri)] focus-within:ring-4 focus-within:ring-[var(--sk-soft)]/20 transition-all">
            <textarea
              ref={textareaRef}
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={600}
              placeholder={replyTo ? `回复 @${replyTo.author}...` : placeholder}
              className="w-full px-3.5 sm:px-4 pt-3 sm:pt-3.5 pb-2 bg-transparent text-base sm:text-sm text-[var(--sk-ink)] placeholder:text-[var(--sk-dim)] focus:outline-none resize-y leading-relaxed"
            />

            {showEmojiBar && (
              <div className="mx-3 mb-2 space-y-2 p-2.5 rounded-xl bg-[var(--sk-card)] border border-[var(--sk-border-subtle)]">
                <div className="flex flex-wrap gap-1.5">
                  {FEIYU_STICKERS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => insertToken(` [贴纸:${st.id}] `)}
                      className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-lg border text-[11px] font-bold hover:scale-[1.03] transition-transform cursor-pointer ${st.accent}`}
                    >
                      <img
                        src={st.img}
                        alt={st.caption}
                        className="w-5 h-5 rounded-md object-cover bg-white/80"
                      />
                      <span>{st.id}</span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-[var(--sk-border-subtle)]/70">
                  {QUICK_KAOMOJIS.map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => insertToken(token)}
                      className="px-2 py-1 rounded-lg text-xs font-mono font-medium bg-[var(--sk-card-muted)]/70 text-[var(--sk-ink)] hover:bg-[var(--sk-acc)]/12 hover:text-[var(--sk-acc)] transition-colors cursor-pointer"
                    >
                      {token}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="px-3 sm:px-3.5 py-2.5 border-t border-[var(--sk-border-subtle)]/80 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                {showMoodPicker && !replyTo && (
                  <>
                    {COMMENT_TAGS.map((tag) => {
                      const active = tagId === tag.id;
                      const Icon = tag.Icon;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => setTagId(tag.id)}
                          className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition-all cursor-pointer ${
                            active
                              ? tag.activeCls
                              : 'bg-transparent text-[var(--sk-dim)] border-transparent hover:bg-[var(--sk-card)] hover:text-[var(--sk-ink)]'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          {tag.label}
                        </button>
                      );
                    })}
                    <span className="h-3.5 w-px bg-[var(--sk-border-subtle)] mx-0.5 hidden sm:inline-block" />
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShowEmojiBar((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    showEmojiBar
                      ? 'bg-[var(--sk-pri)]/14 text-[var(--sk-pri)]'
                      : 'text-[var(--sk-dim)] hover:bg-[var(--sk-card)] hover:text-[var(--sk-ink)]'
                  }`}
                >
                  <Smile className="w-3.5 h-3.5" />
                  表情 / 贴纸
                </button>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 sm:ml-auto pt-1 sm:pt-0 border-t border-[var(--sk-border-subtle)]/50 sm:border-t-0">
                <span className="text-[11px] font-mono text-[var(--sk-dim)]">
                  {content.length}/600
                </span>
                <sakuga-button
                  ref={submitBtnRef}
                  type="submit"
                  className="sk-btn-sm"
                  disabled={submitting}
                >
                  {submitting ? '发送中...' : replyTo ? '发送回复' : '投递留言 !'}
                </sakuga-button>
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-[var(--sk-acc)]">{error}</p>
          )}
        </form>
      </div>

      {/* === 清爽无多余竖线的留言卡片列表 === */}
      <div className="space-y-3.5">
        {loading ? (
          <div className="card-sk p-5 animate-pulse">
            <div className="h-12 rounded-xl bg-[var(--sk-card-muted)]" />
          </div>
        ) : rootComments.length === 0 ? (
          <div className="card-sk px-6 py-7 flex items-center justify-center gap-3.5 text-center sm:text-left">
            <div className="w-10 h-10 rounded-xl bg-[var(--sk-card-muted)] text-[var(--sk-pri)] flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm text-[var(--sk-ink)]">
                还没有人留下足迹，来做第一个触发 ドン! 的冒险者吧
              </p>
              <p className="text-xs text-[var(--sk-dim)] mt-0.5">
                在上方填个昵称或游客登录即可直接投递
              </p>
            </div>
          </div>
        ) : (
          rootComments.map((item) => {
            const replies = repliesMap.get(item.id) || [];
            const isLiked = likedIds.includes(item.id);
            const tagBadge = resolveTagBadge(item.mood);
            const TagIcon = tagBadge?.Icon;
            const isKeeper = Boolean(item.isAdmin && item.avatarId === 'dafeiyu');
            const timeInfo = formatRealTime(item.createdAt);

            return (
              <article
                key={item.id}
                id={`cmt-${item.id}`}
                className={`card-sk p-4 sm:p-6 scroll-mt-24 ${
                  isKeeper
                    ? 'border-[var(--sk-pri)]/30 bg-gradient-to-br from-[var(--sk-card)] via-[var(--sk-card)] to-[#f5f4ff] dark:to-[#1d1a3d]'
                    : ''
                }`}
              >
                <div className="flex items-start gap-3 sm:gap-3.5">
                  <AvatarView
                    avatarId={item.avatarId}
                    avatarUrl={item.avatarUrl}
                    name={item.author}
                    size="md"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-2">
                      <span className="font-bold text-[14.5px] text-[var(--sk-ink)]">
                        {item.author}
                      </span>

                      {item.isAdmin && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[var(--sk-pri)]/12 text-[var(--sk-pri)]">
                          <ShieldCheck className="w-3 h-3" />
                          {isKeeper ? '馆长' : '伙伴'}
                        </span>
                      )}

                      {tagBadge && TagIcon && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${tagBadge.cls}`}
                        >
                          <TagIcon className="w-3 h-3" />
                          {tagBadge.label}
                        </span>
                      )}

                      <time
                        dateTime={new Date(item.createdAt).toISOString()}
                        title={timeInfo.full}
                        className="ml-auto text-[11px] font-mono text-[var(--sk-dim)]"
                      >
                        {timeInfo.display}
                      </time>
                    </div>

                    <p className="text-sm text-[var(--sk-ink)]/90 leading-7 whitespace-pre-wrap break-words">
                      {renderCommentContent(item.content)}
                    </p>

                    <div className="flex items-center gap-2 mt-3">
                      <button
                        type="button"
                        onClick={(e) => handleToggleLike(item.id, e)}
                        title={isLiked ? '点击取消点赞' : '点个赞'}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                          isLiked
                            ? 'bg-[var(--sk-acc)]/12 text-[var(--sk-acc)]'
                            : 'bg-[var(--sk-card-muted)]/70 text-[var(--sk-dim)] hover:text-[var(--sk-acc)] hover:bg-[var(--sk-acc)]/10'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                        <span>{item.likes || 0}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReplyTo(item);
                          textareaRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sk-card-muted)]/70 text-xs font-semibold text-[var(--sk-dim)] hover:text-[var(--sk-pri)] hover:bg-[var(--sk-pri)]/10 transition-all cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                        回复
                      </button>
                    </div>
                  </div>
                </div>

                {replies.length > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-[var(--sk-border-subtle)] sm:pl-[52px] space-y-2.5">
                    {replies.map((rep) => {
                      const repLiked = likedIds.includes(rep.id);
                      const repKeeper = Boolean(rep.isAdmin && rep.avatarId === 'dafeiyu');
                      const repTime = formatRealTime(rep.createdAt);
                      return (
                        <div
                          key={rep.id}
                          id={`cmt-${rep.id}`}
                          className="p-3 sm:p-3.5 rounded-xl bg-[var(--sk-card-muted)]/65 scroll-mt-24"
                        >
                          <div className="flex items-start gap-2.5">
                            <AvatarView
                              avatarId={rep.avatarId}
                              avatarUrl={rep.avatarUrl}
                              name={rep.author}
                              size="sm"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1">
                                <span className="font-bold text-xs text-[var(--sk-ink)]">
                                  {rep.author}
                                </span>
                                {rep.isAdmin && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-[var(--sk-pri)]/12 text-[var(--sk-pri)]">
                                    <ShieldCheck className="w-2.5 h-2.5" />
                                    {repKeeper ? '馆长' : '伙伴'}
                                  </span>
                                )}
                                <time
                                  dateTime={new Date(rep.createdAt).toISOString()}
                                  title={repTime.full}
                                  className="ml-auto text-[10.5px] font-mono text-[var(--sk-dim)]"
                                >
                                  {repTime.display}
                                </time>
                              </div>
                              <p className="text-[13px] sm:text-sm text-[var(--sk-ink)]/90 leading-relaxed whitespace-pre-wrap break-words">
                                {renderCommentContent(rep.content)}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleLike(rep.id, e)}
                                  title={repLiked ? '点击取消点赞' : '点个赞'}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                                    repLiked
                                      ? 'bg-[var(--sk-acc)]/12 text-[var(--sk-acc)]'
                                      : 'text-[var(--sk-dim)] hover:text-[var(--sk-acc)] hover:bg-[var(--sk-card)]'
                                  }`}
                                >
                                  <Heart className={`w-3 h-3 ${repLiked ? 'fill-current' : ''}`} />
                                  <span>{rep.likes || 0}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyTo(rep);
                                    textareaRef.current?.focus();
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-[var(--sk-dim)] hover:text-[var(--sk-pri)] hover:bg-[var(--sk-card)] transition-colors cursor-pointer"
                                >
                                  <Reply className="w-3 h-3" />
                                  回复
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
