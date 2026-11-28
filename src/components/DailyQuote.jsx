import React, { useState, useEffect } from 'react';
import { Quote, RefreshCw } from 'lucide-react';

const FALLBACK_QUOTE =
  '喜欢把日常写成微光，把思绪折成风。 /&/ 愿在时光里慢慢生长，与你不期而遇。';

export const DailyQuote = () => {
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchQuote = async () => {
    setLoading(true);
    try {
      const response = await fetch('https://api.bugpk.com/api/yiyan');
      if (!response.ok) throw new Error('Failed to fetch quote');
      const data = await response.text();
      setQuote(data || FALLBACK_QUOTE);
      setError(null);
    } catch (err) {
      setQuote(FALLBACK_QUOTE);
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuote();
  }, []);

  return (
    <div className="my-8 p-6 card-sk-ink relative overflow-hidden group">
      <div className="absolute top-2 right-4 opacity-10 pointer-events-none text-[var(--sk-pri)]">
        <Quote size={72} />
      </div>

      <div className="relative z-10">
        {loading ? (
          <div className="flex items-center gap-3 text-[var(--sk-dim)] animate-pulse text-sm font-bold">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>正在捕捉此时此刻的灵感...</span>
          </div>
        ) : (
          <>
            <div className="mb-4">
              {(quote || FALLBACK_QUOTE).split('/&/').map((part, index) => (
                <p
                  key={index}
                  className={
                    index === 0
                      ? 'text-lg md:text-xl font-serif font-bold text-[var(--sk-ink)] leading-relaxed mb-2'
                      : 'text-sm md:text-base text-[var(--sk-dim)] leading-relaxed'
                  }
                >
                  {part.trim()}
                </p>
              ))}
            </div>
            <div className="flex justify-between items-center pt-3 border-t-2 border-dashed border-[var(--sk-border-subtle)]">
              <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[var(--sk-acc)] font-black">
                Daily Quote {error ? '· Local' : ''}
              </span>
              <button
                type="button"
                onClick={fetchQuote}
                className="p-2 rounded-xl border-2 border-[var(--sk-ink)] bg-[var(--sk-card-muted)] text-[var(--sk-ink)] hover:bg-[var(--sk-acc)] hover:text-white transition-colors cursor-pointer"
                title="换一句"
                aria-label="换一句每日一言"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
