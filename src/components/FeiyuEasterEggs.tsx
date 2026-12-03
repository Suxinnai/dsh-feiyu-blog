import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { getGuestProfile } from '../lib/guest-profile';

interface FortuneEntry {
  rank: string;
  badgeCls: string;
  poem: string;
  good: string;
  avoid: string;
  luckyItem: string;
}

const FORTUNES: FortuneEntry[] = [
  {
    rank: '干饭大吉',
    badgeCls: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    poem: '热气腾腾白米饭，万事顺遂无烦恼！今天灵感和胃口都会拉满哦~',
    good: '多吃一碗白米饭、写下新想法、看一集治愈番',
    avoid: '空腹改代码、说大肥鱼胖',
    luckyItem: '刚出锅的白米饭 🍚',
  },
  {
    rank: '摸鱼特吉',
    badgeCls: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40',
    poem: '深海微风吹过呆毛，今天效率翻倍，剩下的时间可以理直气壮摸鱼！',
    good: '逛小红书找灵感、给大肥鱼留言、听轻音乐',
    avoid: '熬夜内耗、忘记保存进度',
    luckyItem: '冰镇海盐汽水 🫧',
  },
  {
    rank: '星咏大吉',
    badgeCls: 'bg-pink-400/20 text-pink-200 border-pink-300/40',
    poem: '异世界星光正落在你肩上，卡壳许久的难题今天会突然冒出妙解！',
    good: '开启新副本、分享作品、偶遇一篇旧日志',
    avoid: '自我怀疑、半夜重构',
    luckyItem: '蓝色鲸鱼发卡 🐋',
  },
  {
    rank: '云旅中吉',
    badgeCls: 'bg-sky-400/20 text-sky-200 border-sky-300/40',
    poem: '海风与远方都在等你，哪怕不出门，心里也能装下一整片晴朗海岸。',
    good: '看大肥鱼云游记、出门散步吹风、拍张天空照',
    avoid: '一直盯着屏幕不眨眼',
    luckyItem: '便携云旅行相机 📷',
  },
  {
    rank: '傲娇小吉',
    badgeCls: 'bg-violet-400/20 text-violet-200 border-violet-300/40',
    poem: '哼、虽然嘴上不承认，但今天其实有悄悄的好运正在向你靠近呢！',
    good: '夸大肥鱼可爱、喝杯热茶、早点钻进被窝',
    avoid: '叫鲸鱼是鱼、戳大肥鱼呆毛超过 5 次',
    luckyItem: '四格漫画手账本 📒',
  },
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getBeijingDateKey(): string {
  const bjt = new Date(Date.now() + 8 * 3600_000);
  return bjt.toISOString().slice(0, 10);
}

export default function FeiyuEasterEggs() {
  const [mounted, setMounted] = useState(false);
  const [fortuneOpen, setFortuneOpen] = useState(false);
  const [fortuneIdx, setFortuneIdx] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [antiFatMsg, setAntiFatMsg] = useState<string | null>(null);
  const [bubbles, setBubbles] = useState<Array<{ id: number; left: number; size: number; dur: number; delay: number }>>([]);

  useEffect(() => {
    setMounted(true);

    const openFortune = () => {
      const profile = getGuestProfile();
      const seed = `${getBeijingDateKey()}:${profile?.nickname || 'adventurer'}`;
      setFortuneIdx(hashSeed(seed) % FORTUNES.length);
      setFortuneOpen(true);
      const fx = (window as unknown as { SakugaFX?: any }).SakugaFX;
      if (fx?.kira) {
        fx.kira(window.innerWidth * 0.5, window.innerHeight * 0.35, { r: 16 });
      }
    };

    let antiFatTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerAntiFat = (ev: Event) => {
      const detail = (ev as CustomEvent<{ reason?: string }>).detail;
      setAntiFatMsg(
        detail?.reason || '💢 违禁词警报！鲸鱼是流线型海洋哺乳动物，才不是鱼，更不是胖！！'
      );
      const fx = (window as unknown as { SakugaFX?: any }).SakugaFX;
      if (fx?.sfx) {
        fx.sfx('don', window.innerWidth * 0.5, 130, { size: 110, rot: -0.06, ...(fx.hollow?.() || {}) });
        fx.shards?.(window.innerWidth * 0.5, 130, { n: 10, speed: 240, size: 7, life: 0.85, arc: 6.28, grav: 240 });
      }
      if (antiFatTimer) clearTimeout(antiFatTimer);
      antiFatTimer = setTimeout(() => setAntiFatMsg(null), 3800);
    };

    let bubbleTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerBubbles = () => {
      const next = Array.from({ length: 22 }, (_, i) => ({
        id: Date.now() + i,
        left: Math.round(4 + Math.random() * 92),
        size: Math.round(16 + Math.random() * 26),
        dur: Number((2.2 + Math.random() * 1.8).toFixed(2)),
        delay: Number((Math.random() * 0.9).toFixed(2)),
      }));
      setBubbles(next);
      window.showSakugaToast?.('🐋 解锁隐藏彩蛋：深海秘境泡泡雨！');
      const fx = (window as unknown as { SakugaFX?: any }).SakugaFX;
      if (fx?.kira) {
        for (let i = 0; i < 4; i++) {
          fx.kira(window.innerWidth * (0.2 + i * 0.2), window.innerHeight * 0.5, { r: 14 });
        }
      }
      if (bubbleTimer) clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => setBubbles([]), 4500);
    };

    // Konami Code: ↑↑↓↓←→←→BA
    const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let kPos = 0;
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === konami[kPos]) {
        kPos++;
        if (kPos === konami.length) {
          kPos = 0;
          triggerBubbles();
        }
      } else {
        kPos = 0;
      }
    };

    window.addEventListener('feiyu:open-fortune', openFortune);
    window.addEventListener('feiyu:anti-fat', triggerAntiFat);
    window.addEventListener('feiyu:whale-bubbles', triggerBubbles);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('feiyu:open-fortune', openFortune);
      window.removeEventListener('feiyu:anti-fat', triggerAntiFat);
      window.removeEventListener('feiyu:whale-bubbles', triggerBubbles);
      window.removeEventListener('keydown', onKeyDown);
      if (antiFatTimer) clearTimeout(antiFatTimer);
      if (bubbleTimer) clearTimeout(bubbleTimer);
    };
  }, []);

  const rerollFortune = () => {
    setShaking(true);
    setTimeout(() => {
      setFortuneIdx((cur) => (cur + 1 + Math.floor(Math.random() * (FORTUNES.length - 1))) % FORTUNES.length);
      setShaking(false);
    }, 320);
  };

  if (!mounted) return null;

  const fortune = FORTUNES[fortuneIdx];

  return createPortal(
    <>
      {/* 1. Anti-Fat Tsundere Comic Banner */}
      {antiFatMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[140] w-[calc(100%-24px)] max-w-lg animate-comic-pop pointer-events-none">
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#1d1a4a] text-white border-2 border-[#ff5fa8] shadow-[6px_6px_0_rgba(255,95,168,0.45)]">
            <img
              src="/dafeiyu-avatar.png"
              alt="炸毛的大肥鱼"
              className="w-11 h-11 rounded-xl border-2 border-white/80 object-cover flex-shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-mono font-extrabold text-[#ff88be] tracking-wider uppercase">
                DAFEIYU ALERT // 炸毛警告
              </div>
              <p className="text-xs sm:text-sm font-bold leading-snug">{antiFatMsg}</p>
            </div>
          </div>
        </div>
      )}

      {/* 2. Deep-Sea Whale Bubble Shower */}
      {bubbles.length > 0 && (
        <div className="fixed inset-0 z-[130] pointer-events-none overflow-hidden" aria-hidden="true">
          <style>{`
            @keyframes feiyuBubbleRise {
              0% { transform: translateY(105vh) scale(0.6); opacity: 0; }
              15% { opacity: 0.9; }
              85% { opacity: 0.85; }
              100% { transform: translateY(-12vh) scale(1.15); opacity: 0; }
            }
          `}</style>
          {bubbles.map((b) => (
            <span
              key={b.id}
              className="absolute bottom-0 rounded-full border-2 border-sky-300/70 bg-gradient-to-tr from-[#6c63ec]/25 via-sky-200/35 to-white/70 backdrop-blur-[1px] flex items-center justify-center text-[10px]"
              style={{
                left: `${b.left}%`,
                width: `${b.size}px`,
                height: `${b.size}px`,
                animation: `feiyuBubbleRise ${b.dur}s ease-out ${b.delay}s forwards`,
              }}
            >
              {b.size > 34 ? '🐋' : ''}
            </span>
          ))}
        </div>
      )}

      {/* 3. Daily Fortune Shrine Slip Modal */}
      {fortuneOpen && (
        <div
          className="fixed inset-0 z-[135] bg-[#141033]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFortuneOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="大肥鱼今日签筒"
            className={`w-full max-w-md rounded-3xl overflow-hidden bg-[var(--sk-card)] border-[2.4px] border-[var(--sk-ink)] shadow-[8px_10px_0_var(--sk-soft)] animate-comic-pop transition-transform ${
              shaking ? 'scale-95 rotate-1' : ''
            }`}
          >
            {/* Ocean Shrine Top */}
            <div className="relative px-6 py-5 bg-gradient-to-br from-[#1d2752] via-[#2c3a74] to-[#231b4a] text-white">
              <button
                type="button"
                onClick={() => setFortuneOpen(false)}
                aria-label="关闭签筒"
                className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5">
                <img
                  src="/dafeiyu-chibi.png"
                  alt="大肥鱼签筒"
                  className="h-16 w-auto object-contain drop-shadow-md flex-shrink-0"
                />
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-mono tracking-widest text-white/70 uppercase">
                    {getBeijingDateKey()} · 异世界御神签
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-display font-black tracking-tight">
                      {fortune.rank}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${fortune.badgeCls}`}>
                      大肥鱼亲签
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Slip Body */}
            <div className="p-6 space-y-4">
              <p className="text-sm sm:text-[15px] font-serif text-[var(--sk-ink)] leading-relaxed bg-[var(--sk-card-muted)]/70 p-4 rounded-2xl border border-[var(--sk-border-subtle)]">
                「{fortune.poem}」
              </p>

              <div className="grid grid-cols-1 gap-2.5 text-xs">
                <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/8 border border-emerald-500/20">
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold flex-shrink-0">
                    宜
                  </span>
                  <span className="text-[var(--sk-ink)]/90 leading-relaxed">{fortune.good}</span>
                </div>
                <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-500/8 border border-rose-500/20">
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold flex-shrink-0">
                    忌
                  </span>
                  <span className="text-[var(--sk-ink)]/90 leading-relaxed">{fortune.avoid}</span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)]/60">
                  <span className="font-mono text-[var(--sk-dim)] font-bold">今日幸运物</span>
                  <span className="font-bold text-[var(--sk-pri)]">{fortune.luckyItem}</span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={rerollFortune}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--sk-card-muted)] hover:bg-[var(--sk-pri)]/12 text-xs font-bold text-[var(--sk-ink)] hover:text-[var(--sk-pri)] transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${shaking ? 'animate-spin' : ''}`} />
                  再摇一签
                </button>
                <button
                  type="button"
                  onClick={() => setFortuneOpen(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--sk-ink)] text-[var(--sk-card)] text-xs font-bold hover:bg-[var(--sk-pri)] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  收下好运
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
