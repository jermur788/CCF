// UI colour theme selector: targeted plain-node test (no packages). Run: node tests/theme/theme.test.mjs
// Structural and logic checks only. NOT a rendered-layout or first-paint check.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const multiDir = new URL('../../src/Ui/multi/', import.meta.url);
const storeUrl = new URL('store.js', multiDir).href;
const css = readFileSync(new URL('multi.css', multiDir), 'utf8');
const html = readFileSync(new URL('multi.html', multiDir), 'utf8');

let n = 0;
const ok = (name) => { n++; console.log('ok - ' + name); };

// ---- fake browser environment, then fresh import of store.js per scenario (query string defeats the module cache) ----
function setup({ stored, throwing = false, withSelect = true } = {}) {
  const writes = {};
  const listeners = {};
  const select = withSelect ? {
    value: '',
    addEventListener(type, fn) { listeners[type] = fn; },
  } : null;
  const doc = { documentElement: { dataset: {} }, getElementById: (id) => (id === 'theme-select' ? select : null) };
  globalThis.document = doc;
  if (throwing) {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  } else {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: (k) => (k === 'ccf-theme' && stored !== undefined ? stored : null),
      setItem: (k, v) => { writes[k] = v; },
    } });
  }
  return { doc, select, listeners, writes };
}
let seq = 0;
const load = () => import(storeUrl + '?t=' + (seq++));

// stored spruce-forest -> applied, select reflects it
{
  const env = setup({ stored: 'spruce-forest' });
  await load();
  assert.equal(env.doc.documentElement.dataset.theme, 'spruce-forest');
  assert.equal(env.select.value, 'spruce-forest');
  ok('stored spruce-forest applies to documentElement and select');

  // change event applies and persists
  env.select.value = 'dark-graphite';
  env.listeners.change();
  assert.equal(env.doc.documentElement.dataset.theme, 'dark-graphite');
  assert.equal(env.writes['ccf-theme'], 'dark-graphite');
  env.select.value = 'spruce-forest';
  env.listeners.change();
  assert.equal(env.doc.documentElement.dataset.theme, 'spruce-forest');
  assert.equal(env.writes['ccf-theme'], 'spruce-forest');
  ok('change event applies theme and writes localStorage ccf-theme');

  // unknown id from the select is rejected back to default
  env.select.value = 'neon';
  env.listeners.change();
  assert.equal(env.doc.documentElement.dataset.theme, 'dark-graphite');
  assert.equal(env.select.value, 'dark-graphite');
  ok('unknown id selected falls back to dark-graphite');
}

// unset / unknown / throwing storage -> default
for (const [label, opts] of [['unset', {}], ['unknown', { stored: 'hot-pink' }], ['throwing', { throwing: true }]]) {
  const env = setup(opts);
  await load();
  assert.equal(env.doc.documentElement.dataset.theme, 'dark-graphite', label);
  assert.equal(env.select.value, 'dark-graphite', label);
  ok(label + ' localStorage falls back to dark-graphite without throwing');
}

// throwing storage on write must not throw from the change handler
{
  const env = setup({ throwing: true });
  await load();
  env.select.value = 'spruce-forest';
  env.listeners.change();
  assert.equal(env.doc.documentElement.dataset.theme, 'spruce-forest');
  ok('throwing localStorage on save still applies theme, no exception');
}

// no #theme-select present; and no document at all
{
  const env = setup({ withSelect: false, stored: 'spruce-forest' });
  await load();
  assert.equal(env.doc.documentElement.dataset.theme, 'spruce-forest');
  ok('import without #theme-select does not throw');
  delete globalThis.document;
  await load();
  ok('import with no document at all does not throw');
}

// ---- CSS structure ----
const rootBlock = /^:root \{([^}]*)\}/m.exec(css)?.[1];
const spruceBlock = /html\[data-theme="spruce-forest"\] \{([^}]*)\}/.exec(css)?.[1];
assert.ok(rootBlock, 'default :root block');
assert.ok(spruceBlock, 'spruce-forest block');
const decls = (b) => Object.fromEntries([...b.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const root = decls(rootBlock);
const spruce = decls(spruceBlock);
const chrome = ['--page', '--top', '--panel', '--panel-2', '--panel-3', '--edge', '--line', '--text', '--muted', '--faint', '--ov-bg'];
for (const k of Object.keys(spruce)) assert.ok(chrome.includes(k), 'spruce overrides non-chrome token ' + k);
for (const k of chrome.filter((c) => c !== '--ov-bg')) assert.ok(k in spruce, 'spruce missing ' + k);
const accentRe = /^--(gold|approved|blue|pending|exec|danger|alert|notice|crop|reference|draft|dead|stump|focus)/;
assert.equal(Object.keys(spruce).filter((k) => accentRe.test(k)).length, 0);
assert.equal(root['--page'], '#0b1523'); assert.equal(root['--panel'], '#152438'); assert.equal(root['--panel-3'], '#20354f'); assert.equal(root['--text'], '#e2ecf7');
assert.equal(spruce['--page'], '#0a1811'); assert.equal(spruce['--panel'], '#12271c'); assert.equal(spruce['--panel-3'], '#1b3a2a'); assert.equal(spruce['--text'], '#e0eee5');
ok('CSS: default :root + spruce block, chrome-only overrides, accents untouched');

// ---- WCAG contrast ----
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const bgs = ['--page', '--top', '--panel', '--panel-2', '--panel-3'];
let min = Infinity;
console.log('\nWCAG contrast (need >= 4.5)');
for (const [name, tokens] of [['dark-graphite', root], ['spruce-forest', { ...root, ...spruce }]]) {
  for (const fg of ['--text', '--muted', '--faint']) {
    const row = bgs.map((bg) => { const r = ratio(tokens[fg], tokens[bg]); min = Math.min(min, r); return bg.slice(2) + '=' + r.toFixed(2); });
    console.log(`${name.padEnd(14)} ${fg.padEnd(7)} ${tokens[fg]}  ${row.join('  ')}`);
  }
}
console.log('minimum ratio: ' + min.toFixed(2) + '\n');
assert.ok(min >= 4.5, 'contrast below AA: ' + min);
ok('WCAG AA contrast >= 4.5:1 for text/muted/faint on every chrome background, both themes');

// ---- HTML ----
const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
assert.equal(scripts.length, 1);
assert.equal(scripts[0], '<script type="module" src="multi/main.js"></script>');
assert.equal((html.match(/<script\b/gi) ?? []).length, 1);
assert.equal((html.match(/id="theme-select"/g) ?? []).length, 1);
assert.match(html, /<label class="sr-only" for="theme-select">Colour theme<\/label>/);
assert.match(html, /<select id="theme-select" class="theme-select">[\s\S]*?<option value="dark-graphite">[\s\S]*?<option value="spruce-forest">/);
assert.ok(html.indexOf('id="theme-select"') > html.indexOf('aria-label="Woodland status"'));
ok('multi.html: single gate script, #theme-select with both options inside the status pill');

// ---- structural layout guard (NOT a rendered check) ----
const sel = /\.theme-select \{([^}]*)\}/.exec(css)?.[1] ?? '';
assert.match(sel, /width:\s*auto/); assert.match(sel, /min-width:\s*0/); assert.match(sel, /min-height:\s*32px/); assert.match(sel, /font-size:\s*\.78rem/);
assert.match(css, /\.ov-status \{ display: flex; align-items: center;/);
assert.match(css, /\.ov-status \.st-item \{[^}]*white-space: nowrap/);
ok('CSS declarations: bounded .theme-select, status pill flex + nowrap items unchanged (structural only, not rendered)');

console.log(`\nPASS ${n} checks`);
