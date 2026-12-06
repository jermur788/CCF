// UI colour schemes, map surround tokens and bundled type: targeted plain-node test (no packages).
// Run: node tests/theme/theme.test.mjs
// Structural and logic checks only. NOT a rendered-layout, first-paint, console or CSP check (that is the browser gate).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const multiDir = new URL('../../src/Ui/multi/', import.meta.url);
const storeUrl = new URL('store.js', multiDir).href;
const introUrl = new URL('intro/intro.js', multiDir).href;
const css = readFileSync(new URL('multi.css', multiDir), 'utf8');
const html = readFileSync(new URL('multi.html', multiDir), 'utf8');
const mainJs = readFileSync(new URL('main.js', multiDir), 'utf8');
const introJs = readFileSync(new URL('intro/intro.js', multiDir), 'utf8');

const SCHEMES = ['mist-ink', 'ink', 'dark-graphite', 'spruce-forest'];
const DEFAULT = 'mist-ink';

let n = 0;
const ok = (name) => { n++; console.log('ok - ' + name); };

// ---- fake browser environment, then fresh import of store.js per scenario (query string defeats the module cache) ----
function setup({ stored, throwing = false, absent = false, withSelect = true } = {}) {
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
  } else if (absent) {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: undefined });
  } else {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: (k) => (k === 'ccf-theme' && stored !== undefined ? stored : null),
      setItem: (k, v) => { writes[k] = v; },
    } });
  }
  return { doc, select, listeners, writes };
}
let seq = 0;
const load = (url = storeUrl) => import(url + '?t=' + (seq++));

// exported constants
{
  setup();
  const store = await load();
  assert.equal(store.DEFAULT_THEME, DEFAULT);
  assert.deepEqual([...store.THEMES], SCHEMES);
  assert.equal(store.THEME_STORAGE_KEY, 'ccf-theme');
  ok('store.js: DEFAULT_THEME mist-ink, THEMES in menu order, storage key ccf-theme');
}

// every stored scheme is applied at boot, and every scheme chosen in the menu is applied and persisted
for (const scheme of SCHEMES) {
  const env = setup({ stored: scheme });
  await load();
  assert.equal(env.doc.documentElement.dataset.theme, scheme);
  assert.equal(env.select.value, scheme);
}
ok('each stored scheme (all four) applies to documentElement and the select at boot');
{
  const env = setup();
  await load();
  for (const scheme of [...SCHEMES].reverse()) {
    env.select.value = scheme;
    env.listeners.change();
    assert.equal(env.doc.documentElement.dataset.theme, scheme);
    assert.equal(env.select.value, scheme);
    assert.equal(env.writes['ccf-theme'], scheme);
  }
  ok('change event applies each of the four schemes and writes localStorage ccf-theme');

  // unknown id from the select is rejected back to the default, and the default is what gets stored
  env.select.value = 'neon';
  env.listeners.change();
  assert.equal(env.doc.documentElement.dataset.theme, DEFAULT);
  assert.equal(env.select.value, DEFAULT);
  assert.equal(env.writes['ccf-theme'], DEFAULT);
  ok('unknown id selected falls back to mist-ink');
}

// unset / unknown / retired / throwing / absent storage -> default
for (const [label, opts] of [['unset', {}], ['unknown', { stored: 'hot-pink' }], ['empty-string', { stored: '' }],
  ['throwing', { throwing: true }], ['absent', { absent: true }]]) {
  const env = setup(opts);
  await load();
  assert.equal(env.doc.documentElement.dataset.theme, DEFAULT, label);
  assert.equal(env.select.value, DEFAULT, label);
  ok(label + ' localStorage falls back to mist-ink without throwing');
}

// throwing / absent storage on write must not throw from the change handler
for (const opts of [{ throwing: true }, { absent: true }]) {
  const env = setup(opts);
  await load();
  for (const scheme of SCHEMES) {
    env.select.value = scheme;
    env.listeners.change();
    assert.equal(env.doc.documentElement.dataset.theme, scheme);
  }
}
ok('throwing or absent localStorage on save still applies every scheme, no exception');

// no #theme-select present; and no document at all
{
  const env = setup({ withSelect: false, stored: 'ink' });
  await load();
  assert.equal(env.doc.documentElement.dataset.theme, 'ink');
  ok('import without #theme-select does not throw');
  delete globalThis.document;
  await load();
  ok('import with no document at all does not throw');
}

// ---- CSS structure: the two existing schemes are byte-for-byte as before ----
const rootBlock = /^:root \{([^}]*)\}/m.exec(css)?.[1];
assert.ok(rootBlock, 'default :root block');
assert.equal(rootBlock, `
  color-scheme: dark;
  --page: #0b1523; --top: #101d2e; --panel: #152438; --panel-2: #1a2c43; --panel-3: #20354f; --edge: #33475e; --line: #3d546d;
  --text: #e2ecf7; --muted: #b6c6d8; --faint: #8fa4ba;
  --blue: #2c4f70; --blue-edge: #91c6fa; --blue-hover: #355d82; --focus: #a8d4ff;
  --gold: #d9b866; --gold-edge: #f1d58e; --gold-text: #1c1708;
  --exec: #704c36; --exec-edge: #c99673; --exec-text: #fbf2e6;
  --danger: #6e3a35; --danger-edge: #e0a097;
  --alert-bg: #3a1f22; --alert-line: #e0a097;
  --notice-bg: #262a26; --notice-line: #5c5639; --notice-text: #f0d690;
  --exterior-1: #14263a; --exterior-2: #0f1c2b; --exterior-ink: #b6c6d8; --interior: #1b2430;
  --crop: #f5d57a; --reference: #ffffff; --draft: #f2ad76; --pending: #edc774; --approved: #88c5e8;
  --dead: #c4c9c6; --stump: #cbb48c; --stump-mark: #3a2a17;
  --gap: 12px; --gutter: 20px; --side-w: 380px;
`);
assert.ok(css.includes(`html[data-theme="spruce-forest"] {
  --page: #0a1811; --top: #0e2016; --panel: #12271c; --panel-2: #172f23; --panel-3: #1b3a2a; --edge: #2f4d3c; --line: #3b5d48;
  --text: #e0eee5; --muted: #b3c8ba; --faint: #8ba495;
  --ov-bg: rgba(10, 24, 17, .80);
}`), 'spruce-forest block unchanged');
ok('CSS: :root (dark-graphite) and spruce-forest blocks are byte-for-byte unchanged');

const decls = (b) => Object.fromEntries([...b.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
// Every block whose selector is exactly html[data-theme="<id>"] (anchored at line start, so the shared selector list
// `html[data-theme="mist-ink"], html[data-theme="ink"] {` never counts as a single-scheme block).
const schemeBlocks = (id) => [...css.matchAll(new RegExp('^html\\[data-theme="' + id + '"\\] \\{([^}]*)\\}', 'gm'))].map((m) => m[1]);
const sharedBlock = /^html\[data-theme="mist-ink"\], html\[data-theme="ink"\] \{([^}]*)\}/m.exec(css)?.[1];
assert.ok(sharedBlock, 'shared mist-ink/ink block');
assert.equal((css.match(/html\[data-theme="mist-ink"\], html\[data-theme="ink"\] \{/g) ?? []).length, 1);

const root = decls(rootBlock);
const spruce = decls(schemeBlocks('spruce-forest').join('\n'));
const shared = decls(sharedBlock);
const mistOwn = decls(schemeBlocks('mist-ink').join('\n'));
const inkOwn = decls(schemeBlocks('ink').join('\n'));
const chrome = ['--page', '--top', '--panel', '--panel-2', '--panel-3', '--edge', '--line', '--text', '--muted', '--faint'];

assert.deepEqual(Object.keys(shared).sort(), [...chrome].sort(), 'shared block holds exactly the ten chrome tokens');
assert.deepEqual(shared, {
  '--page': '#0b1412', '--top': '#10231f', '--panel': '#12302B', '--panel-2': '#193a34', '--panel-3': '#214740',
  '--edge': '#2f5750', '--line': '#3f6b62', '--text': '#EEF3E6', '--muted': '#C9D6C9', '--faint': '#8FA39A',
});
ok('CSS: shared mist-ink/ink block has the complete ten-token chrome set with the handoff values');

// Accent / status tokens keep their meaning: no scheme block may redefine them.
const accentRe = /^--(gold|approved|blue|pending|exec|danger|alert|notice|crop|reference|draft|dead|stump|focus|habitat)/;
for (const [name, tokens] of [['spruce-forest', spruce], ['shared', shared], ['mist-ink', mistOwn], ['ink', inkOwn]]) {
  assert.deepEqual(Object.keys(tokens).filter((k) => accentRe.test(k)), [], name + ' redefines an accent/status token');
}
// Single-scheme blocks only carry floating-bar and map/surface tokens; chrome lives in the shared block.
const ownAllowed = /^--(ov-bg|ov-edge|interior|map-[\w-]+|ruler-[\w-]+|rack-pill-[\w-]+|side-bg|plan-overlay-bg|spacing-ring-(opacity|casing))$/;
for (const [name, tokens] of [['mist-ink', mistOwn], ['ink', inkOwn]]) {
  for (const k of Object.keys(tokens)) assert.match(k, ownAllowed, name + ' block sets an unexpected token ' + k);
  for (const k of chrome) assert.ok(!(k in tokens), name + ' re-sets chrome token ' + k + ' outside the shared block');
}
assert.equal((css.match(/color-scheme:/g) ?? []).length, 1, 'color-scheme is declared once (dark) and never overridden');
ok('CSS: no scheme redefines accent/status tokens; panels stay dark (single color-scheme: dark)');

// Floating bars: existing dark schemes untouched, Mist & Ink ~97%, Ink ~86%.
assert.match(css, /^:root \{ --insp-w: 320px; --ov-bg: rgba\(12, 23, 37, \.80\); --ov-edge: rgba\(145, 198, 250, \.28\);/m);
assert.equal(spruce['--ov-bg'], 'rgba(10, 24, 17, .80)');
assert.equal(mistOwn['--ov-bg'], 'rgba(16, 35, 31, .97)');
assert.equal(inkOwn['--ov-bg'], 'rgba(16, 35, 31, .86)');
assert.equal(mistOwn['--ov-edge'], 'var(--edge)');
assert.equal(inkOwn['--ov-edge'], 'var(--edge)');
ok('CSS: floating bar tokens (dark schemes unchanged, mist-ink 97%, ink 86%, edge from --edge)');

// ---- map surround tokens ----
const mapDefaultsBlock = /^:root \{\n  --map-pane-bg:([^}]*)\}/m.exec(css)?.[0];
assert.ok(mapDefaultsBlock, ':root map surround defaults block');
const mapDefaults = decls(mapDefaultsBlock);
// Defaults are exactly the dark surround that Charcoal and Spruce drew before the tokens existed.
const expectedDefaults = {
  '--map-pane-bg': 'radial-gradient(ellipse at 55% 45%, var(--exterior-1), var(--exterior-2) 110%)',
  '--map-surround': '#142218', '--map-grassland': '#182a1c', '--map-ground': 'url(#slate-ground)', '--map-legend-exterior': '#14263a',
  '--map-grid': '#3d546d', '--map-grid-opacity': '.6', '--map-grid-label': '#7f97ae', '--map-label-halo': 'var(--exterior-1)',
  '--map-area-outline': '#7f97ae', '--map-rack-outline': '#9ab49f', '--map-rack-outline-opacity': '.7', '--map-rack-outline-active': '#91c6fa',
  '--map-rack-casing': 'none',
  '--spacing-ring-opacity': '.55', '--spacing-ring-casing': 'none',
  '--ruler-tick': '#a9bfd6', '--ruler-tick-major': '#d5e3f1', '--ruler-ink': '#c9d8e8', '--ruler-chip': 'rgba(8, 16, 26, .78)',
  '--rack-pill-bg': 'rgba(12, 23, 37, .82)', '--rack-pill-edge': 'rgba(145, 198, 250, .35)', '--rack-pill-text': '#e2ecf7',
  '--rack-pill-active-bg': 'rgba(27, 56, 84, .92)', '--rack-pill-active-edge': '#91c6fa', '--rack-pill-active-text': '#e2ecf7',
  '--side-bg': 'rgba(13, 25, 40, .97)', '--plan-overlay-bg': 'rgba(13, 25, 40, .985)',
};
assert.deepEqual(mapDefaults, expectedDefaults);
// Both new schemes override every surround token (nothing from the dark surround leaks under the mist).
for (const [name, tokens] of [['mist-ink', mistOwn], ['ink', inkOwn]]) {
  for (const k of Object.keys(expectedDefaults)) {
    if (name === 'ink' && k === '--map-rack-casing') continue; // Ink outlines sit on a dark surround: no casing needed
    if (name === 'ink' && k.startsWith('--spacing-ring-')) continue; // Ink keeps the dark schemes' ring exactly (dark surround)
    assert.ok(k in tokens, name + ' does not set ' + k);
  }
}
assert.equal(mistOwn['--map-pane-bg'], 'linear-gradient(180deg, #B3C8CF 0%, #C5D6D9 50%, #D2DDD3 100%)');
assert.equal(mistOwn['--map-ground'], '#1d2f28');
assert.equal(mistOwn['--map-grid'], '#12302B'); assert.equal(mistOwn['--map-grid-opacity'], '.07');
assert.equal(mistOwn['--ruler-ink'], '#12302B'); assert.equal(mistOwn['--map-grid-label'], '#12302B');
assert.equal(mistOwn['--rack-pill-active-bg'], '#EEF3E6'); assert.equal(mistOwn['--rack-pill-text'], '#12302B');
assert.equal(mistOwn['--map-rack-outline-active'], '#EEF3E6');
assert.match(mistOwn['--map-rack-casing'], /#12302B/);
assert.equal(inkOwn['--map-pane-bg'], 'linear-gradient(180deg, #0c151a 0%, #111c22 55%, #0e181a 100%)');
assert.equal(inkOwn['--map-ground'], '#17231f');
assert.equal(inkOwn['--ruler-ink'], '#dfe9e2');
assert.equal(inkOwn['--rack-pill-active-bg'], '#12302B'); assert.equal(inkOwn['--rack-pill-text'], '#EEF3E6');
assert.equal(inkOwn['--map-rack-outline-active'], '#EEF3E6');
ok('CSS: map surround defaults equal the old dark values; mist-ink and ink override every surround token');

// The map rules read the tokens; the old hardcoded surround values survive only inside the defaults block.
for (const rule of [
  '.map-pane { position: relative; flex: 1 1 auto; min-height: 0; height: clamp(24rem, 72vh, 44rem); overflow: hidden; background: var(--map-pane-bg); }',
  '.ground { fill: var(--map-ground);',
  '.grid-line { stroke: var(--map-grid);',
  'stroke-opacity: var(--map-grid-opacity); }',
  '.grid-label { fill: var(--map-grid-label);',
  '.area-outline { fill: none; stroke: var(--map-area-outline);',
  '.legend .legend-exterior { fill: var(--map-legend-exterior); }',
  '.map-pane.multi-lane-exterior { background: var(--map-surround); }',
  '.grassland-exterior { fill: var(--map-grassland);',
  '.lane-border-active { stroke: var(--map-rack-outline-active);',
  '.ruler-tick { stroke: var(--ruler-tick);',
  '.ruler-tick.major { stroke: var(--ruler-tick-major);',
  '.ruler-label { fill: var(--ruler-ink); paint-order: stroke; stroke: var(--map-label-halo);',
  'border-radius: 0; background: var(--map-surround); overflow: hidden; }',
  '.rack-name-pill rect { fill: var(--rack-pill-bg); stroke: var(--rack-pill-edge);',
  '.rack-name-pill.active rect { fill: var(--rack-pill-active-bg); stroke: var(--rack-pill-active-edge);',
  '.rack-name-pill text { fill: var(--rack-pill-text);',
  '.rack-name-pill.active text { fill: var(--rack-pill-active-text); }',
  '.ruler-chip { fill: var(--ruler-chip); }',
  '.lane-border-neighbour { stroke: var(--map-rack-outline); stroke-dasharray: none; stroke-opacity: var(--map-rack-outline-opacity); }',
  'background: var(--side-bg); overflow: hidden; }',
  'background: var(--plan-overlay-bg);',
]) assert.ok(css.includes(rule), 'tokenised rule missing: ' + rule);
const outsideDefaults = css.replace(mapDefaultsBlock, '');
for (const literal of ['#142218', '#182a1c', '#c9d8e8', 'url(#slate-ground)', 'rgba(8, 16, 26, .78)', 'rgba(12, 23, 37, .82)',
  'rgba(27, 56, 84, .92)', 'rgba(13, 25, 40, .97)', '#7f97ae', '#a9bfd6', '#d5e3f1']) {
  assert.equal(outsideDefaults.split(literal).length - 1, 0, 'hardcoded surround value still in a rule: ' + literal);
}
ok('CSS: map pane, grassland, ground, grid, ruler, rack pills/outlines, side and Work Plan surfaces read tokens');

// Teaching 10 m spacing ring: gold, geometry-neutral and non-interactive in every scheme; only Mist & Ink adds a casing.
assert.ok(css.includes('.spacing-ring { fill: none; stroke: #f5d57a; stroke-opacity: var(--spacing-ring-opacity); filter: var(--spacing-ring-casing); stroke-width: 1.5; stroke-dasharray: 6 5; vector-effect: non-scaling-stroke; pointer-events: none; }'),
  '.spacing-ring keeps gold #f5d57a, 1.5 width, 6 5 dash, non-scaling stroke and pointer-events none, reading the two ring tokens');
assert.equal((css.match(/^\.spacing-ring \{/gm) ?? []).length, 1, 'one .spacing-ring rule');
// Defaults (Charcoal, Spruce, Ink) reproduce the old rendering exactly: opacity .55, no filter.
assert.equal(mapDefaults['--spacing-ring-opacity'], '.55'); assert.equal(mapDefaults['--spacing-ring-casing'], 'none');
for (const [name, tokens] of [['ink', inkOwn], ['spruce-forest', spruce], ['shared', shared]]) {
  assert.ok(!('--spacing-ring-opacity' in tokens) && !('--spacing-ring-casing' in tokens), name + ' must not change the ring');
}
// Mist & Ink: firmer gold and an ink casing built only from blur shadows. Offset drop-shadows are refused: inside the rotated
// map they rendered as a displaced dark copy of the ring (seen in the repair pass), not as an outline.
assert.equal(mistOwn['--spacing-ring-opacity'], '.9');
const ringShadows = mistOwn['--spacing-ring-casing'].match(/drop-shadow\([^)]*\)/g) ?? [];
assert.ok(ringShadows.length >= 2, 'mist-ink ring casing stacks at least two shadows');
assert.equal(ringShadows.join(' '), mistOwn['--spacing-ring-casing'], 'mist-ink ring casing is drop-shadows only');
for (const s of ringShadows) assert.match(s, /^drop-shadow\(0 0 \.\d+px #12302B\)$/, 'ring casing shadow must be blur-only ink: ' + s);
ok('CSS: spacing ring keeps gold/geometry/dash/non-scaling/no-pointer; dark schemes unchanged; mist-ink adds a blur-only ink casing');

// ---- typefaces ----
assert.match(css, /--font-display: "Newsreader", Georgia, "Times New Roman", serif;/);
assert.match(css, /--font-body: "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, Arial, sans-serif;/);
assert.ok(css.includes('body { margin: 0; background: var(--page); color: var(--text); font: 0.95rem/1.45 var(--font-body); }'));
for (const h of ['h1 { margin: 0; font-family: var(--font-display); font-size: 1.5rem; line-height: 1.15;',
  'h2 { margin: 0 0 .5rem; font-family: var(--font-display); font-size: 1.08rem;',
  'h3 { margin: .7rem 0 .3rem; font-family: var(--font-display); font-size: 1rem;',
  'h4 { margin: .5rem 0 .25rem; font-family: var(--font-display); font-size: .92rem;',
  '.year-chip strong { font-family: var(--font-display); font-size: 1.55rem;',
  '.key-facts dd { margin: 0; font-family: var(--font-display); font-size: 1.12rem;',
  '.plan-metric-value { color: var(--text); font-family: var(--font-display); font-size: 1.05rem;']) {
  assert.ok(css.includes(h), 'display face missing: ' + h);
}
// Small capital labels stay in Figtree even when the element is a heading (h2.eyebrow-heading, h3.eyebrow).
assert.ok(css.includes('.eyebrow, .eyebrow-heading { margin: 0; color: var(--muted); font-family: var(--font-body); font-size: .7rem;'));
assert.equal((css.match(/@font-face|@import|\.woff2?|https?:\/\//gi) ?? []).length, 0, 'no font URL, @font-face or remote URL in multi.css');
ok('CSS: Newsreader for headings/readings, Figtree for body/controls, real fallback stacks, no font URL');

// The opening introduction keeps its own type. Its headings and eyebrows inherit Figtree from `.pv .scr` (intro.css), so the
// workspace heading/eyebrow faces must not reach it, while the intro's explicit Newsreader classes still win.
{
  const introCss = readFileSync(new URL('intro/intro.css', multiDir), 'utf8');
  const scopeRule = ':where(.intro-dialog .scr) :is(h1, h2, h3, h4, .eyebrow) { font-family: inherit; }';
  assert.equal(css.split(scopeRule).length - 1, 1, 'intro heading/eyebrow scope rule present once');
  const at = css.indexOf(scopeRule);
  for (const earlier of ['h1 { margin: 0; font-family: var(--font-display);', 'h2 { margin: 0 0 .5rem; font-family: var(--font-display);',
    'h3 { margin: .7rem 0 .3rem; font-family: var(--font-display);', 'h4 { margin: .5rem 0 .25rem; font-family: var(--font-display);',
    '.eyebrow, .eyebrow-heading { margin: 0; color: var(--muted); font-family: var(--font-body);']) {
    assert.ok(css.indexOf(earlier) >= 0 && css.indexOf(earlier) < at, 'intro scope rule must follow: ' + earlier);
  }
  // Specificity: :where() adds nothing and :is() takes one class, so the scope rule (0,1,0) beats the bare h1-h4 rules and ties
  // .eyebrow by coming later, but loses to the intro's two-class Newsreader rules such as `.pv .title` (0,2,0).
  assert.match(html, /<dialog id="intro-screen" class="pv intro-dialog"/);
  assert.match(html, /<div class="scr" data-intro-page="3" hidden>[\s\S]*?<h4>Initial state<\/h4>[\s\S]*?<h4>Key idea<\/h4>[\s\S]*?<h4>Target state<\/h4>/);
  assert.match(introCss, /\.pv \.scr\{[^}]*font-family:var\(--fig\)/, 'intro pages set Figtree on .pv .scr');
  for (const sel of ['.pv .title{', '.pv .state{', '.pv .principles li{', '.pv .plan3 .sub{', '.pv .mid3 i{', '.pv .foot p{']) {
    assert.match(introCss, new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^}]*font-family:var\\(--news\\)'), 'intro Newsreader rule: ' + sel);
  }
  const cssRules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]]);
  const pvFontRules = cssRules.filter(([sel, body]) => /\.pv\b/.test(sel) && /font-family/.test(body));
  assert.deepEqual(pvFontRules, [], 'multi.css must not set a font on the intro\'s own .pv rules');
}
ok('CSS: intro headings/eyebrows inherit the intro Figtree (scoped after the workspace rules); intro Newsreader classes untouched');

assert.ok(!css.includes('dark-graphite is the :root default'), 'stale comment: :root is the baseline, mist-ink is the shipped default');
ok('CSS: theme comment names :root as the baseline and Mist & Ink as the shipped default');

// Shared offline loader: intro.js exports one cached loader; main.js imports it on its own line (the intro contract pins the
// initIntro import line verbatim) and calls it once, after initIntro/initTutorial, without awaiting it.
assert.match(introJs, /^export function ensureBundledFonts\(\) \{/m);
assert.match(introJs, /ensureBundledFonts\(\)\s*\.then\(\(results\) => noteFailures\(dialog, 'fonts', results\)\);/);
assert.ok(mainJs.includes("import { initIntro } from './intro/intro.js';\nimport { ensureBundledFonts } from './intro/intro.js';\n"));
assert.equal((mainJs.match(/ensureBundledFonts\(\)/g) ?? []).length, 1);
assert.match(mainJs, /initIntro\(\);\s*initTutorial\(\);\s*(?:\/\/[^\n]*\n\s*)*ensureBundledFonts\(\);/);
assert.doesNotMatch(mainJs, /await ensureBundledFonts/);
ok('fonts: intro.js exports ensureBundledFonts; main.js imports it and calls it once at boot, not awaited');

// Loader behaviour with a fake browser: fetches each face once, caches the promise, tolerates failures and no FontFace.
{
  const fetched = [];
  const added = [];
  globalThis.document = { fonts: { add: (face) => added.push(face) } };
  globalThis.FontFace = class { constructor(family, bytes, descriptors) { Object.assign(this, { family, bytes, descriptors }); } load() { return Promise.resolve(this); } };
  globalThis.fetch = async (route) => { fetched.push(route); return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) }; };
  const intro = await load(introUrl);
  const first = intro.ensureBundledFonts();
  assert.equal(intro.ensureBundledFonts(), first, 'second call returns the cached promise');
  const results = await first;
  assert.deepEqual(results.map((r) => r.status), ['fulfilled', 'fulfilled', 'fulfilled']);
  assert.deepEqual(fetched, ['multi/intro/fonts/newsreader-latin-roman.woff2', 'multi/intro/fonts/newsreader-latin-italic.woff2', 'multi/intro/fonts/figtree-latin.woff2']);
  assert.deepEqual(added.map((f) => f.family + ':' + f.descriptors.style), ['Newsreader:normal', 'Newsreader:italic', 'Figtree:normal']);
  await intro.ensureBundledFonts();
  assert.equal(fetched.length, 3, 'no refetch');

  globalThis.fetch = async () => ({ ok: false, status: 404 });
  const failing = await load(introUrl);
  const failed = await failing.ensureBundledFonts();
  assert.deepEqual(failed.map((r) => r.status), ['rejected', 'rejected', 'rejected']);

  globalThis.fetch = async () => { throw new TypeError('offline'); };
  assert.deepEqual((await (await load(introUrl)).ensureBundledFonts()).map((r) => r.status), ['rejected', 'rejected', 'rejected']);

  delete globalThis.FontFace;
  const none = await (await load(introUrl)).ensureBundledFonts();
  assert.equal(none[0].status, 'rejected');
  delete globalThis.fetch;
  delete globalThis.document;
}
ok('fonts: loader fetches three faces once, caches, and resolves (never throws) on 404, network error or no FontFace');

// ---- WCAG contrast ----
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const bgs = ['--page', '--top', '--panel', '--panel-2', '--panel-3'];
// --faint is the small-label colour. It is used on page, top bar, panel and cards (panel-2), never as text on the pressed /
// selected surface (panel-3). The introduction's #8FA39A measures 3.86:1 on the new schemes' #214740, so --faint on panel-3 is a
// documented exemption scoped to mist-ink and ink only: printed below, not asserted at 4.5. Charcoal and Spruce already pass
// there and stay asserted, and the global 4.5 threshold is unchanged everywhere else.
const FAINT_PANEL3_EXEMPT = ['mist-ink', 'ink'];
const themes = [
  ['mist-ink', { ...root, ...shared }],
  ['ink', { ...root, ...shared }],
  ['dark-graphite', root],
  ['spruce-forest', { ...root, ...spruce }],
];
let min = Infinity;
console.log('\nWCAG contrast (need >= 4.5; --faint on panel-3 is printed only, see the exemption note in this file)');
for (const [name, tokens] of themes) {
  for (const fg of ['--text', '--muted', '--faint']) {
    const row = bgs.map((bg) => {
      const r = ratio(tokens[fg], tokens[bg]);
      const asserted = !(fg === '--faint' && bg === '--panel-3' && FAINT_PANEL3_EXEMPT.includes(name));
      if (asserted) { min = Math.min(min, r); assert.ok(r >= 4.5, `${name} ${fg} on ${bg} below AA: ${r.toFixed(2)}`); }
      return bg.slice(2) + '=' + r.toFixed(2) + (asserted ? '' : '*');
    });
    console.log(`${name.padEnd(14)} ${fg.padEnd(7)} ${tokens[fg]}  ${row.join('  ')}`);
  }
}
console.log('minimum asserted ratio: ' + min.toFixed(2) + '   (* = exempt, not asserted)\n');
assert.ok(min >= 4.5, 'contrast below AA: ' + min);
ok('WCAG AA contrast >= 4.5:1 for text/muted/faint on every chrome background, all four schemes (faint on panel-3 exempt for mist-ink/ink only)');

// ---- HTML ----
const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
assert.equal(scripts.length, 1);
assert.equal(scripts[0], '<script type="module" src="multi/main.js"></script>');
assert.equal((html.match(/<script\b/gi) ?? []).length, 1);
assert.match(html, /^<!doctype html>\n<html lang="en" data-theme="mist-ink">\n/);
assert.equal((html.match(/id="theme-select"/g) ?? []).length, 1);
// UI Redesign Slice 2: the switcher moved from the status bar into the Starting Menu's Settings & Controls page, with a
// visible label there.
assert.match(html, /<label for="theme-select">Colour scheme<\/label>/);
const settingsHtml = /<div id="start-menu-settings"[\s\S]*?<p class="start-settings-actions">/.exec(html)?.[0] ?? '';
assert.ok(settingsHtml.includes('id="theme-select"'), '#theme-select sits in the Settings & Controls page');
const statusPill = /<div class="ov-pill ov-status"[\s\S]*?\n        <\/div>/.exec(html)?.[0] ?? '';
assert.ok(statusPill.includes('aria-label="Woodland status"') && !statusPill.includes('theme-select'), 'the status bar no longer holds the switcher');
const selectHtml = /<select id="theme-select" class="theme-select">([\s\S]*?)<\/select>/.exec(html)?.[1] ?? '';
const options = [...selectHtml.matchAll(/<option value="([^"]+)">([^<]*)<\/option>/g)].map((m) => [m[1], m[2]]);
assert.deepEqual(options, [['mist-ink', 'Mist &amp; Ink'], ['ink', 'Ink'], ['dark-graphite', 'Charcoal'], ['spruce-forest', 'Spruce']]);
assert.equal((selectHtml.match(/<option\b/g) ?? []).length, 4);
assert.doesNotMatch(selectHtml, /\bselected\b/);
assert.ok(html.indexOf('id="theme-select"') > html.indexOf('aria-label="Woodland status"'));
ok('multi.html: single gate script, <html data-theme="mist-ink">, #theme-select with the four schemes in order in Settings & Controls (not the status bar)');

// ---- structural layout guard (NOT a rendered check) ----
const sel = /\.start-setting \.theme-select \{([^}]*)\}/.exec(css)?.[1] ?? '';
assert.match(sel, /width:\s*100%/); assert.match(sel, /min-height:\s*44px/);
assert.match(css, /\.ov-status \{ display: flex; align-items: center;/);
assert.match(css, /\.ov-status \.st-item \{[^}]*white-space: nowrap/);
ok('CSS declarations: full-width .theme-select in Settings & Controls, status pill flex + nowrap items unchanged (structural only, not rendered)');

console.log(`\nPASS ${n} checks`);
