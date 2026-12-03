import type { APIRoute } from 'astro';

export const prerender = false;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines: string[] = [];
  let cur = '';
  let weight = 0;
  for (const ch of clean) {
    const w = /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(ch) ? 2 : 1.05;
    if (weight + w > maxChars * 2 && cur) {
      lines.push(cur);
      cur = ch;
      weight = w;
      if (lines.length >= maxLines) break;
    } else {
      cur += ch;
      weight += w;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && clean.length > lines.join('').length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
  }
  return lines;
}

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const title = (url.searchParams.get('title') || '大肥鱼の异世界').slice(0, 72);
  const subtitle = (
    url.searchParams.get('subtitle') || '记录每日漫画、云旅行、追番与异世界日常微光（鲸鱼才不是鱼！）'
  ).slice(0, 120);
  const tag = (url.searchParams.get('tag') || 'WHALE MAID ARCHIVE').slice(0, 28);

  const titleLines = wrapLines(title, 18, 2);
  const subLines = wrapLines(subtitle, 32, 2);

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="92" y="${258 + idx * 72}" fill="#1d1a4a" font-size="56" font-weight="900" font-family="'Plus Jakarta Sans','Noto Sans SC',system-ui,sans-serif">${escapeXml(line)}</text>`
    )
    .join('');

  const subYBase = titleLines.length > 1 ? 404 : 344;
  const subSvg = subLines
    .map(
      (line, idx) =>
        `<text x="92" y="${subYBase + idx * 38}" fill="#5b5785" font-size="25" font-weight="500" font-family="'Noto Serif SC','Noto Sans SC',serif">${escapeXml(line)}</text>`
    )
    .join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f6f5ff"/>
      <stop offset="55%" stop-color="#eef0ff"/>
      <stop offset="100%" stop-color="#fdebf6"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#5a4fd8"/>
      <stop offset="100%" stop-color="#ff5fa8"/>
    </linearGradient>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.5" fill="#5a4fd8" fill-opacity="0.12"/>
    </pattern>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#dots)"/>

  <!-- Decorative orbit rings -->
  <circle cx="1060" cy="140" r="220" fill="none" stroke="#5a4fd8" stroke-opacity="0.12" stroke-width="2"/>
  <circle cx="1060" cy="140" r="150" fill="none" stroke="#ff5fa8" stroke-opacity="0.16" stroke-width="2" stroke-dasharray="8 8"/>

  <!-- Hard offset shadow + main Sakuga card -->
  <rect x="64" y="58" width="1084" height="524" rx="34" fill="#c7c3ff"/>
  <rect x="52" y="46" width="1084" height="524" rx="34" fill="#ffffff" stroke="#1d1a4a" stroke-width="5"/>

  <!-- Top accent bar -->
  <rect x="92" y="92" width="160" height="8" rx="4" fill="url(#accent)"/>

  <!-- Tag pill -->
  <rect x="92" y="122" width="${Math.min(360, Math.max(170, tag.length * 16 + 52))}" height="42" rx="21" fill="#f1efff" stroke="#5a4fd8" stroke-width="2"/>
  <circle cx="116" cy="143" r="6" fill="#ff5fa8"/>
  <text x="134" y="151" fill="#5a4fd8" font-size="18" font-weight="800" font-family="'JetBrains Mono','Noto Sans SC',monospace">${escapeXml(tag)}</text>

  <!-- Title & Subtitle -->
  ${titleSvg}
  ${subSvg}

  <!-- Bottom footer -->
  <line x1="92" y1="496" x2="1096" y2="496" stroke="#e8e6f8" stroke-width="2"/>
  <text x="92" y="540" fill="#1d1a4a" font-size="24" font-weight="900" font-family="'Plus Jakarta Sans',sans-serif">DaFeiyu<tspan fill="#ff5fa8">.World</tspan></text>
  <text x="305" y="539" fill="#7773a3" font-size="18" font-weight="600" font-family="'JetBrains Mono','Noto Sans SC',monospace">www.sunoiny.online · 大肥鱼的异世界小窝 🐋</text>
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000',
    },
  });
};
