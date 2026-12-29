// Contact sheet of the Inspector tree portraits, built from the live module strings in tree-illustrations.js.
// True-size cells copy the live frame rules from multi.css (64 x 76 and 56 x 66, 1px edge, 12px radius, Crop and Habitat
// accents) on the live panel colours, rendered at device scale 1 so each cell is real 1:1 pixels.
//   node tests/inspector-portraits/contact-sheet.mjs <out.png> [--scale N] [--species a,b] [--grey]
// --scale N draws an enlarged sheet (labelled as such) instead of the true-size one. Needs CHROMIUM (default
// /usr/bin/chromium-browser); writes its scratch page under TMPDIR.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const { TREE_ILLUSTRATIONS, ILLUSTRATION_STATES } = await import(new URL('../../src/Ui/multi/panels/tree-illustrations.js', import.meta.url).href);

const args = process.argv.slice(2);
const out = resolve(args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a) && !a.includes(',')) || 'contact-sheet.png');
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const scale = Number(opt('--scale') || 0);
const speciesList = (opt('--species') || Object.keys(TREE_ILLUSTRATIONS).join(',')).split(',');
const greyOnly = args.includes('--grey');

// Live Mist & Ink tokens (the shipped default theme): portrait background --panel-2, frame --edge, card --panel.
const PANEL = '#12302B';
const PANEL_2 = '#193a34';
const EDGE = '#2f5750';
const NAMES = { 'sitka-spruce': 'Sitka spruce', 'sessile-oak': 'Sessile oak', beech: 'European beech', 'scots-pine': 'Scots pine', 'downy-birch': 'Downy birch', 'common-alder': 'Common alder' };
const STATE_LABEL = { woodland: 'Woodland', crop: 'Crop Tree', pruned: 'Pruned', habitat: 'Habitat Tree',
  coarse: 'Coarse', forked: 'Forked', cavity: 'Cavity', sweep: 'Sweep' };

const dataUri = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const frame = (svg, st, w, h, grey) =>
  `<div class="tp ${st}${grey ? ' grey' : ''}" style="width:${w}px;height:${h}px"><img src="${dataUri(svg)}" alt=""></div>`;

let body;
if (scale > 0) {
  const w = Math.round(64 * scale);
  const h = Math.round(76 * scale);
  body = `<h1>ENLARGED ${scale}&times; (not true size) &middot; Inspector tree portraits${greyOnly ? ' &middot; greyscale' : ''}</h1><table><tr><th></th>${ILLUSTRATION_STATES.map((s) => `<th>${STATE_LABEL[s]}</th>`).join('')}</tr>` +
    speciesList.map((sp) => `<tr><th class="sp">${NAMES[sp] || sp}</th>${ILLUSTRATION_STATES.map((st) =>
      `<td>${frame(TREE_ILLUSTRATIONS[sp][st], st, w, h, greyOnly)}</td>`).join('')}</tr>`).join('') + '</table>';
} else {
  body = `<h1>TRUE SIZE 1:1 &middot; Inspector tree portraits &middot; each state: 64&times;76 and 56&times;66 in colour, then greyscale</h1><table><tr><th></th>${ILLUSTRATION_STATES.map((s) => `<th colspan="4">${STATE_LABEL[s]}</th>`).join('')}</tr>` +
    speciesList.map((sp) => `<tr><th class="sp">${NAMES[sp] || sp}</th>${ILLUSTRATION_STATES.map((st) => {
      const svg = TREE_ILLUSTRATIONS[sp][st];
      return `<td>${frame(svg, st, 64, 76)}</td><td>${frame(svg, st, 56, 66)}</td><td>${frame(svg, st, 64, 76, true)}</td><td class="gap">${frame(svg, st, 56, 66, true)}</td>`;
    }).join('')}</tr>`).join('') + '</table>';
}

// Inline style is fine here: this is a local test page, not the /multi page and its policy.
const html = `<!doctype html><meta charset="utf-8"><style>
*,*::before,*::after{box-sizing:border-box}
body{margin:0;padding:14px 16px;background:${PANEL};color:#EEF3E6;font:12px/1.3 system-ui,sans-serif;display:inline-block}
h1{font-size:13px;font-weight:600;margin:0 0 10px}
table{border-collapse:collapse}th{font-weight:600;padding:2px 6px 6px;text-align:left}
th.sp{padding-right:12px;white-space:nowrap}td{padding:4px 3px;vertical-align:middle}td.gap{padding-right:16px}
.tp{flex:none;border:1px solid ${EDGE};border-radius:12px;background:${PANEL_2};overflow:hidden}
.tp.crop{border-color:#e4c384;outline:1px solid #a58955aa;outline-offset:-2px}
.tp.habitat{border-color:#3f9b54;outline:1px solid #6fbf73;outline-offset:-2px}
.tp img{display:block;width:100%;height:100%}.tp.grey{filter:grayscale(1)}
</style><body>${body}</body>`;

const scratch = mkdtempSync(join(tmpdir(), 'ccf-sheet-'));
try {
  const page = join(scratch, 'sheet.html');
  writeFileSync(page, html);
  const width = scale > 0 ? Math.round(160 + ILLUSTRATION_STATES.length * (64 * scale + 12)) : 160 + ILLUSTRATION_STATES.length * 280;
  const height = scale > 0 ? Math.round(60 + speciesList.length * (76 * scale + 10)) : 50 + speciesList.length * 86;
  execFileSync(process.env.CHROMIUM || '/usr/bin/chromium-browser', [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--user-data-dir=' + join(scratch, 'profile'), '--window-size=' + width + ',' + height,
    '--screenshot=' + out, 'file://' + page,
  ], { stdio: 'ignore', timeout: 60000 });
  console.log('wrote ' + out + ' (' + width + 'x' + height + ')');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
