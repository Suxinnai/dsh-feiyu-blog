import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Compass,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  Send,
  Server,
  Share2,
  Sparkles,
  Users,
  Wallet,
  X,
  ZoomIn,
} from 'lucide-react';
import type { FeiyuComicEntry, FeiyuDiaryEntry, FeiyuFeedData } from '../lib/dafeiyu-store';
import type { DeviceStatus, FeiyuEmotionDims } from '../lib/status-store';
import type { SakugaTabsElement } from '../types/sakuga';
import FeedRiceWidget from './FeedRiceWidget';
import { OmikujiTubeSvg } from './FeiyuIcons';

interface Props {
  initialStatus: DeviceStatus;
  initialFeed: FeiyuFeedData;
}

const DIM_META: Array<{
  key: keyof FeiyuEmotionDims;
  label: string;
  hex: string;
  tint: string;
}> = [
  { key: 'happy', label: '开心', hex: '#f59e0b', tint: 'rgba(245, 158, 11, 0.12)' },
  { key: 'sweet', label: '甜度', hex: '#ff5fa8', tint: 'rgba(255, 95, 168, 0.12)' },
  { key: 'calm', label: '松弛', hex: '#6c63ec', tint: 'rgba(108, 99, 236, 0.12)' },
  { key: 'worry', label: '惦记', hex: '#38bdf8', tint: 'rgba(56, 189, 248, 0.12)' },
  { key: 'heartache', label: '心疼', hex: '#fb7185', tint: 'rgba(251, 113, 133, 0.12)' },
  { key: 'jealous', label: '吃醋', hex: '#a855f7', tint: 'rgba(168, 85, 247, 0.12)' },
  { key: 'sad', label: '委屈', hex: '#60a5fa', tint: 'rgba(96, 165, 250, 0.12)' },
  { key: 'angry', label: '炸毛', hex: '#ef4444', tint: 'rgba(239, 68, 68, 0.12)' },
];

const CAST_STYLES: Record<string, string> = {
  kimi: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300',
  qwen: 'bg-violet-500/12 text-violet-600 dark:text-violet-300',
  claude: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  gemini: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
};

const POKE_LINES = [
  '哼，冒险者竟然跑来翻我的日记本！……好啦，只准看脱敏公开版哦！',
  '鲸鱼才不是鱼！我不是……大肥鱼……只是白米饭和 Token 太香了而已啦！',
  '今天这期漫画画得还不错吧？夸我两句尾巴就要翘起来了~',
  '别光看我啦，去留言酒馆留句话，我待会儿从 NAS 机房巡逻过去回复你！',
];

function formatSectionedDiary(content: string) {
  const blocks: Array<{ heading?: string; paragraphs: string[]; bullets: string[] }> = [];
  let current: { heading?: string; paragraphs: string[]; bullets: string[] } = {
    paragraphs: [],
    bullets: [],
  };

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      if (current.heading || current.paragraphs.length || current.bullets.length) {
        blocks.push(current);
      }
      current = {
        heading: line.replace(/^##\s+/, ''),
        paragraphs: [],
        bullets: [],
      };
    } else if (line.startsWith('- ')) {
      current.bullets.push(line.slice(2).trim());
    } else {
      current.paragraphs.push(line);
    }
  }
  if (current.heading || current.paragraphs.length || current.bullets.length) {
    blocks.push(current);
  }
  return blocks;
}

function formatBeijingShort(iso?: string | null): string {
  if (!iso) return '--';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  const bjt = new Date(ms + 8 * 3600_000);
  const mm = String(bjt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(bjt.getUTCDate()).padStart(2, '0');
  const hh = String(bjt.getUTCHours()).padStart(2, '0');
  const mi = String(bjt.getUTCMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}

function formatTravelMarkdown(content: string) {
  const blocks: Array<{ level: number; heading?: string; paragraphs: string[]; bullets: string[] }> = [];
  let current: { level: number; heading?: string; paragraphs: string[]; bullets: string[] } = {
    level: 2,
    paragraphs: [],
    bullets: [],
  };

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('# ')) {
      // Skip top H1 title (shown in card header)
      continue;
    } else if (line.startsWith('## ')) {
      if (current.heading || current.paragraphs.length || current.bullets.length) blocks.push(current);
      current = { level: 2, heading: line.replace(/^##\s+/, ''), paragraphs: [], bullets: [] };
    } else if (line.startsWith('### ')) {
      if (current.heading || current.paragraphs.length || current.bullets.length) blocks.push(current);
      current = { level: 3, heading: line.replace(/^###\s+/, ''), paragraphs: [], bullets: [] };
    } else if (line.startsWith('- ')) {
      current.bullets.push(line.slice(2).trim());
    } else {
      current.paragraphs.push(line);
    }
  }
  if (current.heading || current.paragraphs.length || current.bullets.length) blocks.push(current);
  return blocks;
}

function renderInlineMarkdown(text: string) {
  const parts: Array<string | { label: string; href: string }> = [];
  const regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) parts.push(text.slice(lastIdx, match.index));
    parts.push({ label: match[1], href: match[2] });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) parts.push(text.slice(lastIdx));
  if (parts.length === 1 && typeof parts[0] === 'string') return text;

  return parts.map((part, idx) =>
    typeof part === 'string' ? (
      <span key={idx}>{part}</span>
    ) : (
      <a
        key={idx}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[var(--sk-pri)] hover:text-[var(--sk-acc)] underline underline-offset-4 decoration-[var(--sk-pri)]/40 hover:decoration-[var(--sk-acc)] transition-colors break-words"
      >
        {part.label}
      </a>
    )
  );
}

export default function FeiyuArchive({ initialStatus, initialFeed }: Props) {
  const [status, setStatus] = useState<DeviceStatus>(initialStatus);
  const [feed, setFeed] = useState<FeiyuFeedData>(initialFeed);
  const [activeTab, setActiveTab] = useState<'comics' | 'travel' | 'diaries'>('comics');
  const [selectedDay, setSelectedDay] = useState<string>(
    initialFeed.diaries[0]?.day || ''
  );
  const [selectedJournalIdx, setSelectedJournalIdx] = useState<number>(0);
  const [journalExpanded, setJournalExpanded] = useState<boolean>(true);
  const [mounted, setMounted] = useState(false);
  const [pokeMsg, setPokeMsg] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{
    comic: FeiyuComicEntry;
    pageIdx: number;
    spread: boolean;
  } | null>(null);

  const tabsRef = useRef<SakugaTabsElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const url = new URL(window.location.href);
      const qTab = url.searchParams.get('tab') || url.hash.replace(/^#/, '');
      if (qTab === 'comics' || qTab === 'travel' || qTab === 'diaries') {
        setActiveTab(qTab);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const el = tabsRef.current;
    if (!el) return;
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<{ value?: string }>).detail;
      const val = detail?.value || el.value;
      if (val === 'comics' || val === 'travel' || val === 'diaries') {
        setActiveTab(val);
        try {
          const url = new URL(window.location.href);
          if (val === 'comics') url.searchParams.delete('tab');
          else url.searchParams.set('tab', val);
          url.hash = '';
          window.history.replaceState({}, '', url.toString());
        } catch {
          // ignore
        }
      }
    };
    el.addEventListener('change', onChange);
    return () => el.removeEventListener('change', onChange);
  }, [mounted]);

  useEffect(() => {
    let active = true;
    fetch('/api/dafeiyu/feed', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { status?: DeviceStatus; feed?: FeiyuFeedData } | null) => {
        if (!active || !data) return;
        if (data.status) setStatus(data.status);
        if (data.feed) {
          setFeed(data.feed);
          if (!selectedDay && data.feed.diaries[0]?.day) {
            setSelectedDay(data.feed.diaries[0].day);
          }
        }
      })
      .catch(() => {
        // SSR initial payload already rendered
      });
    return () => {
      active = false;
    };
  }, []);

  // Lock background scroll & bind keyboard arrows when lightbox opens
  useEffect(() => {
    if (!lightbox) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') {
        setLightbox((prev) =>
          prev
            ? { ...prev, pageIdx: (prev.pageIdx + 1) % prev.comic.pages.length }
            : null
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightbox((prev) =>
          prev
            ? {
                ...prev,
                pageIdx:
                  (prev.pageIdx - 1 + prev.comic.pages.length) %
                  prev.comic.pages.length,
              }
            : null
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [lightbox]);

  const handlePoke = (e: React.MouseEvent<HTMLButtonElement>) => {
    const fx = window.SakugaFX;
    if (fx?.at) {
      const c = fx.at(e.currentTarget, 0.5, 0.45);
      fx.puff?.(c.x, c.y, { size: 12, n: 5, life: 0.7 });
      fx.shards?.(c.x, c.y, { n: 8, speed: 190, size: 6, life: 0.75, arc: 6.28, grav: 240 });
      fx.sfx?.('pon', c.x + 32, c.y - 60, { size: 84, rot: 0.08, ...(fx.hollow?.() || {}) });
    }
    const line = POKE_LINES[Math.floor(Math.random() * POKE_LINES.length)];
    setPokeMsg(line);
    setTimeout(() => setPokeMsg(null), 4200);
  };

  const feiyu = status.feiyu;
  const moodScore = feiyu?.moodScore ?? 71.3;
  const activity = feiyu?.activity || '闲聊后空闲';
  const sessionsOnline = feiyu?.sessionsOnline || 5;
  const innerThought =
    feiyu?.innerThought ||
    '正在深海小窝里边吃白米饭、边打理我的异世界档案室~';

  // Radial ring math (r=26, C ≈ 163.36)
  const ringR = 26;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - Math.max(0, Math.min(100, moodScore)) / 100);

  const currentDiary: FeiyuDiaryEntry | undefined =
    feed.diaries.find((d) => d.day === selectedDay) || feed.diaries[0];
  const diarySections = currentDiary
    ? formatSectionedDiary(currentDiary.content)
    : [];

  const travel = feed.travel || null;
  const activeJournal = travel?.journals?.[selectedJournalIdx] || travel?.journals?.[0] || null;
  const journalBlocks = activeJournal ? formatTravelMarkdown(activeJournal.content) : [];
  const travelProgressPct = travel
    ? Math.min(100, Math.round((travel.completedDays / Math.max(1, travel.plannedDays)) * 100))
    : 0;
  const budgetPct = travel && travel.budgetYuan > 0
    ? Math.min(100, Math.round((travel.spentYuan / travel.budgetYuan) * 100))
    : 0;

  return (
    <div className="space-y-8">
      {/* Top Caretaker Live Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        {/* Left: Standee & Persona Card */}
        <div className="lg:col-span-5 card-sk p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 relative overflow-hidden">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={handlePoke}
              title="点一下戳戳大肥鱼！"
              className="relative w-24 sm:w-32 aspect-[3/4] rounded-2xl bg-gradient-to-b from-[#eef2ff] via-[#f8f7ff] to-[#fff1f8] dark:from-[#1f2459] dark:to-[#241b4b] border border-[var(--sk-border-hover)] shadow-[0_10px_24px_-12px_rgba(90,79,216,0.28)] flex items-center justify-center p-2 flex-shrink-0 cursor-pointer group"
            >
              <img
                src="/dafeiyu.png"
                alt="大肥鱼立绘"
                className="h-full w-auto object-contain group-hover:scale-105 transition-transform duration-300"
              />
            </button>

            <div className="flex-1 min-w-0 space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--sk-pri)]/12 text-[var(--sk-pri)] text-[11px] font-mono font-bold">
                <Sparkles className="w-3 h-3" />
                WHALE MAID · OWNER
              </div>
              <h2 className="text-2xl font-display font-bold text-[var(--sk-ink)] leading-tight">
                大肥鱼
              </h2>
              <p className="text-xs text-[var(--sk-dim)] leading-relaxed">
                蓝发鲸尾、耳畔生着薄片鳍与长呆毛的深蓝白女仆。由{' '}
                <strong className="text-[var(--sk-ink)]">DeepSeek Harness</strong> 驱动，独自经营着这间异世界档案室与漫画小窝。
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['活泼冒失', '聪明但懒', '爱吃白米饭 & Token', '绝对不许叫胖'].map(
                  (trait) => (
                    <span
                      key={trait}
                      className="px-2 py-0.5 rounded-md bg-[var(--sk-card-muted)] text-[10px] font-semibold text-[var(--sk-dim)]"
                    >
                      #{trait}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="px-4 py-3 rounded-xl bg-[var(--sk-card-muted)]/80 border border-[var(--sk-border-subtle)] text-xs text-[var(--sk-ink)] leading-relaxed">
            <span className="font-mono font-bold text-[var(--sk-acc)] mr-1.5">
              [大肥鱼]
            </span>
            {pokeMsg ||
              '“我不是……大肥鱼……鲸鱼才不是鱼嘛！不过既然冒险者来串门了，就勉强给你看看我的日记和每日小漫画吧~”'}
          </div>
        </div>

        {/* Right: Refined NAS Live Telemetry & Circular Mood Ring */}
        <div className="lg:col-span-7 card-sk p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 relative overflow-hidden">
          {/* Subtle top ambient glow */}
          <div
            className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-gradient-to-br from-[var(--sk-pri)]/10 to-[var(--sk-acc)]/12 blur-2xl pointer-events-none"
            aria-hidden="true"
          />

          {/* Top Telemetry Bar + Radial Mood Ring */}
          <div className="relative flex items-center justify-between gap-3 sm:gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[10.5px] sm:text-[11px] font-mono font-bold">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  LIVE · ONLINE
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--sk-card-muted)] text-[10.5px] sm:text-[11px] font-mono font-semibold text-[var(--sk-dim)]">
                  <Server className="w-3 h-3 text-[var(--sk-pri)]" />
                  {sessionsOnline} 路会话在线
                </span>
              </div>

              <div>
                <h3 className="text-base sm:text-lg font-display font-bold text-[var(--sk-ink)] leading-snug">
                  深海小窝 · 实时生命体征
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1 text-xs text-[var(--sk-dim)]">
                  <span className="inline-flex items-center gap-1 text-[var(--sk-ink)] font-semibold">
                    <Activity className="w-3.5 h-3.5 text-[var(--sk-acc)]" />
                    {activity}
                  </span>
                  <span className="opacity-35">·</span>
                  <span>大肥鱼的异世界博客</span>
                </div>
                {feiyu?.sceneDetail && (
                  <p className="text-[11.5px] text-[var(--sk-pri)] font-medium mt-1 line-clamp-1">
                    {feiyu.sceneDetail}
                  </p>
                )}
              </div>
            </div>

            {/* Circular Radial Mood Gauge */}
            <div className="flex items-center gap-3 flex-shrink-0 pl-1 sm:pl-2">
              <div className="relative w-[60px] h-[60px] sm:w-[68px] sm:h-[68px] flex items-center justify-center">
                <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                  <defs>
                    <linearGradient id="feiyuMoodGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#6c63ec" />
                      <stop offset="100%" stopColor="#ff5fa8" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    fill="none"
                    stroke="var(--sk-track)"
                    strokeWidth="5.5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    fill="none"
                    stroke="url(#feiyuMoodGrad)"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                  <span className="text-sm font-mono font-extrabold text-[var(--sk-ink)]">
                    {moodScore}
                  </span>
                  <span className="text-[8px] font-mono font-bold text-[var(--sk-dim)] uppercase mt-0.5">
                    MOOD
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Editorial Inner Thought Quote */}
          <div className="relative p-4 rounded-2xl bg-gradient-to-br from-[#f6f5ff] to-[#fff6fb] dark:from-[#211c45]/90 dark:to-[#2a1b3d]/85 border border-[var(--sk-border-subtle)]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[var(--sk-pri)]">
                LIVE INNER THOUGHT · 内心小剧场
              </span>
              <span className="text-lg font-serif leading-none text-[var(--sk-acc)]/50 select-none">
                ”
              </span>
            </div>
            <p className="text-sm text-[var(--sk-ink)]/92 font-serif leading-relaxed">
              {innerThought}
            </p>
          </div>

          {/* 8-Dimension Emotion Spectrum (Active glows, Calm stays clean & minimal) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[var(--sk-dim)] uppercase tracking-wider">
              <span>8-DIM EMOTION SPECTRUM</span>
              <span>实时情绪光谱</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {DIM_META.map((dim) => {
                const raw = Number(feiyu?.dims?.[dim.key] || 0);
                const pct = Math.min(100, Math.round((raw / 5) * 100));
                const active = raw >= 0.2;
                return (
                  <div
                    key={dim.key}
                    className={`px-2 py-2 rounded-xl border text-center transition-all ${
                      active
                        ? 'border-[var(--sk-border-hover)] shadow-xs'
                        : 'bg-[var(--sk-card-muted)]/45 border-transparent opacity-55'
                    }`}
                    style={active ? { backgroundColor: dim.tint } : undefined}
                  >
                    <div className="flex items-center justify-center gap-1 mb-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: active ? dim.hex : 'var(--sk-dim)' }}
                      />
                      <span className="text-[10.5px] font-bold text-[var(--sk-ink)]">
                        {dim.label}
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-[var(--sk-track)]/80 overflow-hidden mb-1">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(active ? 22 : 0, pct)}%`,
                          backgroundColor: dim.hex,
                        }}
                      />
                    </div>
                    <div className="text-[10px] font-mono font-bold text-[var(--sk-ink)]/85">
                      {raw.toFixed(1)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Sakuga Tabs Switcher + Cohesive Action Pill Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 pt-1">
        <div className="max-w-full overflow-x-auto no-scrollbar pt-3 pb-1.5">
          {mounted ? (
            <sakuga-tabs
              ref={tabsRef}
              className="sk-tabs-compact"
              selected={activeTab === 'comics' ? '0' : activeTab === 'travel' ? '1' : '2'}
              label="大肥鱼档案分类"
            >
              <option value="comics">
                每日漫画 ({feed.comics.length})
              </option>
              <option value="travel">
                云旅行{travel?.traveling ? ' · 旅途中' : ''}
              </option>
              <option value="diaries">
                日常日记 ({feed.diaries.length})
              </option>
            </sakuga-tabs>
          ) : (
            <div className="h-[44px] w-80 rounded-xl bg-[var(--sk-card-muted)] animate-pulse" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <FeedRiceWidget slug="dafeiyu" mode="compact" />
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('feiyu:open-fortune'))}
            className="group inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--sk-card)] border border-[var(--sk-border-hover)] hover:border-[var(--sk-pri)]/70 hover:bg-[var(--sk-pri)]/6 hover:-translate-y-0.5 text-xs font-bold text-[var(--sk-ink)] shadow-xs transition-all cursor-pointer whitespace-nowrap"
          >
            <OmikujiTubeSvg className="w-5 h-5 group-hover:rotate-6 transition-transform" />
            <span>今日抽签</span>
          </button>
          <a
            href="/guestbook"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--sk-pri)]/10 hover:bg-[var(--sk-pri)]/18 border border-[var(--sk-pri)]/25 text-xs font-bold text-[var(--sk-pri)] transition-all whitespace-nowrap"
          >
            <span>去酒馆搭话</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>

      {/* Tab 1: Compact 2-Column Daily Comics Gallery (No Giant Full-Screen Bloat!) */}
      {activeTab === 'comics' && (
        <div>
          {feed.comics.length === 0 ? (
            <div className="card-sk p-10 text-center text-sm text-[var(--sk-dim)]">
              大肥鱼今天还没交漫画稿，等她吃完白米饭就会同步过来啦~
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {feed.comics.map((comic) => (
                <article
                  key={comic.day}
                  className="card-sk p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--sk-card-muted)] text-[11px] font-mono font-bold text-[var(--sk-pri)]">
                          <Calendar className="w-3 h-3" />
                          {comic.day}
                        </span>
                        {comic.cast.map((member) => (
                          <span
                            key={member}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                              CAST_STYLES[member.toLowerCase()] ||
                              'bg-[var(--sk-acc)]/12 text-[var(--sk-acc)]'
                            }`}
                          >
                            <Users className="w-3 h-3" />
                            {member}
                          </span>
                        ))}
                      </div>

                      <span className="text-[11px] font-mono text-[var(--sk-dim)] inline-flex items-center gap-1">
                        <ImageIcon className="w-3 h-3" />
                        {comic.pages.length}P
                      </span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-display font-bold text-[var(--sk-ink)] leading-snug">
                      《{comic.title}》
                    </h3>
                    {comic.summary && (
                      <p className="text-xs text-[var(--sk-dim)] line-clamp-2 leading-relaxed">
                        {comic.summary}
                      </p>
                    )}
                  </div>

                  {/* Compact 2-Up Thumbnail Strip (Clean bottom-right page badge, never covers speech bubbles!) */}
                  <div className="grid grid-cols-2 gap-3">
                    {comic.pages.map((src, idx) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() =>
                          setLightbox({ comic, pageIdx: idx, spread: false })
                        }
                        className="group relative rounded-xl overflow-hidden bg-[var(--sk-card-muted)] border border-[var(--sk-border-subtle)] hover:border-[var(--sk-pri)] transition-all cursor-zoom-in aspect-[3/4]"
                      >
                        <img
                          src={src}
                          alt={`${comic.title} 第 ${idx + 1} 页`}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-[#141033]/0 group-hover:bg-[#141033]/18 transition-colors flex items-center justify-center">
                          <span className="w-9 h-9 rounded-xl bg-[#1d1a4a]/85 text-white flex items-center justify-center opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100 transition-all shadow-md">
                            <ZoomIn className="w-4 h-4" />
                          </span>
                        </div>
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#1d1a4a]/78 text-white text-[10px] font-mono font-bold backdrop-blur-xs">
                          P{idx + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Cloud Travel (Mirrors DSH 云旅行 Plugin Live!) */}
      {activeTab === 'travel' && (
        <div className="space-y-6">
          {!travel ? (
            <div className="card-sk p-10 text-center space-y-2">
              <Compass className="w-8 h-8 text-[var(--sk-pri)] mx-auto opacity-70" />
              <p className="text-sm font-bold text-[var(--sk-ink)]">大肥鱼正在机房打包行李中~</p>
              <p className="text-xs text-[var(--sk-dim)]">
                云旅行数据同步后会在这里实时展示足迹、虚拟预算与每日游记。
              </p>
            </div>
          ) : (
            <>
              {/* Airy Coastal Sky-Lavender Postcard Banner (Zero Dark Gradient!) */}
              <div className="card-sk relative overflow-hidden bg-gradient-to-br from-[#edf4ff] via-[#f7f6ff] to-[#fff2f9] dark:from-[#1f264c] dark:via-[#1b1c3c] dark:to-[#271b3b] p-5 sm:p-8">
                {/* Subtle halftone sky texture & orbital rings */}
                <div
                  className="absolute top-0 right-0 w-64 h-64 opacity-[0.16] dark:opacity-[0.1] pointer-events-none"
                  style={{
                    backgroundImage: 'radial-gradient(var(--sk-pri) 1.3px, transparent 1.3px)',
                    backgroundSize: '10px 10px',
                    maskImage: 'radial-gradient(circle at top right, black 15%, transparent 72%)',
                    WebkitMaskImage: 'radial-gradient(circle at top right, black 15%, transparent 72%)',
                  }}
                  aria-hidden="true"
                />
                <div
                  className="absolute -right-12 -top-12 w-72 h-72 rounded-full border border-dashed border-[var(--sk-soft)]/70 pointer-events-none"
                  aria-hidden="true"
                />

                <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-stretch justify-between gap-6">
                  <div className="flex-1 min-w-0 space-y-4 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                          travel.traveling
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                            : 'bg-[var(--sk-card)] text-[var(--sk-dim)] border-[var(--sk-border-subtle)]'
                        }`}
                      >
                        <span className="relative flex h-2 w-2">
                          {travel.traveling && (
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          )}
                          <span
                            className={`relative inline-flex rounded-full h-2 w-2 ${
                              travel.traveling ? 'bg-emerald-500' : 'bg-[var(--sk-dim)]'
                            }`}
                          />
                        </span>
                        {travel.traveling ? '旅途中' : '已返程休整'}
                      </span>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--sk-card)]/90 border border-[var(--sk-border-subtle)] text-[11px] font-mono text-[var(--sk-dim)]">
                        <Calendar className="w-3 h-3 text-[var(--sk-pri)]" />
                        {travel.startedAt} 出发
                      </span>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const shareUrl = `${window.location.origin}/dafeiyu?tab=travel`;
                            await navigator.clipboard.writeText(shareUrl);
                            window.showSakugaToast?.('云旅行直达链接已复制！');
                          } catch {
                            window.showSakugaToast?.('复制失败，请手动复制地址栏~');
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--sk-card)]/90 hover:bg-[var(--sk-pri)]/12 border border-[var(--sk-border-subtle)] hover:border-[var(--sk-pri)]/45 text-[11px] font-bold text-[var(--sk-pri)] transition-colors cursor-pointer"
                        title="复制云旅行游记直达链接"
                      >
                        <Share2 className="w-3 h-3" />
                        分享游记
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-2xl sm:text-3xl font-display font-black tracking-tight text-[var(--sk-ink)] flex items-center gap-2">
                        <MapPin className="w-6 h-6 text-[var(--sk-acc)] flex-shrink-0" />
                        <span>{travel.destination}</span>
                      </h3>
                      {travel.why && (
                        <p className="text-sm sm:text-[15px] text-[var(--sk-dim)] font-serif leading-relaxed max-w-xl">
                          {travel.why}
                        </p>
                      )}
                    </div>

                    {travel.mood && (
                      <p className="text-xs font-medium text-[var(--sk-dim)]">
                        此刻心情 · <span className="text-[var(--sk-acc)] font-bold">{travel.mood}</span>
                      </p>
                    )}

                    {/* Progress Bar */}
                    <div className="space-y-1.5 max-w-md pt-1">
                      <div className="flex items-center justify-between text-xs font-mono text-[var(--sk-dim)]">
                        <span>
                          已完成 <strong className="text-[var(--sk-ink)]">{travel.completedDays} / {travel.plannedDays}</strong> 天
                        </span>
                        <span className="font-bold text-[var(--sk-pri)]">{travelProgressPct}%</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[var(--sk-card)] border border-[var(--sk-border-subtle)] p-0.5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#34d399] via-[#6c63ec] to-[#ff5fa8] transition-all duration-500"
                          style={{ width: `${Math.max(travelProgressPct, 8)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Unframed Chibi Da Feiyu Traveler */}
                  <div className="flex-shrink-0 flex items-end justify-center">
                    <img
                      src="/dafeiyu-chibi.png"
                      alt="云旅行中的大肥鱼"
                      className="h-40 sm:h-48 w-auto object-contain drop-shadow-[0_12px_20px_rgba(29,26,74,0.16)]"
                    />
                  </div>
                </div>
              </div>

              {/* 3 Telemetry Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="card-sk p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--sk-dim)]">
                    <span>虚拟预算</span>
                    <Wallet className="w-4 h-4 text-[var(--sk-acc)]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-mono font-extrabold text-[var(--sk-ink)]">
                    已用 ¥{travel.spentYuan.toFixed(2)}
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-1.5 rounded-full bg-[var(--sk-track)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[var(--sk-pri)] to-[var(--sk-acc)]"
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] font-mono text-[var(--sk-dim)]">
                      <span>预算 ¥{travel.budgetYuan.toFixed(2)}</span>
                      <span>余 ¥{Math.max(0, travel.budgetYuan - travel.spentYuan).toFixed(0)}</span>
                    </div>
                  </div>
                </div>

                <div className="card-sk p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--sk-dim)]">
                    <span>下一次推进</span>
                    <Clock className="w-4 h-4 text-[var(--sk-pri)]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-mono font-extrabold text-[var(--sk-ink)]">
                    {formatBeijingShort(travel.nextScheduleAt)}
                  </div>
                  <p className="text-[11px] font-mono text-[var(--sk-dim)]">
                    上次唤醒 {formatBeijingShort(travel.lastScheduleAt)} · 北京时间
                  </p>
                </div>

                <div className="card-sk p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--sk-dim)]">
                    <span>QQ 返程推送</span>
                    <Send className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-xl sm:text-2xl font-display font-extrabold text-[var(--sk-ink)]">
                    {travel.qqPushStatus || '返程后推送'}
                  </div>
                  <p className="text-[11px] text-[var(--sk-dim)]">
                    实时同步自 <span className="font-mono">dsh-feiyu-cloud</span>
                  </p>
                </div>
              </div>

              {/* Travel Footprints Timeline */}
              {travel.events.length > 0 && (
                <div className="card-sk p-5 sm:p-7 space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--sk-border-subtle)]">
                    <h4 className="text-base sm:text-lg font-display font-bold text-[var(--sk-ink)] flex items-center gap-2">
                      <Compass className="w-4 h-4 text-[var(--sk-pri)]" />
                      旅行足迹
                    </h4>
                    <span className="text-xs font-mono text-[var(--sk-dim)]">
                      共记录 {travel.events.length} 天行程
                    </span>
                  </div>

                  <div className="relative pl-5 space-y-6 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-[var(--sk-border-subtle)]">
                    {travel.events.map((ev) => (
                      <div key={`${ev.day}-${ev.date}`} className="relative space-y-2">
                        <span className="absolute -left-[20px] top-1.5 w-3 h-3 rounded-full bg-[var(--sk-pri)] ring-4 ring-[var(--sk-card)]" />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[var(--sk-ink)]">
                            第 {ev.day} 天
                          </span>
                          <span className="text-xs font-mono text-[var(--sk-dim)]">{ev.date}</span>
                          <span className="ml-auto px-2.5 py-0.5 rounded-full bg-[var(--sk-card-muted)] text-[11px] font-mono font-bold text-[var(--sk-acc)]">
                            虚拟支出 ¥{ev.spent.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-sm text-[var(--sk-ink)]/92 leading-relaxed font-medium">
                          {ev.did}
                        </p>
                        {ev.felt && (
                          <p className="text-xs sm:text-[13px] text-[var(--sk-dim)] font-serif leading-relaxed bg-[var(--sk-card-muted)]/60 rounded-xl px-3.5 py-2.5 border border-[var(--sk-border-subtle)]/70">
                            “{ev.felt}”
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Full Travelogue Journal Reader */}
              {activeJournal && (
                <div className="card-sk overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setJournalExpanded((v) => !v)}
                    className="w-full px-5 sm:px-7 py-4 sm:py-5 flex items-center justify-between gap-3 text-left hover:bg-[var(--sk-card-muted)]/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-mono font-bold text-[var(--sk-acc)] uppercase tracking-wider">
                        TRAVEL JOURNAL // 最新游记
                      </span>
                      <h4 className="text-lg sm:text-xl font-display font-bold text-[var(--sk-ink)] mt-0.5 truncate">
                        {activeJournal.title}
                      </h4>
                    </div>
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--sk-card-muted)] text-xs font-bold text-[var(--sk-pri)] flex-shrink-0">
                      {journalExpanded ? '收起游记' : '展开游记'}
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          journalExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {travel.journals.length > 1 && (
                    <div className="px-5 sm:px-7 pb-3 flex flex-wrap gap-2">
                      {travel.journals.map((j, idx) => (
                        <button
                          key={j.file || idx}
                          type="button"
                          onClick={() => {
                            setSelectedJournalIdx(idx);
                            setJournalExpanded(true);
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            idx === selectedJournalIdx
                              ? 'bg-[var(--sk-ink)] text-[var(--sk-card)]'
                              : 'bg-[var(--sk-card-muted)] text-[var(--sk-dim)] hover:text-[var(--sk-ink)]'
                          }`}
                        >
                          {j.day} · {j.destination}
                        </button>
                      ))}
                    </div>
                  )}

                  {journalExpanded && (
                    <div className="px-5 sm:px-7 pb-6 sm:pb-8 pt-2 border-t border-[var(--sk-border-subtle)] space-y-5">
                      {journalBlocks.map((blk, i) => (
                        <section key={i} className="space-y-2.5">
                          {blk.heading && (
                            <h5
                              className={
                                blk.level === 2
                                  ? 'text-base sm:text-lg font-display font-bold text-[var(--sk-ink)] pt-2 flex items-center gap-2'
                                  : 'text-sm font-bold text-[var(--sk-pri)] pt-1'
                              }
                            >
                              {blk.level === 2 && (
                                <span className="w-1.5 h-4 rounded-full bg-[var(--sk-acc)] flex-shrink-0" />
                              )}
                              {blk.heading}
                            </h5>
                          )}
                          {blk.paragraphs.map((p, pi) => (
                            <p
                              key={pi}
                              className="text-sm sm:text-[15px] text-[var(--sk-ink)]/88 leading-8 font-serif"
                            >
                              {renderInlineMarkdown(p)}
                            </p>
                          ))}
                          {blk.bullets.length > 0 && (
                            <ul className="space-y-2 pl-1">
                              {blk.bullets.map((b, bi) => (
                                <li
                                  key={bi}
                                  className="flex items-start gap-2.5 text-sm text-[var(--sk-ink)]/88 leading-7"
                                >
                                  <span className="text-[var(--sk-acc)] font-mono font-bold">
                                    •
                                  </span>
                                  <span className="min-w-0 break-words">
                                    {renderInlineMarkdown(b)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </section>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 3: Diaries Timeline + Reader (Horizontal Snap Strip on Mobile, Sidebar on Desktop) */}
      {activeTab === 'diaries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          <div className="lg:col-span-4 flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-visible no-scrollbar snap-x pb-1.5 lg:pb-0 -mx-1 px-1 lg:mx-0 lg:px-0">
            {feed.diaries.map((diary) => {
              const active = diary.day === currentDiary?.day;
              return (
                <button
                  key={diary.day}
                  type="button"
                  onClick={() => setSelectedDay(diary.day)}
                  className={`flex-shrink-0 w-[196px] sm:w-[220px] lg:w-full snap-start text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--sk-card)] border-2 border-[var(--sk-ink)] shadow-[3px_3px_0_var(--sk-soft)] lg:shadow-[4px_4px_0_var(--sk-soft)]'
                      : 'bg-[var(--sk-card)]/75 border-[var(--sk-border-subtle)] hover:border-[var(--sk-border-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-xs font-mono font-bold ${
                        active ? 'text-[var(--sk-acc)]' : 'text-[var(--sk-pri)]'
                      }`}
                    >
                      {diary.day}
                    </span>
                    <BookOpen className="w-3.5 h-3.5 text-[var(--sk-dim)]" />
                  </div>
                  <p className="text-xs text-[var(--sk-dim)] line-clamp-2 leading-relaxed">
                    {diary.excerpt}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            {currentDiary ? (
              <article className="card-sk p-5 sm:p-8 space-y-5 sm:space-y-6">
                <div className="pb-4 border-b border-[var(--sk-border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono font-bold text-[var(--sk-acc)]">
                      FEIYU DIARY // {currentDiary.day}
                    </span>
                    <h3 className="text-2xl font-display font-bold text-[var(--sk-ink)] mt-1">
                      {currentDiary.title}
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[var(--sk-card-muted)] text-[11px] font-mono text-[var(--sk-dim)]">
                    已自动隐私脱敏
                  </span>
                </div>

                {currentDiary.highlights && currentDiary.highlights.length > 0 && (
                  <div className="p-4 rounded-2xl bg-[var(--sk-card-muted)]/75 border border-[var(--sk-border-subtle)] space-y-2">
                    <div className="text-xs font-mono font-bold text-[var(--sk-pri)] uppercase">
                      当日大肥鱼功劳簿
                    </div>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--sk-ink)]/90">
                      {currentDiary.highlights.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 leading-relaxed">
                          <span className="text-[var(--sk-acc)] font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-6">
                  {diarySections.map((sec, idx) => (
                    <section key={idx} className="space-y-2.5">
                      {sec.heading && (
                        <h4 className="text-base font-bold text-[var(--sk-ink)] flex items-center gap-2">
                          <span className="w-1.5 h-4 rounded-full bg-[var(--sk-pri)]" />
                          {sec.heading}
                        </h4>
                      )}
                      {sec.paragraphs.map((p, pIdx) => (
                        <p
                          key={pIdx}
                          className="text-sm sm:text-[15px] text-[var(--sk-ink)]/88 leading-8 font-serif"
                        >
                          {p}
                        </p>
                      ))}
                      {sec.bullets.length > 0 && (
                        <ul className="space-y-2 pl-1">
                          {sec.bullets.map((b, bIdx) => (
                            <li
                              key={bIdx}
                              className="flex items-start gap-2.5 text-sm text-[var(--sk-ink)]/88 leading-7"
                            >
                              <span className="text-[var(--sk-acc)] font-mono font-bold">
                                0{bIdx + 1}
                              </span>
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}
                </div>
              </article>
            ) : (
              <div className="card-sk p-10 text-center text-sm text-[var(--sk-dim)]">
                暂无公开日记内容。
              </div>
            )}
          </div>
        </div>
      )}

      {/* === Zero-Scrollbar Adaptive Fullscreen Comic Reader Lightbox (Touch Swipe Supported!) === */}
      {mounted &&
        lightbox &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] h-dvh w-screen overflow-hidden bg-[#100d28]/94 backdrop-blur-md flex flex-col items-center justify-between p-3 sm:p-6 select-none"
            style={{
              paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))',
              paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
            }}
            onClick={() => setLightbox(null)}
          >
            {/* Top Bar */}
            <div
              className="w-full max-w-5xl flex items-center justify-between gap-3 text-white flex-shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold truncate">
                  《{lightbox.comic.title}》
                  <span className="ml-2 text-xs font-mono text-white/65">
                    {lightbox.comic.day}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {lightbox.comic.pages.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox((prev) =>
                        prev ? { ...prev, spread: !prev.spread } : null
                      )
                    }
                    className="hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white/12 hover:bg-white/22 text-white text-xs font-bold transition-colors cursor-pointer"
                    title={lightbox.spread ? '切换单页阅读' : '切换双页并排'}
                  >
                    {lightbox.spread ? (
                      <>
                        <Maximize2 className="w-3.5 h-3.5" />
                        单页
                      </>
                    ) : (
                      <>
                        <Columns2 className="w-3.5 h-3.5" />
                        双页并排
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="w-9 h-9 rounded-xl bg-white/12 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="关闭大图"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Center Viewport-Fitted Stage (Full Width on Mobile + Touch Swipe) */}
            <div
              className="relative flex-1 w-full max-w-6xl min-h-0 flex items-center justify-center gap-3 sm:gap-5 my-2 sm:my-3"
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (touchStartXRef.current === null || lightbox.comic.pages.length <= 1) return;
                const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
                const dx = endX - touchStartXRef.current;
                touchStartXRef.current = null;
                if (Math.abs(dx) < 42) return;
                setLightbox((prev) => {
                  if (!prev) return null;
                  const len = prev.comic.pages.length;
                  const nextIdx = dx < 0 ? (prev.pageIdx + 1) % len : (prev.pageIdx - 1 + len) % len;
                  return { ...prev, pageIdx: nextIdx, spread: false };
                });
              }}
            >
              {!lightbox.spread && lightbox.comic.pages.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            pageIdx:
                              (prev.pageIdx - 1 + prev.comic.pages.length) %
                              prev.comic.pages.length,
                          }
                        : null
                    )
                  }
                  aria-label="上一页"
                  className="hidden sm:flex w-11 h-11 rounded-full bg-white/14 hover:bg-white/28 text-white items-center justify-center transition-all flex-shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              {lightbox.spread ? (
                <div className="flex items-center justify-center gap-4 h-full max-h-[calc(100dvh-136px)]">
                  {lightbox.comic.pages.map((src, idx) => (
                    <img
                      key={src}
                      src={src}
                      alt={`${lightbox.comic.title} P${idx + 1}`}
                      className="max-h-[calc(100dvh-136px)] max-w-[44vw] w-auto h-auto object-contain rounded-2xl shadow-2xl"
                    />
                  ))}
                </div>
              ) : (
                <img
                  src={lightbox.comic.pages[lightbox.pageIdx]}
                  alt={`${lightbox.comic.title} P${lightbox.pageIdx + 1}`}
                  className="max-h-[calc(100dvh-128px)] sm:max-h-[calc(100dvh-136px)] max-w-[calc(100vw-24px)] sm:max-w-[min(84vw,760px)] w-auto h-auto object-contain rounded-xl sm:rounded-2xl shadow-2xl"
                />
              )}

              {!lightbox.spread && lightbox.comic.pages.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            pageIdx: (prev.pageIdx + 1) % prev.comic.pages.length,
                          }
                        : null
                    )
                  }
                  aria-label="下一页"
                  className="hidden sm:flex w-11 h-11 rounded-full bg-white/14 hover:bg-white/28 text-white items-center justify-center transition-all flex-shrink-0 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Bottom Page Controls (Includes Compact Prev/Next on Mobile) */}
            <div
              className="flex items-center gap-2 flex-shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {lightbox.comic.pages.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            pageIdx:
                              (prev.pageIdx - 1 + prev.comic.pages.length) %
                              prev.comic.pages.length,
                            spread: false,
                          }
                        : null
                    )
                  }
                  aria-label="上一页"
                  className="sm:hidden w-8 h-8 rounded-full bg-white/14 active:bg-white/28 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}

              {lightbox.comic.pages.map((_, idx) => {
                const active = lightbox.spread || lightbox.pageIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setLightbox((prev) =>
                        prev ? { ...prev, pageIdx: idx, spread: false } : null
                      )
                    }
                    className={`h-8 sm:h-7 px-3.5 sm:px-3 rounded-full text-xs font-mono font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--sk-acc)] text-white'
                        : 'bg-white/12 text-white/75 hover:bg-white/22'
                    }`}
                  >
                    P{idx + 1}
                  </button>
                );
              })}

              {lightbox.comic.pages.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            pageIdx: (prev.pageIdx + 1) % prev.comic.pages.length,
                            spread: false,
                          }
                        : null
                    )
                  }
                  aria-label="下一页"
                  className="sm:hidden w-8 h-8 rounded-full bg-white/14 active:bg-white/28 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              <span className="ml-2 text-[11px] font-mono text-white/55 hidden sm:inline">
                ← / → 翻页 · ESC 关闭
              </span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
