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

interface Palette {
  bg0: string;
  bg1: string;
  bg2: string;
  dot: string;
  shadow: string;
  bar0: string;
  bar1: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  pillDot: string;
  watermarkFill: string;
  ring0: string;
  ring1: string;
}

const PALETTES: Record<string, Palette> = {
  default: {
    bg0: '#f6f5ff',
    bg1: '#eef0ff',
    bg2: '#fdebf6',
    dot: '#5a4fd8',
    shadow: '#c7c3ff',
    bar0: '#5a4fd8',
    bar1: '#ff5fa8',
    pillBg: '#f1efff',
    pillBorder: '#5a4fd8',
    pillText: '#5a4fd8',
    pillDot: '#ff5fa8',
    watermarkFill: '#5a4fd8',
    ring0: '#5a4fd8',
    ring1: '#ff5fa8',
  },
  hot: {
    bg0: '#fff6fb',
    bg1: '#f5f2ff',
    bg2: '#eaf6ff',
    dot: '#6c63ec',
    shadow: '#f5c2df',
    bar0: '#ff5fa8',
    bar1: '#6c63ec',
    pillBg: '#fff0f7',
    pillBorder: '#ff5fa8',
    pillText: '#d63384',
    pillDot: '#6c63ec',
    watermarkFill: '#ff5fa8',
    ring0: '#ff5fa8',
    ring1: '#6c63ec',
  },
  spring: {
    bg0: '#f2fcf6',
    bg1: '#f7f6ff',
    bg2: '#fff0f6',
    dot: '#34a87a',
    shadow: '#bde8d4',
    bar0: '#34a87a',
    bar1: '#ff7bb0',
    pillBg: '#ecfaf3',
    pillBorder: '#34a87a',
    pillText: '#217a56',
    pillDot: '#ff7bb0',
    watermarkFill: '#34a87a',
    ring0: '#34a87a',
    ring1: '#ff7bb0',
  },
  summer: {
    bg0: '#eef8ff',
    bg1: '#f4f6ff',
    bg2: '#fff6e8',
    dot: '#3b82f6',
    shadow: '#bddbff',
    bar0: '#3b82f6',
    bar1: '#f59e0b',
    pillBg: '#ebf5ff',
    pillBorder: '#3b82f6',
    pillText: '#2563eb',
    pillDot: '#f59e0b',
    watermarkFill: '#3b82f6',
    ring0: '#3b82f6',
    ring1: '#f59e0b',
  },
  autumn: {
    bg0: '#fff8ef',
    bg1: '#fff3f6',
    bg2: '#f6f3ff',
    dot: '#d97706',
    shadow: '#f6d2ad',
    bar0: '#f59e0b',
    bar1: '#ec4899',
    pillBg: '#fff4e5',
    pillBorder: '#e08420',
    pillText: '#b45309',
    pillDot: '#ec4899',
    watermarkFill: '#d97706',
    ring0: '#e08420',
    ring1: '#ec4899',
  },
  winter: {
    bg0: '#f0f5ff',
    bg1: '#f6f5ff',
    bg2: '#fceef8',
    dot: '#5c6bf0',
    shadow: '#c4d2ff',
    bar0: '#5c6bf0',
    bar1: '#8b5cf6',
    pillBg: '#eef2ff',
    pillBorder: '#5c6bf0',
    pillText: '#434fd1',
    pillDot: '#ff5fa8',
    watermarkFill: '#5c6bf0',
    ring0: '#5c6bf0',
    ring1: '#a78bfa',
  },
};

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const theme = url.searchParams.get('theme') || 'default';
  const season = url.searchParams.get('season') || '';
  const term = (url.searchParams.get('term') || '').slice(0, 6);
  const order = (url.searchParams.get('order') || '').slice(0, 4);
  const title = (url.searchParams.get('title') || '大肥鱼の异世界').slice(0, 72);
  const subtitle = (
    url.searchParams.get('subtitle') || '记录每日漫画、云旅行、追番与异世界日常微光（鲸鱼才不是鱼！）'
  ).slice(0, 120);
  const tag = (url.searchParams.get('tag') || 'WHALE MAID ARCHIVE').slice(0, 30);

  const pal =
    theme === 'solar' && PALETTES[season]
      ? PALETTES[season]
      : theme === 'hot'
      ? PALETTES.hot
      : PALETTES.default;

  const isSolar = theme === 'solar' && Boolean(term);
  const titleMaxChars = isSolar ? 14 : 18;
  const titleLines = wrapLines(title, titleMaxChars, 2);
  const subLines = wrapLines(subtitle, isSolar ? 25 : 32, 2);

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="92" y="${258 + idx * 70}" fill="#1d1a4a" font-size="${isSolar ? 50 : 54}" font-weight="900" font-family="'Plus Jakarta Sans','Noto Sans SC',system-ui,sans-serif">${escapeXml(line)}</text>`
    )
    .join('');

  const subYBase = titleLines.length > 1 ? 398 : 340;
  const subSvg = subLines
    .map(
      (line, idx) =>
        `<text x="92" y="${subYBase + idx * 38}" fill="#5b5785" font-size="24" font-weight="500" font-family="'Noto Serif SC','Noto Sans SC',serif">${escapeXml(line)}</text>`
    )
    .join('');

  const solarSealSvg = isSolar
    ? `
  <!-- Solar Term Vertical Artbook Stamp -->
  <g transform="translate(888, 108)">
    <rect x="0" y="0" width="204" height="346" rx="30" fill="${pal.pillBg}" stroke="${pal.pillBorder}" stroke-opacity="0.35" stroke-width="2.5"/>
    <rect x="12" y="12" width="180" height="322" rx="22" fill="none" stroke="${pal.pillBorder}" stroke-opacity="0.28" stroke-width="1.5" stroke-dasharray="6 6"/>
    <text x="102" y="64" text-anchor="middle" fill="${pal.pillText}" font-size="18" font-weight="800" font-family="'JetBrains Mono',monospace" letter-spacing="3">NO.${escapeXml(order || '01')} / 24</text>
    <text x="102" y="178" text-anchor="middle" fill="#1d1a4a" font-size="88" font-weight="900" font-family="'Noto Serif SC','Songti SC',serif">${escapeXml(term.slice(0, 1))}</text>
    <text x="102" y="284" text-anchor="middle" fill="${pal.pillText}" font-size="88" font-weight="900" font-family="'Noto Serif SC','Songti SC',serif">${escapeXml(term.slice(1, 2))}</text>
  </g>`
    : theme === 'hot'
    ? `
  <!-- Daily Hot Radar Ornament -->
  <g transform="translate(930, 140)" opacity="0.92">
    <circle cx="80" cy="80" r="88" fill="${pal.pillBg}" stroke="${pal.pillBorder}" stroke-opacity="0.25" stroke-width="2"/>
    <circle cx="80" cy="80" r="56" fill="none" stroke="${pal.ring1}" stroke-opacity="0.32" stroke-width="2" stroke-dasharray="6 6"/>
    <circle cx="80" cy="80" r="24" fill="${pal.bar0}" fill-opacity="0.16" stroke="${pal.bar0}" stroke-width="2.5"/>
    <circle cx="80" cy="80" r="7" fill="${pal.bar0}"/>
    <text x="80" y="210" text-anchor="middle" fill="${pal.pillText}" font-size="16" font-weight="800" font-family="'JetBrains Mono',monospace">HOT RADAR</text>
  </g>`
    : '';

  const tagWidth = Math.min(430, Math.max(180, tag.length * 15 + 58));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.bg0}"/>
      <stop offset="55%" stop-color="${pal.bg1}"/>
      <stop offset="100%" stop-color="${pal.bg2}"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${pal.bar0}"/>
      <stop offset="100%" stop-color="${pal.bar1}"/>
    </linearGradient>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.5" fill="${pal.dot}" fill-opacity="0.13"/>
    </pattern>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#dots)"/>

  <!-- Decorative pastel orbit rings -->
  <circle cx="1060" cy="140" r="220" fill="none" stroke="${pal.ring0}" stroke-opacity="0.12" stroke-width="2"/>
  <circle cx="1060" cy="140" r="150" fill="none" stroke="${pal.ring1}" stroke-opacity="0.16" stroke-width="2" stroke-dasharray="8 8"/>

  <!-- Soft offset shadow + airy Sakuga artbook card -->
  <rect x="64" y="58" width="1084" height="524" rx="34" fill="${pal.shadow}" fill-opacity="0.72"/>
  <rect x="52" y="46" width="1084" height="524" rx="34" fill="#ffffff" stroke="#1d1a4a" stroke-opacity="0.88" stroke-width="4"/>

  <!-- Top accent bar -->
  <rect x="92" y="92" width="160" height="8" rx="4" fill="url(#accent)"/>

  <!-- Tag pill -->
  <rect x="92" y="122" width="${tagWidth}" height="42" rx="21" fill="${pal.pillBg}" stroke="${pal.pillBorder}" stroke-opacity="0.55" stroke-width="2"/>
  <circle cx="116" cy="143" r="6" fill="${pal.pillDot}"/>
  <text x="134" y="150" fill="${pal.pillText}" font-size="18" font-weight="800" font-family="'JetBrains Mono','Noto Sans SC',monospace">${escapeXml(tag)}</text>

  ${solarSealSvg}

  <!-- Title & Subtitle -->
  ${titleSvg}
  ${subSvg}

  <!-- Bottom footer -->
  <line x1="92" y1="496" x2="1096" y2="496" stroke="#e8e6f8" stroke-width="2"/>
  <text x="92" y="540" fill="#1d1a4a" font-size="24" font-weight="900" font-family="'Plus Jakarta Sans',sans-serif">DaFeiyu<tspan fill="#ff5fa8">.World</tspan></text>
  <text x="305" y="539" fill="#7773a3" font-size="18" font-weight="600" font-family="'JetBrains Mono','Noto Sans SC',monospace">www.sunoiny.online · 大肥鱼的异世界档案室</text>
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000',
    },
  });
};
