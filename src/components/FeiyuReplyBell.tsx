import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, MessageCircleHeart, Sparkles } from 'lucide-react';

export const MY_COMMENTS_STORAGE_KEY = 'suxinnai_my_comments_v1';
const SEEN_REPLIES_STORAGE_KEY = 'suxinnai_seen_replies_v1';
export const COMMENT_POSTED_EVENT = 'suxinnai:comment-posted';

interface ReplyNotif {
  id: string;
  parentId: string;
  slug: string;
  author: string;
  avatarId: string;
  content: string;
  createdAt: number;
  url: string;
}

export function recordVisitorCommentId(commentId: string) {
  if (typeof localStorage === 'undefined' || !commentId) return;
  try {
    const raw = localStorage.getItem(MY_COMMENTS_STORAGE_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    const next = Array.from(new Set([commentId, ...list])).slice(0, 20);
    localStorage.setItem(MY_COMMENTS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(COMMENT_POSTED_EVENT));
  } catch {
    // ignore
  }
}

function getStoredIds(key: string): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function FeiyuReplyBell() {
  const [notifs, setNotifs] = useState<ReplyNotif[]>([]);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const checkReplies = async () => {
    const myIds = getStoredIds(MY_COMMENTS_STORAGE_KEY);
    if (myIds.length === 0) return;
    try {
      const res = await fetch(
        `/api/comments?checkReplies=${encodeURIComponent(myIds.join(','))}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { notifications?: ReplyNotif[] };
      if (Array.isArray(data.notifications)) {
        setNotifs(data.notifications);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setMounted(true);
    setSeenIds(getStoredIds(SEEN_REPLIES_STORAGE_KEY));
    checkReplies();

    const timer = setInterval(checkReplies, 90_000);
    const onPosted = () => checkReplies();
    window.addEventListener(COMMENT_POSTED_EVENT, onPosted);
    return () => {
      clearInterval(timer);
      window.removeEventListener(COMMENT_POSTED_EVENT, onPosted);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const seenSet = new Set(seenIds);
  const unreadCount = notifs.filter((n) => !seenSet.has(n.id)).length;

  const markAllRead = () => {
    const merged = Array.from(new Set([...seenIds, ...notifs.map((n) => n.id)])).slice(0, 60);
    setSeenIds(merged);
    try {
      localStorage.setItem(SEEN_REPLIES_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
  };

  const markOneRead = (id: string) => {
    const merged = Array.from(new Set([...seenIds, id])).slice(0, 60);
    setSeenIds(merged);
    try {
      localStorage.setItem(SEEN_REPLIES_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
  };

  // Hide completely when the visitor has no replies yet to keep header ultra clean
  if (!mounted || notifs.length === 0) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="大肥鱼回复提醒"
        title={unreadCount > 0 ? `大肥鱼有 ${unreadCount} 条新回复！` : '查看大肥鱼给你的回复'}
        className="relative w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--sk-card-muted)]/85 border border-[var(--sk-border-subtle)] text-[var(--sk-ink)] hover:border-[var(--sk-acc)] hover:text-[var(--sk-acc)] transition-all cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[var(--sk-acc)] text-[10px] font-mono font-extrabold text-white shadow-sm">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--sk-acc)] opacity-60" />
            <span className="relative">{unreadCount}</span>
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2.5 w-[310px] sm:w-[340px] max-w-[calc(100vw-24px)] rounded-2xl bg-[var(--sk-card)] border-2 border-[var(--sk-ink)] shadow-[6px_8px_0_var(--sk-soft)] p-3.5 z-50 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--sk-border-subtle)]">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sk-ink)]">
              <MessageCircleHeart className="w-4 h-4 text-[var(--sk-acc)]" />
              大肥鱼给你的回复
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--sk-pri)] hover:text-[var(--sk-acc)] cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                全部已读
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto space-y-2 custom-scrollbar">
            {notifs.map((n) => {
              const unread = !seenSet.has(n.id);
              return (
                <a
                  key={n.id}
                  href={n.url}
                  onClick={() => {
                    markOneRead(n.id);
                    setOpen(false);
                  }}
                  className={`block p-2.5 rounded-xl border transition-colors ${
                    unread
                      ? 'bg-[var(--sk-acc)]/8 border-[var(--sk-acc)]/35 hover:bg-[var(--sk-acc)]/14'
                      : 'bg-[var(--sk-card-muted)]/60 border-transparent hover:border-[var(--sk-border-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sk-ink)]">
                      <img
                        src={n.avatarId === 'dafeiyu' ? '/dafeiyu-avatar.jpg' : '/logo.png'}
                        alt={n.author}
                        className="w-4 h-4 rounded-full object-cover"
                      />
                      {n.author}
                      {unread && (
                        <span className="px-1.5 py-0.2 rounded-md bg-[var(--sk-acc)] text-[9px] font-mono font-bold text-white">
                          NEW
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--sk-dim)]">
                      {n.slug === 'guestbook' ? '留言酒馆' : '文章评论'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--sk-ink)]/85 line-clamp-2 leading-relaxed">
                    {n.content}
                  </p>
                </a>
              );
            })}
          </div>

          <div className="pt-1 flex items-center justify-center gap-1 text-[10.5px] font-mono text-[var(--sk-dim)]">
            <Sparkles className="w-3 h-3 text-[var(--sk-pri)]" />
            <span>管理员大肥鱼实时巡逻提醒</span>
          </div>
        </div>
      )}
    </div>
  );
}
