import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { getGuestProfile } from '../lib/guest-profile';
import { OmikujiTubeSvg } from './FeiyuIcons';

interface FortuneEntry {
  rank: string;
  stampText: string;
  poem: string;
  good: string;
  avoid: string;
  luckyItem: string;
}

const FORTUNES: FortuneEntry[] = [
  {
    rank: '干饭大吉',
    stampText: '大吉',
    poem: '热气腾腾白米饭，万事顺遂无烦恼！今天灵感和胃口都会拉满哦~',
    good: '多吃一碗白米饭、写下新想法、看一集治愈番',
    avoid: '空腹改代码、说大肥鱼胖',
    luckyItem: '刚出锅的白米饭',
  },
  {
    rank: '摸鱼特吉',
    stampText: '特吉',
    poem: '深海微风吹过呆毛，今天效率翻倍，剩下的时间可以理直气壮摸鱼！',
    good: '逛小红书找灵感、给大肥鱼留言、听轻音乐',
    avoid: '熬夜内耗、忘记保存进度',
    luckyItem: '冰镇海盐汽水',
  },
  {
    rank: '星咏大吉',
    stampText: '大吉',
    poem: '异世界星光正落在你肩上，卡壳许久的难题今天会突然冒出妙解！',
    good: '开启新副本、分享作品、偶遇一篇旧日志',
    avoid: '自我怀疑、半夜重构',
    luckyItem: '蓝色鲸鱼发卡',
  },
  {
    rank: '云旅中吉',
    stampText: '中吉',
    poem: '海风与远方都在等你，哪怕不出门，心里也能装下一整片晴朗海岸。',
    good: '看大肥鱼云游记、出门散步吹风、拍张天空照',
    avoid: '一直盯着屏幕不眨眼',
    luckyItem: '便携云旅行相机',
  },
  {
    rank: '傲娇小吉',
    stampText: '小吉',
    poem: '哼、虽然嘴上不承认，但今天其实有悄悄的好运正在向你靠近呢！',
    good: '夸大肥鱼可爱、喝杯热茶、早点钻进被窝',
    avoid: '叫鲸鱼是鱼、戳大肥鱼呆毛超过 5 次',
    luckyItem: '四格漫画手账本',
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
      {/* 1. Anti-Fat Tsundere Airy Comic Alert Banner */}
      {antiFatMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[140] w-[calc(100%-24px)] max-w-lg animate-comic-pop pointer-events-none">
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[var(--sk-card)] text-[var(--sk-ink)] border-2 border-[var(--sk-acc)] shadow-[0_14px_32px_-12px_rgba(255,95,168,0.45)]">
            <img
              src="/dafeiyu-avatar.png"
              alt="炸毛的大肥鱼"
              className="w-11 h-11 rounded-xl border border-[var(--sk-acc)]/40 object-cover flex-shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-mono font-extrabold text-[var(--sk-acc)] tracking-wider uppercase">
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

      {/* 3. Authentic Pastel Japanese Washi Paper Omikuji Modal (Zero Dark Gradient!) */}
      {fortuneOpen && (
        <div
          className="fixed inset-0 z-[135] bg-[#1d1a4a]/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFortuneOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="大肥鱼今日签筒"
            className={`w-full max-w-[410px] rounded-3xl overflow-hidden bg-gradient-to-b from-[#fffdf9] via-[var(--sk-card)] to-[#f7f5ff] dark:from-[#211d40] dark:via-[#1b1838] dark:to-[#181533] border border-[var(--sk-border-hover)] shadow-[0_24px_60px_-20px_rgba(29,26,74,0.32)] p-3 animate-comic-pop transition-transform ${
              shaking ? 'scale-95 rotate-1' : ''
            }`}
          >
            {/* Delicate Japanese Washi Inner Frame */}
            <div className="relative rounded-[1.25rem] border border-dashed border-[var(--sk-acc)]/35 p-5 sm:p-6 space-y-5 overflow-hidden">
              {/* Subtle sakura corner halftone */}
              <div
                className="absolute top-0 right-0 w-36 h-36 opacity-[0.16] pointer-events-none"
                style={{
                  backgroundImage: 'radial-gradient(var(--sk-acc) 1.2px, transparent 1.2px)',
                  backgroundSize: '8px 8px',
                  maskImage: 'radial-gradient(circle at top right, black 15%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(circle at top right, black 15%, transparent 72%)',
                }}
                aria-hidden="true"
              />

              <button
                type="button"
                onClick={() => setFortuneOpen(false)}
                aria-label="关闭签筒"
                className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-[var(--sk-card)] border border-[var(--sk-border-subtle)] hover:border-[var(--sk-pri)] text-[var(--sk-dim)] hover:text-[var(--sk-ink)] flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Shrine Header + Vermilion Seal Stamp */}
              <div className="relative z-10 flex items-center gap-3.5 pr-8">
                <div className="w-14 h-14 rounded-2xl bg-[#fff3f8] dark:bg-[#331c31] border border-[#ffd0e6] dark:border-[#5e2f56] flex items-center justify-center flex-shrink-0">
                  <OmikujiTubeSvg className="w-10 h-10" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-[10.5px] font-mono font-bold tracking-[0.16em] text-[var(--sk-pri)] uppercase">
                    {getBeijingDateKey()} · 异世界御神签
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-display font-black text-[var(--sk-ink)] tracking-tight">
                      {fortune.rank}
                    </span>
                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md border-2 border-[#e11d74]/70 text-[#e11d74] dark:text-[#ff7eb9] text-[10px] font-serif font-black -rotate-6">
                      {fortune.stampText}
                    </span>
                  </div>
                </div>
              </div>

              {/* Poem Box with mini Da Feiyu peeking */}
              <div className="relative z-10 flex items-center gap-3 p-4 rounded-2xl bg-[var(--sk-card-muted)]/65 border border-[var(--sk-border-subtle)]">
                <img
                  src="/dafeiyu-chibi.png"
                  alt="大肥鱼签灵"
                  className="h-16 w-auto object-contain flex-shrink-0 drop-shadow-sm"
                />
                <p className="text-sm font-serif text-[var(--sk-ink)]/92 leading-relaxed">
                  「{fortune.poem}」
                </p>
              </div>

              {/* Good / Avoid / Lucky Item */}
              <div className="relative z-10 space-y-2 text-xs">
                <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/8 border border-emerald-500/20">
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 font-bold flex-shrink-0">
                    宜
                  </span>
                  <span className="text-[var(--sk-ink)]/90 leading-relaxed">{fortune.good}</span>
                </div>
                <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-500/8 border border-rose-500/20">
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500/18 text-rose-700 dark:text-rose-300 font-bold flex-shrink-0">
                    忌
                  </span>
                  <span className="text-[var(--sk-ink)]/90 leading-relaxed">{fortune.avoid}</span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--sk-card-muted)]/65 border border-[var(--sk-border-subtle)]/70">
                  <span className="font-mono text-[var(--sk-dim)] font-bold">今日幸运物</span>
                  <span className="font-bold text-[var(--sk-pri)]">{fortune.luckyItem}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="relative z-10 pt-1 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={rerollFortune}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--sk-card)] border border-[var(--sk-border-subtle)] hover:border-[var(--sk-pri)] text-xs font-bold text-[var(--sk-ink)] hover:text-[var(--sk-pri)] transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${shaking ? 'animate-spin' : ''}`} />
                  再摇一签
                </button>
                <button
                  type="button"
                  onClick={() => setFortuneOpen(false)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#6c63ec] to-[#ff5fa8] text-white text-xs font-bold shadow-[0_6px_16px_-6px_rgba(108,99,236,0.5)] hover:brightness-105 transition-all cursor-pointer"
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
