import React, { useEffect, useState } from 'react';
import { Eye, Sparkles, Utensils } from 'lucide-react';

interface Props {
  slug: string;
  mode?: 'article' | 'compact';
  trackView?: boolean;
}

const FEED_QUOTES = [
  '哇！白米饭真香，谢谢冒险者投喂！(๑´ڡ`๑)',
  '咕噜咕噜——干完这碗饭更有力气画漫画写日志啦！',
  '哼、才不是饿了呢……不过这碗白米饭我就勉强收下啦！',
  '补充碳水成功！再强调一遍，鲸鱼才不是鱼，也不许叫我胖！',
  '收到投喂！给你比个鲸鱼尾巴爱心 🐋♡',
];

export default function FeedRiceWidget({ slug, mode = 'article', trackView = false }: Props) {
  const [views, setViews] = useState<number | null>(null);
  const [rice, setRice] = useState<number>(0);
  const [globalRice, setGlobalRice] = useState<number>(18);
  const [feeding, setFeeding] = useState(false);
  const [fedCountLocal, setFedCountLocal] = useState(0);
  const [quote, setQuote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (trackView && typeof sessionStorage !== 'undefined') {
          const seenKey = `suxinnai_viewed_${slug}`;
          if (!sessionStorage.getItem(seenKey)) {
            sessionStorage.setItem(seenKey, '1');
            await fetch('/api/engage', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'view', slug }),
            }).catch(() => {});
          }
        }
        const res = await fetch(`/api/engage?slug=${encodeURIComponent(slug)}`, {
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          views?: number;
          rice?: number;
          globalRice?: number;
        };
        if (!active) return;
        setViews(Number(data.views || 0));
        setRice(Number(data.rice || 0));
        setGlobalRice(Number(data.globalRice || 18));
      } catch {
        // silent fallback
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug, trackView]);

  const handleFeed = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (feeding) return;
    setFeeding(true);

    const fx = (window as unknown as { SakugaFX?: any }).SakugaFX;
    if (fx?.at) {
      const c = fx.at(e.currentTarget, 0.5, 0.4);
      fx.puff?.(c.x, c.y, { size: 11, n: 6, life: 0.7 });
      fx.shards?.(c.x, c.y, { n: 8, speed: 190, size: 6, life: 0.75, arc: 6.28, grav: 240 });
      fx.kira?.(c.x + 26, c.y - 24, { r: 10 });
    }

    try {
      const res = await fetch('/api/engage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rice', slug }),
      });
      const data = (await res.json()) as { rice?: number; globalRice?: number; error?: string };
      if (!res.ok) {
        window.showSakugaToast?.(data.error || '大肥鱼吃太撑啦，歇会儿再喂~');
        return;
      }
      if (typeof data.rice === 'number') setRice(data.rice);
      if (typeof data.globalRice === 'number') setGlobalRice(data.globalRice);
      setFedCountLocal((n) => n + 1);
      const q = FEED_QUOTES[Math.floor(Math.random() * FEED_QUOTES.length)];
      setQuote(q);
      window.showSakugaToast?.('投喂白米饭 +1 🍚');
    } catch {
      window.showSakugaToast?.('网络开小差了，稍后再试~');
    } finally {
      setFeeding(false);
    }
  };

  if (mode === 'compact') {
    return (
      <div className="inline-flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleFeed}
          disabled={feeding}
          title={quote || '给大肥鱼投喂一碗白米饭 🍚'}
          className="group inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--sk-card)] border border-[var(--sk-border-hover)] hover:border-[var(--sk-acc)]/70 hover:bg-[var(--sk-acc)]/6 hover:-translate-y-0.5 active:translate-y-0 transition-all text-xs font-bold text-[var(--sk-ink)] shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <span className="text-sm leading-none group-hover:scale-110 transition-transform">🍚</span>
          <span>投喂白米饭</span>
          <span className="px-1.5 py-0.5 rounded-full bg-[var(--sk-acc)]/14 text-[var(--sk-acc)] font-mono text-[11px] font-extrabold leading-none">
            {globalRice}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="mt-8 card-sk p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-[var(--sk-ink)] bg-[var(--sk-card-muted)] flex-shrink-0 shadow-[2px_3px_0_var(--sk-soft)]">
          <img
            src="/dafeiyu-avatar.png"
            alt="大肥鱼"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--sk-dim)]">
            <span className="inline-flex items-center gap-1 font-bold text-[var(--sk-ink)]">
              <Eye className="w-3.5 h-3.5 text-[var(--sk-pri)]" />
              {views === null ? '—' : `${views} 次阅读`}
            </span>
            <span className="opacity-35">·</span>
            <span className="inline-flex items-center gap-1">
              <Utensils className="w-3 h-3 text-[var(--sk-acc)]" />
              全站已投喂 <strong className="text-[var(--sk-ink)]">{globalRice}</strong> 碗白米饭
            </span>
          </div>
          <p className="text-xs sm:text-[13px] font-serif text-[var(--sk-dim)] leading-relaxed">
            {quote || '觉得这篇日志有帮助的话，顺手投喂大肥鱼一碗白米饭吧！'}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleFeed}
        disabled={feeding}
        className="flex-shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--sk-ink)] text-[var(--sk-card)] border-2 border-[var(--sk-ink)] shadow-[3px_4px_0_var(--sk-soft)] hover:bg-[var(--sk-pri)] hover:border-[var(--sk-pri)] hover:-translate-y-0.5 active:translate-y-0 transition-all text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
      >
        <span className="text-base leading-none">🍚</span>
        <span>投喂白米饭{fedCountLocal > 0 ? ` ×${fedCountLocal}` : ''}</span>
        <span className="px-2 py-0.5 rounded-lg bg-white/15 font-mono text-xs font-extrabold">
          {rice}
        </span>
        <Sparkles className="w-3.5 h-3.5 text-[#ffd7ec]" />
      </button>
    </div>
  );
}
