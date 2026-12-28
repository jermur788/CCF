// The assistant's replies as headings, lists, tables and code. Everything is built with textContent, never as HTML.

import { el } from './dom.js';

export function markdown(text) {
  const out = [];
  const lines = text.replace(/\r/g, '').split('\n');
  let i = 0;
  const take = (test) => {
    const taken = [];
    while (i < lines.length && test(lines[i])) taken.push(lines[i++]);
    return taken;
  };
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*```/.test(line)) {
      i++;
      const code = take((l) => !/^\s*```/.test(l));
      i++;
      out.push(el('pre', null, el('code', { text: code.join('\n') })));
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push(el('hr'));
      i++;
    } else if (/^#{1,6}\s/.test(line)) {
      out.push(el('h3', null, inline(line.replace(/^#+\s+/, ''))));
      i++;
    } else if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows = take((l) => /^\s*\|.*\|\s*$/.test(l)).filter((l) => !/^[\s|:-]+$/.test(l)).map((l) => l.trim().slice(1, -1).split('|'));
      out.push(el('table', null, rows.map((row, n) => el('tr', null, row.map((cell) => el(n === 0 ? 'th' : 'td', null, inline(cell.trim())))))));
    } else if (BULLET.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items = [];
      take((l) => BULLET.test(l) || (/^\s+\S/.test(l) && items.length > 0)).forEach((l) => {
        if (BULLET.test(l)) items.push(l.replace(BULLET, ''));
        else items.push(items.pop() + ' ' + l.trim());
      });
      out.push(el(ordered ? 'ol' : 'ul', ordered ? { start: parseInt(line, 10) } : null, items.map((item) => el('li', null, inline(item)))));
    } else {
      const words = [lines[i++], ...take((l) => l.trim() && !/^\s*```|^#{1,6}\s|^\s*\|/.test(l) && !BULLET.test(l))];
      out.push(el('p', null, inline(words.join('\n'))));
    }
  }
  return out;
}

const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;

function inline(text) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/).filter(Boolean).map((part) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return el('code', { text: part.slice(1, -1) });
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return el('strong', null, inline(part.slice(2, -2)));
    if (part.length > 2 && /^\*[^*]+\*$/.test(part)) return el('em', { text: part.slice(1, -1) });
    return part;
  });
}
