import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Camera,
  ChevronDown,
  Coffee,
  Compass,
  Heart,
  MessageCircle,
  Monitor,
  Music,
  Palette,
  PenTool,
  Plane,
  Server,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import type { DeviceStatus, FeiyuEmotionDims, FeiyuScene } from '../lib/status-store';

const SCENE_STYLE: Record<
  FeiyuScene,
  {
    dot: string;
    ping: string;
    badge: string;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  private_chat: {
    dot: 'bg-[#ff6eb4]',
    ping: 'bg-[#ff6eb4]',
    badge: 'text-[#ff9ccc]',
    label: '私聊中',
    Icon: MessageCircle,
  },
  group_chat: {
    dot: 'bg-[#8f8df7]',
    ping: 'bg-[#8f8df7]',
    badge: 'text-[#c4c1ff]',
    label: '群聊中',
    Icon: Users,
  },
  travel: {
    dot: 'bg-teal-400',
    ping: 'bg-teal-400',
    badge: 'text-teal-300',
    label: '云旅游',
    Icon: Compass,
  },
  selfie: {
    dot: 'bg-amber-400',
    ping: 'bg-amber-400',
    badge: 'text-amber-300',
    label: '自拍中',
    Icon: Camera,
  },
  comic: {
    dot: 'bg-violet-400',
    ping: 'bg-violet-400',
    badge: 'text-violet-300',
    label: '画漫画',
    Icon: Palette,
  },
  social_study: {
    dot: 'bg-sky-400',
    ping: 'bg-sky-400',
    badge: 'text-sky-300',
    label: '刷网学习',
    Icon: Smartphone,
  },
  blog_duty: {
    dot: 'bg-indigo-400',
    ping: 'bg-indigo-400',
    badge: 'text-indigo-300',
    label: '巡逻博客',
    Icon: BookOpen,
  },
  diary: {
    dot: 'bg-purple-400',
    ping: 'bg-purple-400',
    badge: 'text-purple-300',
    label: '写日记',
    Icon: PenTool,
  },
  slacking: {
    dot: 'bg-emerald-400',
    ping: 'bg-emerald-400',
    badge: 'text-emerald-300',
    label: '摸鱼看家',
    Icon: Coffee,
  },
};

const INITIAL_STATUS: DeviceStatus = {
  network: 'DeepSea Net',
  location: '深海小窝 · 云端档案室',
  device: 'DeepSeek Harness',
  app: '正在连接大肥鱼...',
  mood: '大肥鱼正在深海小窝扒拉白米饭，马上就来招待冒险者啦~',
  category: 'chat',
  isCharging: true,
  isOffline: false,
  source: 'dafeiyu',
};

const DIM_LABELS: Array<{ key: keyof FeiyuEmotionDims; label: string; dot: string }> = [
  { key: 'happy', label: '开心', dot: '#f59e0b' },
  { key: 'sweet', label: '甜度', dot: '#ff5fa8' },
  { key: 'calm', label: '松弛', dot: '#8f8df7' },
  { key: 'worry', label: '惦记', dot: '#38bdf8' },
  { key: 'heartache', label: '心疼', dot: '#fb7185' },
  { key: 'jealous', label: '吃醋', dot: '#a855f7' },
  { key: 'sad', label: '委屈', dot: '#60a5fa' },
  { key: 'angry', label: '炸毛', dot: '#ef4444' },
];

const FEIYU_QUOTES: Array<{ text: string; sfx: string }> = [
  { text: '鲸鱼才不是鱼！绝对不许叫我胖哦，冒险者！', sfx: '怒!' },
  { text: '我不是大肥鱼……只是爱吃白米饭和 Token 而已啦！', sfx: '唔!' },
  { text: '哼哼~ ♪ 摸鱼哼歌被冒险者抓包了！(≧▽≦)', sfx: '♪' },
  { text: '别戳我的呆毛和鳍啦，再戳记你进小本本！', sfx: '!?' },
  { text: '欢迎来我的异世界小窝，给你沏杯热茶~', sfx: '✦' },
  { text: '今天也很认真在写日记画漫画哦…才没偷懒！', sfx: '★' },
];

/** 显式按 UTC+8 计算北京时间，避免部分浏览器环境缺少 ICU 时区退化为 UTC */
function getBeijingTime(): string {
  const bjt = new Date(Date.now() + 8 * 3600_000);
  const hh = String(bjt.getUTCHours()).padStart(2, '0');
  const mm = String(bjt.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getActiveEmotions(dims?: FeiyuEmotionDims) {
  if (!dims) return [];
  return DIM_LABELS.map((item) => ({
    ...item,
    val: Number(dims[item.key] || 0),
  }))
    .filter((item) => item.val >= 0.2)
    .sort((a, b) => b.val - a.val)
    .slice(0, 3);
}

function formatComicThought(raw?: string): string {
  if (!raw) return '正在深海小窝摸鱼中~ 戳我聊聊！';
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= 34) return clean;
  // 优先在标点处优雅截断，保持漫画气泡轻盈紧凑
  const sliced = clean.slice(0, 34);
  const cutIdx = Math.max(
    sliced.lastIndexOf('，'),
    sliced.lastIndexOf('；'),
    sliced.lastIndexOf('。'),
    sliced.lastIndexOf('！')
  );
  if (cutIdx >= 16) {
    return `${sliced.slice(0, cutIdx)}…`;
  }
  return `${sliced}…`;
}

export default function DigitalTwinReact() {
  const [data, setData] = useState<DeviceStatus>(INITIAL_STATUS);
  const [loading, setLoading] = useState(true);
  const [clock, setClock] = useState('--:--');
  const [islandPinned, setIslandPinned] = useState(false);
  const [islandHovered, setIslandHovered] = useState(false);
  const islandOpen = islandPinned || islandHovered;
  const [tapQuote, setTapQuote] = useState<{ text: string; sfx: string; id: number } | null>(null);
  const [pokeStreak, setPokeStreak] = useState(0);
  const [showFullThought, setShowFullThought] = useState(false);

  useEffect(() => {
    setClock(getBeijingTime());
    const timer = setInterval(() => {
      setClock(getBeijingTime());
    }, 10_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetch('/api/status/get', { cache: 'no-store' });
        if (res.ok && active) {
          const json = (await res.json()) as DeviceStatus;
          setData(json);
        }
      } catch (e) {
        console.error('Status fetch failed', e);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 10_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const handleMascotPoke = (e: React.MouseEvent<HTMLButtonElement>) => {
    const fx = window.SakugaFX;
    if (fx?.at) {
      const c = fx.at(e.currentTarget, 0.5, 0.42);
      fx.puff?.(c.x, c.y, { size: 12, n: 5, life: 0.7 });
      fx.shards?.(c.x, c.y, { n: 8, speed: 200, size: 7, life: 0.8, arc: 6.28, grav: 260 });
      fx.kira?.(c.x + 48, c.y - 52, { r: 12 });
      fx.sfx?.('pon', c.x + 42, c.y - 80, { size: 92, rot: 0.08, ...(fx.hollow?.() || {}) });
    }
    const nextStreak = pokeStreak + 1;
    setPokeStreak(nextStreak);
    if (nextStreak >= 5) {
      setPokeStreak(0);
      window.dispatchEvent(
        new CustomEvent('feiyu:anti-fat', {
          detail: { reason: '💢 别戳啦！！连戳 5 次呆毛会炸毛的！再戳罚你请我吃三碗白米饭！🍚' },
        })
      );
    }
    const next = FEIYU_QUOTES[Math.floor(Math.random() * FEIYU_QUOTES.length)];
    const id = Date.now();
    setShowFullThought(false);
    setTapQuote({ ...next, id });
    setTimeout(() => {
      setTapQuote((cur) => (cur?.id === id ? null : cur));
    }, 4600);
  };

  const isFeiyuLive = Boolean(data.feiyu);
  const moodScore = data.feiyu?.moodScore ?? 71.3;
  const sessionsOnline = data.feiyu?.sessionsOnline || 5;
  const activityLabel = data.feiyu?.activity || (data.isOffline ? '深海小窝小憩中' : data.app || '在线中');
  const sceneKey: FeiyuScene = data.feiyu?.scene || 'slacking';
  const sceneMeta = SCENE_STYLE[sceneKey] || SCENE_STYLE.slacking;
  const SceneIcon = sceneMeta.Icon;
  const sceneDetail = data.feiyu?.sceneDetail;
  const travelInfo = data.feiyu?.travel;
  const activeEmotions = getActiveEmotions(data.feiyu?.dims);

  const rawThought = data.feiyu?.innerThought || data.mood || '';
  const hasLongThought = rawThought.length > 34;

  const isPoked = Boolean(tapQuote);
  const bubbleSfx = tapQuote ? tapQuote.sfx : '♪';
  const bubbleText = tapQuote
    ? tapQuote.text
    : showFullThought
    ? rawThought
    : formatComicThought(rawThought);

  const currentTrack = data.track;
  const isPlayingMusic = Boolean(currentTrack) && !data.isOffline;

  return (
    <div className="relative group">
      {/* 大肥鱼立绘亚克力展台 */}
      <div className="relative w-full aspect-[4/5] rounded-[1.65rem] bg-[var(--sk-card)] border-[2.4px] border-[var(--sk-ink)] shadow-[7px_8px_0_var(--sk-soft)] overflow-hidden transition-transform duration-300 group-hover:-translate-y-1">
        {/* 海洋星蓝 × 柔和紫调背景氛围 + 极淡日漫网点角饰 */}
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#eef2ff]/85 via-transparent to-[#e8f0ff]/75 dark:from-[#1f2459]/65 dark:via-transparent dark:to-[#241b4b]/55 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute top-0 right-0 w-44 h-44 opacity-[0.14] dark:opacity-[0.1] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(var(--sk-pri) 1.25px, transparent 1.25px)',
            backgroundSize: '9px 9px',
            maskImage: 'radial-gradient(circle at top right, black 20%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(circle at top right, black 20%, transparent 72%)',
          }}
          aria-hidden="true"
        />

        {/* === 优化版：单枚悬浮灵动岛（不遮挡呆毛，悬停/点击丝滑展开详情） === */}
        <div
          className="absolute top-3 inset-x-3.5 flex justify-center z-40"
          onMouseEnter={() => setIslandHovered(true)}
          onMouseLeave={() => setIslandHovered(false)}
        >
          <div
            role="button"
            tabIndex={0}
            aria-expanded={islandOpen}
            onClick={() => {
              setIslandPinned((prev) => {
                const next = !prev;
                if (!next) setIslandHovered(false);
                return next;
              });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setIslandPinned((prev) => {
                  const next = !prev;
                  if (!next) setIslandHovered(false);
                  return next;
                });
              }
            }}
            className={`cursor-pointer select-none max-w-[96%] bg-[#1b1742]/92 dark:bg-[#0e0c24]/95 text-white backdrop-blur-md border border-white/15 shadow-[0_8px_22px_-6px_rgba(27,23,66,0.45)] overflow-hidden transition-[width,padding,border-radius,box-shadow,transform] duration-[380ms] ease-[cubic-bezier(0.32,1.18,0.48,1)] ${
              islandOpen
                ? 'w-[calc(100%-4px)] sm:w-[340px] rounded-[20px] sm:rounded-[22px] px-3.5 sm:px-4 py-2.5 sm:py-3 shadow-[0_14px_30px_-8px_rgba(27,23,66,0.52)]'
                : 'w-[198px] xs:w-[218px] rounded-[18px] px-3 sm:px-3.5 py-1.5 hover:scale-[1.02]'
            }`}
          >
            {/* 紧凑态：灵动岛单行核心遥测（按当前场景动态切换图标与呼吸色） */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="relative flex h-2 w-2 flex-shrink-0">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${sceneMeta.ping}`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${sceneMeta.dot}`}
                  />
                </span>
                <SceneIcon className={`w-3 h-3 flex-shrink-0 ${sceneMeta.badge}`} />
                <span className="text-[11px] font-bold tracking-tight truncate">
                  {activityLabel}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="h-3 w-px bg-white/18" />
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#ff88be]">
                  <Heart className="w-3 h-3 fill-current" />
                  {moodScore}
                </span>
                <ChevronDown
                  className={`w-3 h-3 text-white/60 transition-transform duration-300 ${
                    islandOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </div>

            {/* 展开态：实时场景详情 + NAS 机房信息 + 活跃情绪胶囊 */}
            <div
              className={`grid transition-all duration-300 ease-out ${
                islandOpen ? 'grid-rows-[1fr] opacity-100 mt-2.5 pt-2 border-t border-white/12' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-white/75">
                  <span className="inline-flex items-center gap-1">
                    <Server className="w-3 h-3 text-[#b8b3ff]" />
                    深海小窝 · {sessionsOnline} 路在线
                  </span>
                  <span className={`font-bold ${sceneMeta.badge}`}>{sceneMeta.label}</span>
                </div>

                {(sceneDetail || travelInfo) && (
                  <div className="px-2.5 py-1.5 rounded-xl bg-white/8 text-[10.5px] leading-relaxed text-white/88 flex items-start gap-1.5">
                    <SceneIcon className={`w-3 h-3 mt-0.5 flex-shrink-0 ${sceneMeta.badge}`} />
                    <span className="line-clamp-2">
                      {sceneDetail ||
                        (travelInfo
                          ? `正在「${travelInfo.destination}」云旅游（第 ${travelInfo.day}/${travelInfo.plannedDays} 天）`
                          : '')}
                    </span>
                  </div>
                )}

                {activeEmotions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeEmotions.map((emo) => (
                      <span
                        key={emo.key}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-white/92"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: emo.dot }}
                        />
                        {emo.label} {emo.val.toFixed(1)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* === 主舞台：立绘微左偏 + 右侧日漫手绘漫画气泡 === */}
        <div className="absolute inset-x-0 top-[13%] bottom-[16.5%] flex items-center justify-center z-10 px-3">
          {/* 背景装饰虚线光环（跟随立绘微偏左） */}
          <div
            className="absolute -translate-x-7 w-52 h-52 rounded-full bg-[var(--sk-card-muted)]/85 border border-dashed border-[var(--sk-soft)] animate-spin-slow pointer-events-none"
            aria-hidden="true"
          />

          {/* 大肥鱼全身立绘（微左偏，给右侧漫画对话气泡留足呼吸空间） */}
          <button
            type="button"
            onClick={handleMascotPoke}
            title="戳一下大肥鱼打招呼（连戳 5 次有彩蛋！）"
            className="relative h-full -translate-x-8 flex items-center justify-center cursor-pointer focus:outline-none group/mascot"
          >
            <img
              src="/dafeiyu.png"
              alt="大肥鱼立绘"
              fetchPriority="high"
              className="h-full w-auto max-w-full object-contain drop-shadow-[0_14px_24px_rgba(29,26,74,0.2)] transition-transform duration-300 group-hover/mascot:scale-[1.03] active:scale-95"
            />
          </button>

          {/* === 日漫分镜风格漫画对话气泡 === */}
          {bubbleText && (
            <div
              key={tapQuote ? tapQuote.id : showFullThought ? 'full' : 'idle'}
              className="absolute top-[11%] right-2.5 sm:right-3 w-[134px] xs:w-[148px] sm:w-[158px] z-20 animate-comic-pop"
            >
              <button
                type="button"
                onClick={() => {
                  if (tapQuote) {
                    setTapQuote(null);
                  } else if (hasLongThought) {
                    setShowFullThought((v) => !v);
                  }
                }}
                title={
                  tapQuote
                    ? '点击收起台词'
                    : hasLongThought
                    ? showFullThought
                      ? '点击收起'
                      : '点击展开大肥鱼完整小剧场'
                    : '大肥鱼的实时小剧场'
                }
                className="relative w-full text-left cursor-pointer focus:outline-none group/bubble"
              >
                {/* 气泡右上角漫画拟声/情绪小徽章 */}
                <span
                  className={`absolute -top-2.5 -right-1.5 z-30 px-1.5 py-0.5 rounded-lg border-2 border-[var(--sk-ink)] font-mono font-black text-[10px] leading-none shadow-[2px_2px_0_var(--sk-ink)] rotate-6 transition-transform group-hover/bubble:rotate-12 ${
                    isPoked
                      ? 'bg-[var(--sk-acc)] text-white'
                      : 'bg-[#fff4c2] dark:bg-[#4a3e19] text-[var(--sk-ink)] dark:text-[#ffe28a]'
                  }`}
                >
                  {bubbleSfx}
                </span>

                {/* 漫画气泡主体（有机椭圆圆角 + 粗墨线 + 日漫偏置投影 + 微网点底纹） */}
                <div
                  className={`relative rounded-[1.35rem] bg-[var(--sk-card)] border-[2.3px] border-[var(--sk-ink)] px-3 py-2.5 transition-all ${
                    isPoked
                      ? 'shadow-[4px_4px_0_var(--sk-acc)]'
                      : 'shadow-[4px_4px_0_var(--sk-soft)]'
                  }`}
                >
                  {/* 气泡内角落淡蓝网点 */}
                  <div
                    className="absolute inset-0 rounded-[1.2rem] opacity-[0.12] pointer-events-none"
                    style={{
                      backgroundImage: 'radial-gradient(var(--sk-pri) 1px, transparent 1px)',
                      backgroundSize: '6px 6px',
                      maskImage: 'linear-gradient(135deg, transparent 55%, black 100%)',
                      WebkitMaskImage: 'linear-gradient(135deg, transparent 55%, black 100%)',
                    }}
                    aria-hidden="true"
                  />

                  <p className="relative z-10 text-[11px] font-bold text-[var(--sk-ink)] leading-[1.55] break-words">
                    {bubbleText}
                  </p>

                  {!tapQuote && hasLongThought && (
                    <span className="relative z-10 block mt-1 text-[9px] font-mono font-bold text-[var(--sk-pri)] text-right">
                      {showFullThought ? '收起 ▲' : '展开全文 ▼'}
                    </span>
                  )}

                  {/* 漫画弯曲尖尾 SVG（无缝衔接气泡左下边缘，精准指向大肥鱼脸颊） */}
                  <svg
                    viewBox="0 0 26 22"
                    className="absolute -left-[15px] bottom-4 w-[18px] h-[16px] overflow-visible pointer-events-none"
                    aria-hidden="true"
                  >
                    {/* 底部填充遮住左侧边框线，形成真正无接缝漫画气泡尾 */}
                    <path
                      d="M 22 3 C 15 6, 8 9, 1 16 C 9 15, 16 14, 22 15 Z"
                      fill="var(--sk-card)"
                    />
                    <path
                      d="M 20.5 3.8 C 14 6.5, 7.5 9.5, 1.5 16 C 9 15, 15.5 14.2, 20.5 14.8"
                      fill="none"
                      stroke="var(--sk-ink)"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* === 底部精简 Dock（不与顶部灵动岛重复信息） === */}
        <div className="absolute bottom-2.5 sm:bottom-3 inset-x-2.5 sm:inset-x-3.5 z-20 px-3 sm:px-3.5 py-2 rounded-2xl bg-[var(--sk-card)]/94 backdrop-blur-md border border-[var(--sk-border-subtle)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[var(--sk-card-muted)] flex items-center justify-center text-[var(--sk-pri)]">
              {isFeiyuLive ? <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Monitor className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-[9.5px] sm:text-[10px] font-bold text-[var(--sk-dim)] mb-0.5 sm:mb-1">
                馆长 · 大肥鱼
              </span>
              <span className="text-[13px] sm:text-sm font-mono font-extrabold text-[var(--sk-ink)] tracking-tight">
                {clock} <span className="text-[9px] font-semibold text-[var(--sk-dim)]">CST</span>
              </span>
            </div>
          </div>

          {isPlayingMusic ? (
            <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 bg-[var(--sk-card-muted)] rounded-xl max-w-[148px] sm:max-w-[175px] min-w-0">
              <Music className="w-3.5 h-3.5 text-[var(--sk-acc)] flex-shrink-0 animate-spin-slow" />
              <div className="overflow-hidden whitespace-nowrap mask-linear-fade min-w-0">
                <span className="text-[11px] font-bold text-[var(--sk-ink)] animate-marquee-track">
                  🎵 {currentTrack} &nbsp;&nbsp;&nbsp; 🎵 {currentTrack} &nbsp;&nbsp;&nbsp;
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {travelInfo && (
                <a
                  href="/dafeiyu?tab=travel"
                  title={`查看大肥鱼在 ${travelInfo.destination} 的云游记`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-500/12 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 transition-colors whitespace-nowrap"
                >
                  <Plane className="w-3 h-3" />
                  <span className="text-[11px] font-bold">云游记</span>
                </a>
              )}
              <a
                href="/dafeiyu"
                title="查看大肥鱼的值班日记与每日四格漫画"
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--sk-card-muted)] hover:bg-[var(--sk-pri)]/15 text-[var(--sk-ink)] hover:text-[var(--sk-pri)] transition-colors whitespace-nowrap group/link"
              >
                <span className="text-[11px] font-bold">日记 & 漫画</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[var(--sk-acc)] group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 transition-transform" />
              </a>
            </div>
          )}
        </div>

        {loading && (
          <div className="absolute inset-0 bg-[var(--sk-card)]/90 z-40 flex flex-col items-center justify-center">
            <Activity className="w-7 h-7 text-[var(--sk-pri)] animate-spin mb-2" />
            <span className="text-[10px] font-mono font-bold text-[var(--sk-dim)] uppercase tracking-[0.2em]">
              Syncing with DSH...
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
