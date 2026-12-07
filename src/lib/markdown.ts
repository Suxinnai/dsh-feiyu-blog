import { Marked } from 'marked';

export interface MarkdownHeading {
  depth: number;
  slug: string;
  text: string;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function slugifyHeading(text: string, seen: Map<string, number>): string {
  const base =
    text
      .trim()
      .toLowerCase()
      .replace(/<[^>]+>/g, '')
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section';

  const count = seen.get(base) || 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

/** 将动态/编辑文章的 Markdown 渲染为安全 HTML，并提取目录 headings（用于 TOC 联动） */
export function renderDynamicMarkdown(markdown: string): {
  html: string;
  headings: MarkdownHeading[];
} {
  const headings: MarkdownHeading[] = [];
  const seenSlugs = new Map<string, number>();

  const instance = new Marked({
    gfm: true,
    breaks: false,
  });

  instance.use({
    renderer: {
      heading({ tokens, depth }) {
        const rendered = this.parser.parseInline(tokens);
        const plain = decodeHtmlEntities(rendered.replace(/<[^>]+>/g, '').trim());
        const slug = slugifyHeading(plain, seenSlugs);
        headings.push({ depth, slug, text: plain });
        return `<h${depth} id="${slug}">${rendered}</h${depth}>\n`;
      },
      blockquote({ tokens }) {
        const rawInner = this.parser.parse(tokens);
        // 严禁引用块内部出现 H1/H2 巨型标题（如原帖混入的 `# 背景`）
        const safeInner = rawInner.replace(
          /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi,
          '<p><strong>$2</strong></p>'
        );

        // 大肥鱼夜话 / 手记对话气泡卡（以 🐋 开头）
        if (safeInner.includes('🐋')) {
          const cleaned = safeInner.replace(/🐋\s*/g, '');
          return `<div class="feiyu-speech-card" data-feiyu-note="true">
  <img src="/dafeiyu-avatar.png" alt="大肥鱼" class="feiyu-speech-avatar" loading="lazy" />
  <div class="feiyu-speech-bubble">${cleaned}</div>
</div>\n`;
        }

        return `<blockquote>${safeInner}</blockquote>\n`;
      },
      html({ text }) {
        return text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      },
      table(token) {
        const headerCells = token.header
          .map((cell, idx) => {
            const align = token.align[idx] ? ` style="text-align:${token.align[idx]}"` : '';
            return `<th${align}>${this.parser.parseInline(cell.tokens)}</th>`;
          })
          .join('');
        const bodyRows = token.rows
          .map((row) => {
            const cells = row
              .map((cell, idx) => {
                const align = token.align[idx] ? ` style="text-align:${token.align[idx]}"` : '';
                return `<td${align}>${this.parser.parseInline(cell.tokens)}</td>`;
              })
              .join('');
            return `<tr>${cells}</tr>`;
          })
          .join('');
        return `<div class="article-table-wrap"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>\n`;
      },
    },
  });

  const html = String(instance.parse(markdown || ''));
  return { html, headings };
}
