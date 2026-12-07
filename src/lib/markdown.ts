import { Marked } from 'marked';

export interface MarkdownHeading {
  depth: number;
  slug: string;
  text: string;
}

function slugifyHeading(text: string, seen: Map<string, number>): string {
  const base = text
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
    breaks: true,
  });

  instance.use({
    renderer: {
      heading({ tokens, depth }) {
        const rendered = this.parser.parseInline(tokens);
        const plain = rendered.replace(/<[^>]+>/g, '').trim();
        const slug = slugifyHeading(plain, seenSlugs);
        headings.push({ depth, slug, text: plain });
        return `<h${depth} id="${slug}">${rendered}</h${depth}>\n`;
      },
      html({ text }) {
        // 转义原始 HTML，防止 XSS 注入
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
