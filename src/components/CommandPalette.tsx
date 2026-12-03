import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Compass,
  FileText,
  Image as ImageIcon,
  Layers,
  Plane,
  Search,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import type { SearchItem } from '../pages/api/search';

export const OPEN_COMMAND_PALETTE_EVENT = 'suxinnai:open-search';

let cachedItems: SearchItem[] | null = null;

function TypeIcon({ type }: { type: SearchItem['type'] }) {
  switch (type) {
    case 'post':
      return <FileText className="w-4 h-4 text-[var(--sk-pri)]" />;
    case 'anime':
      return <Tv className="w-4 h-4 text-[var(--sk-acc)]" />;
    case 'comic':
      return <ImageIcon className="w-4 h-4 text-pink-500" />;
    case 'diary':
      return <BookOpen className="w-4 h-4 text-sky-500" />;
    case 'travel':
      return <Plane className="w-4 h-4 text-indigo-500" />;
    case 'roadmap':
      return <Layers className="w-4 h-4 text-emerald-500" />;
    default:
      return <Compass className="w-4 h-4 text-[var(--sk-dim)]" />;
  }
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<SearchItem[]>(cachedItems || []);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMounted(true);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onOpenEvent = () => setOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    setTimeout(() => inputRef.current?.focus(), 20);

    if (!cachedItems) {
      setLoading(true);
      fetch('/api/search')
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { items?: SearchItem[] } | null) => {
          if (data?.items) {
            cachedItems = data.items;
            setItems(data.items);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const easterItems: SearchItem[] = [
      {
        id: 'egg-fortune',
        type: 'page',
        title: '🎋 大肥鱼今日签筒 · 异世界占卜',
        subtitle: '摇一摇抽取今天的专属御神签与幸运物！',
        keywords: '抽签 运势 占卜 彩蛋 fortune',
        url: '#action:fortune',
        badge: '彩蛋',
      },
      {
        id: 'egg-bubbles',
        type: 'page',
        title: '🐋 召唤深海鲸鱼泡泡雨',
        subtitle: '点一下释放满屏深海气泡与星光特效',
        keywords: '泡泡 鲸鱼 彩蛋 bubbles',
        url: '#action:bubbles',
        badge: '彩蛋',
      },
    ];
    const allPool = [...easterItems, ...items];
    if (!q) {
      const priority: SearchItem['type'][] = ['travel', 'post', 'comic', 'anime', 'page'];
      return [...allPool]
        .sort((a, b) => priority.indexOf(a.type) - priority.indexOf(b.type))
        .slice(0, 10);
    }
    const terms = q.split(/\s+/).filter(Boolean);
    return allPool
      .filter((item) => {
        const hay = `${item.title} ${item.subtitle} ${item.keywords} ${item.badge || ''}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 14);
  }, [items, query]);

  useEffect(() => {
    setActiveIdx(0);
    if (/大胖鱼|好胖|胖鱼|胖子/u.test(query)) {
      window.dispatchEvent(new CustomEvent('feiyu:anti-fat'));
    }
  }, [query]);

  const go = (url: string) => {
    setOpen(false);
    if (url === '#action:fortune') {
      window.dispatchEvent(new CustomEvent('feiyu:open-fortune'));
      return;
    }
    if (url === '#action:bubbles') {
      window.dispatchEvent(new CustomEvent('feiyu:whale-bubbles'));
      return;
    }
    window.location.href = url;
  };

  useEffect(() => {
    if (!open) return;
    const onNav = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (results.length ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIdx]) {
        e.preventDefault();
        go(results[activeIdx].url);
      }
    };
    window.addEventListener('keydown', onNav);
    return () => window.removeEventListener('keydown', onNav);
  }, [open, results, activeIdx]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-[#1d1a4a]/35 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 pt-[10vh] sm:pt-[12vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="全站搜索"
        className="w-full max-w-xl rounded-3xl bg-[var(--sk-card)] border border-[var(--sk-border-hover)] shadow-[0_24px_60px_-20px_rgba(29,26,74,0.32)] overflow-hidden animate-fade-in-up"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--sk-border-subtle)]">
          <Search className="w-4 h-4 text-[var(--sk-pri)] flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索文章、标签、追番、大肥鱼日记或云旅行..."
            className="flex-1 bg-transparent text-sm sm:text-[15px] text-[var(--sk-ink)] placeholder:text-[var(--sk-dim)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-7 h-7 rounded-lg bg-[var(--sk-card-muted)] text-[var(--sk-dim)] hover:text-[var(--sk-ink)] flex items-center justify-center cursor-pointer"
            aria-label="关闭搜索"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {loading ? (
            <div className="py-10 text-center text-xs font-mono text-[var(--sk-dim)]">
              正在向异世界档案室检索索引...
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <Sparkles className="w-5 h-5 text-[var(--sk-acc)] mx-auto opacity-75" />
              <p className="text-sm font-bold text-[var(--sk-ink)]">没有找到匹配的内容</p>
              <p className="text-xs text-[var(--sk-dim)]">试试换个关键词，如「云旅行」「芙莉莲」「Astro」</p>
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => go(item.url)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--sk-pri)]/12 text-[var(--sk-ink)]'
                      : 'hover:bg-[var(--sk-card-muted)]/70 text-[var(--sk-ink)]'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-[var(--sk-card-muted)] border border-[var(--sk-border-subtle)] flex items-center justify-center flex-shrink-0">
                    <TypeIcon type={item.type} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold truncate">{item.title}</span>
                      {item.badge && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[var(--sk-card-muted)] text-[10px] font-mono font-bold text-[var(--sk-pri)] flex-shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--sk-dim)] truncate mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>
                  {active && (
                    <span className="hidden sm:inline text-[10px] font-mono font-bold text-[var(--sk-pri)] flex-shrink-0">
                      ↵ 进入
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 border-t border-[var(--sk-border-subtle)] bg-[var(--sk-card-muted)]/45 flex items-center justify-between text-[11px] font-mono text-[var(--sk-dim)]">
          <div className="flex items-center gap-3">
            <span>↑↓ 选择</span>
            <span>↵ 跳转</span>
            <span>ESC 关闭</span>
          </div>
          <span>DaFeiyu.World · ⌘K</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
