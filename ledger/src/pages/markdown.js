// A small markdown renderer for the commons files: headings, paragraphs, lists
// (- and 1.), **bold** and `code`. Everything else is shown as plain text, escaped.
import { escapeHtml } from '../guards/made-up-notice.js';
import { raw } from './html.js';

const inline = (text) => escapeHtml(text)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/`(.+?)`/g, '<code>$1</code>');

// shift: how many levels to push headings down (1 turns # into <h2>), so a file can sit
// under a page's own heading.
export function markdown(md, { shift = 0 } = {}) {
  const out = [];
  let paragraph = [];
  let list = null; // { tag, items }

  const flushParagraph = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`);
    list = null;
  };

  for (const rawLine of md.replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trim();
    let m;
    if (line === '') { flushParagraph(); flushList(); continue; }
    if ((m = line.match(/^(#{1,6}) (.*)$/))) {
      flushParagraph(); flushList();
      const level = Math.min(6, m[1].length + shift);
      out.push(`<h${level}>${inline(m[2])}</h${level}>`);
      continue;
    }
    const bullet = line.match(/^- (.*)$/);
    const numbered = line.match(/^\d+\. (.*)$/);
    if (bullet || numbered) {
      flushParagraph();
      const tag = bullet ? 'ul' : 'ol';
      if (list && list.tag !== tag) flushList();
      if (!list) list = { tag, items: [] };
      list.items.push((bullet || numbered)[1]);
      continue;
    }
    if (list) {
      // A line right under a list item continues it.
      list.items[list.items.length - 1] += ` ${line}`;
      continue;
    }
    paragraph.push(line);
  }
  flushParagraph(); flushList();
  return raw(out.join('\n'));
}
