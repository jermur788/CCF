import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

test('map tools never direct players to the retired Select Tree button', () => {
  const root = new URL('../../src/Ui/multi/', import.meta.url);
  const hits = [];
  for (const file of globSync('**/*.{js,mjs,html,css,json}', { cwd: root })) {
    let source = readFileSync(new URL(file, root), 'utf8');
    if (file.endsWith('.html')) {
      source = source.replace(/<!--[\s\S]*?-->/g, '');
    } else {
      source = source.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '');
    }
    // Encyclopedia search aliases are never displayed or announced.
    if (file.endsWith('topics.js')) source = source.replace(/keywords:\s*\[[^\]]*\]/g, '');
    // Join adjacent literals and match words, leaving identifiers like select-tree alone.
    source = source.replace(/['"`]\s*\+\s*['"`]/g, '').replace(/&nbsp;|\\n/g, ' ');
    for (const match of source.matchAll(/\b(?:select\s+tree|select\s+mode|tree\s+mode)\b/gi)) {
      hits.push(file + ': ' + match[0]);
    }
  }
  assert.deepEqual(hits, []);
});
