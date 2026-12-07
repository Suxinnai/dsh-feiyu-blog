import type { APIRoute } from 'astro';
import fs from 'node:fs';
import path from 'node:path';

export const prerender = false;

let cachedChibiDataUri: string | null | undefined;

function getFeiyuChibiDataUri(): string | null {
  if (cachedChibiDataUri !== undefined) return cachedChibiDataUri;
  const candidates = [
    path.join(process.cwd(), 'public', 'dafeiyu-chibi.png'),
    path.join(process.cwd(), 'dist', 'client', 'dafeiyu-chibi.png'),
    path.join(process.cwd(), '.vercel', 'output', 'static', 'dafeiyu-chibi.png'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const buf = fs.readFileSync(filePath);
        cachedChibiDataUri = `data:image/png;base64,${buf.toString('base64')}`;
        return cachedChibiDataUri;
      }
    } catch {
      // try next candidate
    }
  }
  cachedChibiDataUri = null;
  return null;
}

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
  const tag = (url.searchParams.get('tag') || 'WHALE MAID ARCHIVE').slice(0, 32);

  const pal =
    theme === 'solar' && PALETTES[season]
      ? PALETTES[season]
      : theme === 'hot'
      ? PALETTES.hot
      : PALETTES.default;

  const chibiUri = getFeiyuChibiDataUri();
  const isSolar = theme === 'solar' && Boolean(term);
  const hasVisualRight = isSolar || theme === 'hot' || Boolean(chibiUri);
  const titleMaxChars = hasVisualRight ? 11 : 18;
  const titleLines = wrapLines(title, titleMaxChars, 2);
  const subLines = wrapLines(subtitle, hasVisualRight ? 18 : 32, 2);

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="110" y="${258 + idx * 66}" fill="#1d1a4a" font-size="${hasVisualRight ? 44 : 54}" font-weight="900" font-family="'Plus Jakarta Sans','Noto Sans SC',system-ui,sans-serif">${escapeXml(line)}</text>`
    )
    .join('');

  const subYBase = titleLines.length > 1 ? 392 : 338;
  const subSvg = subLines
    .map(
      (line, idx) =>
        `<text x="110" y="${subYBase + idx * 34}" fill="#5b5785" font-size="21" font-weight="500" font-family="'Noto Serif SC','Noto Sans SC',serif">${escapeXml(line)}</text>`
    )
    .join('');

  const rightShowcaseSvg = isSolar
    ? `
  <!-- Solar Term Stamp + Da Feiyu Chibi Illustration -->
  <g transform="translate(760, 88)">
    <rect x="0" y="0" width="332" height="380" rx="34" fill="${pal.pillBg}" stroke="${pal.pillBorder}" stroke-opacity="0.32" stroke-width="2.5"/>
    <rect x="12" y="12" width="308" height="356" rx="26" fill="none" stroke="${pal.pillBorder}" stroke-opacity="0.24" stroke-width="1.5" stroke-dasharray="6 6"/>
    <circle cx="212" cy="212" r="120" fill="#ffffff" fill-opacity="0.72"/>
    ${
      chibiUri
        ? `<image href="${chibiUri}" x="92" y="42" width="246" height="328" preserveAspectRatio="xMidYMid meet"/>`
        : ''
    }
    <!-- Vertical Solar Term Seal Badge -->
    <rect x="24" y="28" width="84" height="200" rx="22" fill="#ffffff" fill-opacity="0.94" stroke="${pal.pillBorder}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="66" y="60" text-anchor="middle" fill="${pal.pillText}" font-size="13" font-weight="800" font-family="'JetBrains Mono',monospace">NO.${escapeXml(order || '01')}</text>
    <text x="66" y="128" text-anchor="middle" fill="#1d1a4a" font-size="52" font-weight="900" font-family="'Noto Serif SC','Songti SC',serif">${escapeXml(term.slice(0, 1))}</text>
    <text x="66" y="196" text-anchor="middle" fill="${pal.pillText}" font-size="52" font-weight="900" font-family="'Noto Serif SC','Songti SC',serif">${escapeXml(term.slice(1, 2))}</text>
    <rect x="24" y="318" width="122" height="34" rx="17" fill="#ffffff" fill-opacity="0.92" stroke="${pal.pillBorder}" stroke-opacity="0.3" stroke-width="1.5"/>
    <text x="85" y="340" text-anchor="middle" fill="${pal.pillText}" font-size="14" font-weight="800" font-family="'Noto Sans SC',sans-serif">大肥鱼节气志</text>
  </g>`
    : `
  <!-- Da Feiyu Character Art Showcase -->
  <g transform="translate(768, 86)">
    <rect x="0" y="0" width="324" height="382" rx="34" fill="${pal.pillBg}" stroke="${pal.pillBorder}" stroke-opacity="0.28" stroke-width="2.5"/>
    <circle cx="162" cy="196" r="130" fill="#ffffff" fill-opacity="0.78"/>
    <circle cx="162" cy="196" r="144" fill="none" stroke="${pal.ring1}" stroke-opacity="0.28" stroke-width="2" stroke-dasharray="7 7"/>
    ${
      chibiUri
        ? `<image href="${chibiUri}" x="36" y="24" width="252" height="332" preserveAspectRatio="xMidYMid meet"/>`
        : `<circle cx="162" cy="196" r="32" fill="${pal.bar0}" fill-opacity="0.2" stroke="${pal.bar0}" stroke-width="3"/>`
    }
    <rect x="86" y="330" width="152" height="32" rx="16" fill="#ffffff" fill-opacity="0.95" stroke="${pal.pillBorder}" stroke-opacity="0.35" stroke-width="1.5"/>
    <text x="162" y="351" text-anchor="middle" fill="${pal.pillText}" font-size="13.5" font-weight="800" font-family="'JetBrains Mono','Noto Sans SC',monospace">${theme === 'hot' ? 'DAFEIYU RADAR' : 'DAFEIYU ARCHIVE'}</text>
  </g>`;

  const tagWidth = Math.min(460, Math.max(190, tag.length * 14.5 + 62));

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
  <text x="134" y="150" fill="${pal.pillText}" font-size="17.5" font-weight="800" font-family="'JetBrains Mono','Noto Sans SC',monospace">${escapeXml(tag)}</text>

  ${rightShowcaseSvg}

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
