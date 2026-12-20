// Custom Woodland Builder end-to-end suite (2026-12-20 audit). One viewport per run: node e2e.mjs 1920x1080 | 1280x720
// (run.sh runs both). Real headless Chromium over CDP (CCF_ANGLE=gl WebGL2), real builder clicks, fresh sitkap1-ui servers
// with their own XDG data folder. Test code may compute oracles (the preview reply, layout geometry); the product page
// computes nothing for the test.
//
// Server 1, page A (?unlock=builder), in this order:
//   CWB-02 stand switching with a frame sampler on every animation frame: custom oak -> Scots pine (its pack held back
//          until 900 ms after the pine stand is created) -> Sitka spruce -> downy birch -> Scenario 1 -> beech. No uncovered frame may hide a living species,
//          and no run of 2+ uncovered frames may differ from both the previous and the settled stand ("bare ground").
//          A frame is covered only where an opaque, visible element really paints over the canvas (see PAGE_HELPERS), so
//          a veil that is present but invisible does not count; a filter, blend mode, clip-path or mask on the veil or any
//          ancestor makes its coverage unproven (the frame counts as seen). It runs first so the Scots pine and Sitka packs are unloaded.
//          The page preloads the pine and Sitka packs in idle time after a stand appears (2D polish sweep 2026-12-20), so
//          the pine pack request, whether the preload's or the switch's own, is held from before the oak stand until the
//          pine stand exists: the switch then really waits for pine, as a switch during an unfinished preload would.
//   CWB-01 six-species mix (5 racks, Money On): engine species counts = the server preview for the same input, each within
//          3 points of the mix; all six species drawn (four asset models, birch and alder procedural), none hidden.
//   CWB-03 Money Off and On stands, 3, 4, 5, 6, 7 and 8 racks on varied plot sizes: rack count, 4 m cleared racks, west gate
//          on a cleared rack, Earth-and-Stone bank round the plot and at both ends of every rack, grounded banks, hawthorn.
//   CWB-04 the three recipes the pre-1e596e84 seat search refused ("cannot seat tree") create and draw every stem. The
//          builder always asks for cleared racks: 2942 (too short to clear) and 2963 (cleared) are the refused recipes
//          exactly; 2976 is drawn with cleared racks here, and its refused uncleared form is pinned in Core.Tests.
//   CWB-05 return to the Woodland Builder from a running five-rack custom stand and back, the stand unchanged.
//   CWB-06 on that stand: Soil Moisture off (cells gone) and on (cells back); a crown click selects a tree and Inspect stays
//          hidden (owner decision); right-click Crop Tree; Quick-Mark; Extend Treatment stages work in other racks; Work
//          Plan quote (Money On); approve and execute fell in several racks; Save v3.
// Server 1 again (same data folder, after a real stop), page B, a fresh profile with no unlock record and no ?unlock:
//   CWB-07 the builder tile is locked; the test stores completed Scenario 1 lessons only and reloads; the page's own tutorial
//          runner must write the unlock record and unlock the tile; Load restores Money, cash, recipe, crop marks, tree ids,
//          positions, felled trees and species; the builder opens "Unlocked for good" from the loaded stand and Cancel
//          returns to it unchanged.
// Servers 2-6 (each fresh), negative controls that prove the checks above can fail: with the Scots pine pack held back the
//          loading veil is removed, set display:none, made transparent, given filter: opacity(0), or its ancestor (the view
//          host) is given filter: opacity(0); both CWB-02 detectors must report the flash each time. A page 400 px too
//          wide, on its own an open dialog wider inside than its box, and on its own the Work Plan body (#plan-sheet-body)
//          scrolling sideways while the page and the pane fit, must each fail the overflow check.
// Every page: zero console errors, exceptions, 404/5xx, failed loads, CSP violations, WebGL warnings or context losses.
// Horizontal overflow (page, every open dialog, shown side panes and the Quick-Mark card) is checked at each checkpoint,
// including every builder preview, the save, load and load-confirm dialogs, Quick-Mark, Extend and the Work Plan. Any
// failed checkpoint makes the run FAIL with exit code 1. The harness's bounded evaluate (fix A) is checked live.
// --control-only runs the controls alone. CWB_E2E_FAULTS injects known faults to prove the suite fails (see FAULTS).
import assert from 'node:assert/strict';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { makeScratch, maskUrl, pause, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';
import { standTreePoint } from '../view25d-management-graphics/mg-cdp.mjs';

const [width, height] = (process.argv[2] || '1920x1080').split('x').map(Number);
const tag = width + 'x' + height;
const PROTECTED_PORTS = [33767, 43649, 46593];
const SPECIES = ['sitka-spruce', 'sessile-oak', 'european-beech', 'scots-pine', 'downy-birch', 'common-alder'];
const ENGINE_SPECIES = { 'european-beech': 'beech' };
const ASSET_SPECIES = ['sitka-spruce', 'sessile-oak', 'beech', 'scots-pine'];
const UNLOCK_KEY = 'ccf.multi.demo1.builder-unlock.v1';
const UNLOCK_EARNED = 'scenario-1-complete';
const PINE_PACK_DELAY_MS = 900;
// Pixel check on the 32 x 18 canvas signature (576 cells). A cell differs when its summed |dR|+|dG|+|dB| exceeds CELL_DIFF;
// a frame is odd when more than ODD_CELLS cells differ from both the stand before the switch and the settled stand after it.
// Calibrated on the negative control: a 3-rack 45 x 50 m Scots pine stand drawn with its pine hidden differs from the
// settled pine stand in 34 cells and from the oak stand before it in 47, while a whole-canvas mean difference is only 3.2
// (an earlier mean > 6 rule could not see that flash at all).
const CELL_DIFF = 60;
const ODD_CELLS = 12;
const ODD_RUN = 2; // consecutive uncovered odd frames that count as a flash

// Test-only fault injection (CWB_E2E_FAULTS=a,b), used to prove the checks fail against the bugs they guard. Each fault is
// installed before any page script on pages A and B; a run with any fault must end FAIL with a non-zero exit code.
//   invisible-veil      the loading veil stays in the page but is display:none (a player sees the bare stand)
//   intercept-controls  clicks on Soil Moisture and the Extend tab are swallowed
//   dialog-overflow     the save/load dialog gets a child 2000 px wide when it opens
//   no-runner-unlock    the page can never store the builder unlock (as if the tutorial runner did not write it)
//   veil-filter         the loading veil gets filter: opacity(0) (still hit-testable, opaque background, see-through)
//   plan-body-overflow  the Work Plan's scrolling body #plan-sheet-body gets a child 900 px wide (page and pane still fit)
const FAULTS = (process.env.CWB_E2E_FAULTS || '').split(',').map((x) => x.trim()).filter(Boolean);
const KNOWN_FAULTS = ['invisible-veil', 'intercept-controls', 'dialog-overflow', 'no-runner-unlock', 'veil-filter', 'plan-body-overflow'];
assert(FAULTS.every((f) => KNOWN_FAULTS.includes(f)), 'unknown fault in CWB_E2E_FAULTS: ' + FAULTS.join());
const FAULT_SCRIPT = [
  FAULTS.includes('invisible-veil') && `new MutationObserver(() => document.querySelectorAll('.view25d-veil').forEach((v) => {
    v.style.display = 'none'; })).observe(document, { childList: true, subtree: true });`,
  FAULTS.includes('intercept-controls') && `document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('#overlay-moisture, #extend-tab')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);`,
  FAULTS.includes('dialog-overflow') && `new MutationObserver(() => { const d = document.getElementById('saves-dialog');
    if (d && d.open && !d.querySelector('.cwb-fault-wide')) { const x = document.createElement('div'); x.className = 'cwb-fault-wide';
    x.style.cssText = 'width:2000px;height:4px'; d.append(x); } }).observe(document, { attributes: true, attributeFilter: ['open'], subtree: true });`,
  FAULTS.includes('no-runner-unlock') && `{ const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === ${JSON.stringify('ccf.multi.demo1.builder-unlock.v1')}) return; return set.call(this, k, v); }; }`,
  FAULTS.includes('veil-filter') && `new MutationObserver(() => document.querySelectorAll('.view25d-veil').forEach((v) => {
    if (v.style.filter !== 'opacity(0)') v.style.filter = 'opacity(0)'; })).observe(document, { childList: true, subtree: true });`,
  FAULTS.includes('plan-body-overflow') && `new MutationObserver(() => { const b = document.getElementById('plan-sheet-body');
    if (b && !b.querySelector(':scope > .cwb-fault-wide')) { const x = document.createElement('div'); x.className = 'cwb-fault-wide';
    x.style.cssText = 'width:900px;height:4px'; b.append(x); } }).observe(document, { childList: true, subtree: true });`,
].filter(Boolean).join('\n');

const scratch = await makeScratch();
const output = process.env.CWB_E2E_OUT || join(scratch, 'out');
await mkdir(output, { recursive: true });
let passed = 0;
const failed = [];
function check(ok, label, detail) {
  if (ok) { passed++; console.log(`PASS [${tag}] ${label}`); }
  else { failed.push(label); console.log(`FAIL [${tag}] ${label}` + (detail === undefined ? '' : ' :: ' + maskUrl(JSON.stringify(detail)).slice(0, 900))); }
  return ok;
}

// Before any page script: CSP violations, WebGL context loss, and (page C only) the veil remover hook.
const BEFORE_NAVIGATE = `window.csp = []; addEventListener('securitypolicyviolation', (e) => csp.push(e.violatedDirective));
  window.glLost = 0; addEventListener('webglcontextlost', () => { glLost++; }, true);`;

// Page helpers and the frame sampler. The sampler runs on every animation frame; it keeps the last visible canvas
// signature and, while recording, one entry per frame: covered, veilCovers, the veil's presence, the species the stand
// draws as 'hidden', and the canvas signature when visible.
// A frame is covered only when, at each of nine points over the canvas, the element on top really paints over it: it is
// hit-testable (so not display:none, visibility:hidden or zero-sized there), its effective opacity (its own and every
// ancestor's) is at least 0.98, and it has an opaque background of its own; transparent layers above it are looked through. A veil that is in the
// page but invisible, transparent, shrunk or removed therefore leaves the frame visible, and the canvas is sampled.
// Coverage is also unproven (the frame counts as seen) when the element or any ancestor has a CSS filter, a mix-blend-mode,
// a clip-path or a mask: each can make the painted layer see-through or cut it away while hit testing still finds it.
// Not modelled (treated as covering if everything above holds): background-clip tricks, SVG or canvas occluders,
// content-visibility, and 3D transforms that turn the element away from the viewer.
// veilCovers: the veil itself is that opaque element at all nine points.
const PAGE_HELPERS = `(async () => {
  window.id = (n) => document.getElementById(n);
  window.store = await import('./multi/store.js');
  window.s = store.state;
  window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
  window.layoutFor = (await import('./multi/map/view25d/surround.js')).deriveSurroundLayout;
  window.input = (name, value) => { const f = id(name); f.value = value; f.dispatchEvent(new Event('input', { bubbles: true })); };
  window.cwb = { frames: [], recording: false, lastSig: null, previews: [] };
  // Oracle only: keep the server's preview reply for the exact input the builder sent.
  const realFetch = window.fetch.bind(window);
  window.fetch = async (resource, init) => {
    const reply = await realFetch(resource, init);
    if (String(resource).includes('api/multi/woodland/preview') && reply.ok) {
      reply.clone().json().then((data) => { cwb.previews.push({ body: init && init.body ? JSON.parse(init.body) : null, data }); }).catch(() => {});
    }
    return reply;
  };
  const small = document.createElement('canvas'); small.width = 32; small.height = 18;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  const alpha = (colour) => {
    const m = /rgba?\(([^)]+)\)/.exec(colour || '');
    if (!m) return 0;
    const parts = m[1].split(/[ ,\/]+/).filter(Boolean);
    return parts.length > 3 ? Number(parts[3]) : 1;
  };
  // The element painting at (x, y) over canvas c hides it, or null when the canvas shows through. Walks the hit-test stack
  // from the top down to the canvas: transparent layers (labels, overlays) are looked through; the first element with an
  // opaque background of its own, visible, at an effective opacity of at least 0.98, hides the canvas there.
  function occluder(c, x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el === c) return null;
      if (el.contains(c)) continue;
      const own = getComputedStyle(el);
      if (alpha(own.backgroundColor) < 0.98) continue;
      if (own.visibility !== 'visible') continue;
      // Coverage is proven only if nothing on the element or any ancestor can make its painted layer see-through or cut it
      // away: opacity (product) >= 0.98, and no filter, mix-blend-mode, clip-path or mask anywhere up the chain.
      let opacity = 1, unproven = false;
      for (let up = el; up && up.nodeType === 1; up = up.parentElement) {
        const st = up === el ? own : getComputedStyle(up);
        opacity *= Number(st.opacity);
        if (st.filter !== 'none' || st.mixBlendMode !== 'normal' || st.clipPath !== 'none' ||
            (st.maskImage && st.maskImage !== 'none') || (st.webkitMaskImage && st.webkitMaskImage !== 'none')) unproven = true;
      }
      if (!unproven && opacity >= 0.98) return el;
    }
    return null;
  }
  window.cwbOccluder = occluder;
  function tick() {
    const c = document.querySelector('#view25d-host canvas.view25d-canvas');
    const v = document.querySelector('.view25d-veil');
    const veil = v ? 'present' : 'none';
    let covered = true, veilCovers = Boolean(v), sig = null;
    if (c) {
      const r = c.getBoundingClientRect();
      for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.15, 0.5, 0.85]) {
        const over = occluder(c, r.x + r.width * fx, r.y + r.height * fy);
        if (!over) covered = false;
        if (!over || !v || !v.contains(over)) veilCovers = false;
      }
      if (!covered) {
        ctx.drawImage(c, 0, 0, 32, 18);
        const data = ctx.getImageData(0, 0, 32, 18).data;
        sig = [];
        for (let i = 0; i < data.length; i += 4) sig.push(data[i], data[i + 1], data[i + 2]);
        cwb.lastSig = sig;
      }
    }
    if (cwb.recording) {
      const d = diag && diag();
      const hidden = d && d.species ? d.species.filter((x) => x.renderPath === 'hidden').map((x) => x.speciesId) : [];
      cwb.frames.push({ t: Math.round(performance.now()), covered, veilCovers, veil, hidden, sig, sess: s.view ? s.view.sessionId : null });
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return true;
})()`;

// Horizontal overflow of the page, every open dialog, every shown side pane, the Work Plan's own scrolling body
// (#plan-sheet-body, which scrolls separately from #pane-plan) and the Quick-Mark card (wider inside than its box).
const NO_OVERFLOW = `(() => {
  const doc = document.documentElement, body = document.body;
  const boxes = [...document.querySelectorAll('dialog[open], [id^="pane-"], #plan-sheet-body, #quick-mark, #tutorial-dock')]
    .filter((d) => d.checkVisibility({ visibilityProperty: true }))
    .map((d) => ({ id: d.id || d.tagName, over: d.scrollWidth - d.clientWidth }));
  return { ok: doc.scrollWidth <= innerWidth && body.scrollWidth <= innerWidth && scrollX === 0 && boxes.every((d) => d.over <= 1),
    innerWidth, doc: doc.scrollWidth, body: body.scrollWidth, scrollX, boxes };
})()`;

function cellsDiffering(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > CELL_DIFF) n++;
  return n;
}

// Frames recorded across one switch -> hidden-species frames that were visible, and the longest run of visible frames
// that match neither the stand before the switch nor the settled stand after it.
function analyseSwitch(frames, before) {
  const shown = frames.filter((f) => !f.covered && f.sig);
  const hiddenShown = frames.filter((f) => !f.covered && f.hidden.length);
  const settled = shown.length ? shown[shown.length - 1].sig : null;
  let run = 0, longest = 0, oddFrames = 0, maxOddCells = 0;
  for (const f of frames) {
    if (f.covered || !f.sig || !settled) { continue; }
    const toSettled = cellsDiffering(f.sig, settled), toBefore = before ? cellsDiffering(f.sig, before) : Infinity;
    const odd = toSettled > ODD_CELLS && toBefore > ODD_CELLS;
    if (odd) { oddFrames++; run++; longest = Math.max(longest, run); maxOddCells = Math.max(maxOddCells, Math.min(toSettled, toBefore)); }
    else run = 0;
  }
  return {
    frames: frames.length, shown: shown.length, veilFrames: frames.filter((f) => f.veilCovers).length,
    veilPresentFrames: frames.filter((f) => f.veil !== 'none').length,
    hiddenShown: hiddenShown.length, hiddenSpecies: [...new Set(hiddenShown.flatMap((f) => f.hidden))],
    oddFrames, longestOddRun: longest, maxOddCells,
  };
}

// Holds the Scots pine pack request (CDP Fetch) until arm() is called (just after the pine stand is created), then lets it
// through PINE_PACK_DELAY_MS later, so the pine load is long enough to be seen. A request made after arm() is held for
// PINE_PACK_DELAY_MS. Holding until arm() also covers the page's idle-time preload, which may ask for pine before the switch.
function holdPinePack(cdp) {
  let seen = cdp.events.length;
  let held = 0;
  let armed = false;
  const waiting = [];
  const release = (requestId) => setTimeout(() => { cdp.send('Fetch.continueRequest', { requestId }).catch(() => {}); }, PINE_PACK_DELAY_MS);
  const timer = setInterval(() => {
    for (; seen < cdp.events.length; seen++) {
      const e = cdp.events[seen];
      if (e.method !== 'Fetch.requestPaused') continue;
      held++;
      if (armed) release(e.params.requestId);
      else waiting.push(e.params.requestId);
    }
  }, 15);
  return {
    start: () => cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/packs/pine.bin', requestStage: 'Request' }] }),
    arm: () => { armed = true; for (const requestId of waiting.splice(0)) release(requestId); },
    stop: async () => { clearInterval(timer); await cdp.send('Fetch.disable').catch(() => {}); return held; },
  };
}

function glWarnings(events) {
  const out = [];
  for (const { method, params } of events) {
    if (method === 'Runtime.consoleAPICalled') {
      const text = params.args.map((a) => a.value ?? a.description ?? '').join(' ');
      if (/WebGL|GL_INVALID|GL ERROR|CONTEXT_LOST/i.test(text)) out.push(params.type + ': ' + text);
    } else if (method === 'Log.entryAdded' && /WebGL|GL_INVALID|GL ERROR|CONTEXT_LOST/i.test(params.entry.text || '')) {
      out.push('log ' + params.entry.level + ': ' + params.entry.text);
    }
  }
  return out;
}

async function pageHealth(p, label) {
  const problems = p.problems();
  const gl = glWarnings(p.cdp.events);
  const live = await p.js(`({ csp: window.csp.length, lost: window.glLost, errors: diag() ? diag().webglErrors : null,
    notice: id('view25d-notice').hidden })`);
  check(!problems.length && !gl.length && live.csp === 0 && live.lost === 0 && (live.errors === null || live.errors === 0) && live.notice,
    label + ': 0 console/page errors, 404/5xx, failed loads, CSP violations or WebGL warnings', { problems, gl, live });
}

async function fits(p, label) {
  const r = await p.js(NO_OVERFLOW);
  return check(r.ok, label + ': no horizontal overflow', r);
}

// A check that waits for its condition: false (a FAIL, never a hang) if it is not met in time.
async function waitCheck(p, expression, label, timeout = 15000, detail = null) {
  let ok = true;
  try { await p.wait(expression, label, timeout); } catch { ok = false; }
  return check(ok, label, ok ? undefined : (detail ? await p.js(detail).catch((e) => e.message) : { expression }));
}

async function dismissIntro(p) {
  await p.wait("document.getElementById('intro-screen').open", 'introduction', 30000);
  for (let i = 0; i < 8 && await p.js("document.getElementById('intro-screen').open"); i++) {
    await p.click("[data-intro-page]:not([hidden]) :is([data-intro-next],[data-intro-begin])");
  }
  await p.wait("!document.getElementById('intro-screen').open", 'introduction closed');
  await p.js(PAGE_HELPERS);
}

async function settled(p, label) {
  await p.wait("s.view && diag() && diag().species && diag().species.length && !document.querySelector('.view25d-veil') && !s.busy",
    label + ' drawn', 90000);
}

// Opens the full custom builder from wherever the page is, fills it like a player and creates the stand.
async function createCustom(p, spec) {
  const { js, wait, click } = p;
  const old = await js('s.view ? s.view.sessionId : null');
  if (await js("id('start-menu').hidden")) await click('#menu-open');
  await click('#woodland-open');
  await wait("id('demo1-builder').open && id('demo1-body').checkVisibility()", 'Woodland Builder');
  await click('#demo1-custom');
  await wait("id('woodland-dialog').open && !id('woodland-create').disabled", 'full custom builder');
  const template = spec.template || 'Rectangle';
  if (await js("id('cwb-template').value") !== template) {
    await js(`(() => { const t = id('cwb-template'); t.value = ${JSON.stringify(template)}; t.onchange(); })()`);
  }
  if (spec.pattern) {
    await js(`(() => {
      const t = id('cwb-pattern'); t.value = ${JSON.stringify(spec.pattern)}; t.dispatchEvent(new Event('change', { bubbles: true }));
      ${spec.uniformClass ? `const u = id('cwb-uniform'); u.value = ${JSON.stringify(spec.uniformClass)}; u.dispatchEvent(new Event('change', { bubbles: true }));` : ''}
      return true;
    })()`);
  }
  const fields = { ...spec.dims };
  await js(`(() => {
    const f = ${JSON.stringify(fields)};
    for (const k of Object.keys(f)) input('cwb-shape-' + k, f[k]);
    for (const k of ['sw', 'se', 'ne', 'nw']) input('cwb-corner-' + k, 0);
    input('cwb-lanes', ${spec.racks});
    input('cwb-stocking', ${spec.stocking ?? 800});
    input('cwb-edge', ${spec.edge ?? 0});
    ${spec.age ? `input('cwb-age', ${spec.age});` : ''}
    ${spec.seed ? `input('cwb-seed', ${spec.seed});` : ''}
    const mix = ${JSON.stringify(spec.mix || null)};
    if (mix) for (const [i, el] of [...document.querySelectorAll('#cwb-mix input')].entries()) input(el.id, mix[i]);
    if (id('woodland-economy').checked !== ${Boolean(spec.money)}) id('woodland-economy').click();
  })()`);
  await wait(`!id('woodland-create').disabled && document.querySelectorAll('#cwb-preview-map .cwb-lane-outline').length === ${spec.racks}`,
    'builder preview for ' + spec.label, 60000);
  await fits(p, spec.label + ': builder dialog with its preview');
  // The server's answer to exactly the input on screen (earlier, superseded previews are skipped).
  const preview = await js(`(() => {
    const want = ${JSON.stringify({ racks: spec.racks, stocking: spec.stocking ?? 800, ...spec.dims })};
    const match = cwb.previews.filter((x) => x.body && x.body.builder && x.body.builder.laneCount === want.racks &&
      x.body.builder.widthM === want.widthM && x.body.builder.depthM === want.depthM &&
      x.body.builder.stockingStemsPerHectare === want.stocking);
    return match.length ? match[match.length - 1] : null;
  })()`);
  await click('#woodland-create');
  if (await js("!id('woodland-confirm-box').hidden")) await click('#woodland-confirm-discard');
  await wait(`s.view && s.view.sessionId !== ${JSON.stringify(old)} && !id('woodland-dialog').open && id('start-menu').hidden`,
    spec.label + ' created', 90000);
  return preview;
}

const STAND_SUMMARY = `(() => {
  const d = diag();
  const byTree = (s.ecology && s.ecology.speciesByTreeId) || {};
  const engine = {};
  let living = 0;
  for (const a of s.view.areas) for (const t of a.trees) {
    if (!t.isLiving) continue;
    living++;
    const sp = byTree[t.treeId] || 'sitka-spruce';
    engine[sp] = (engine[sp] || 0) + 1;
  }
  return { racks: s.view.areas.length, living, engine, money: s.economyEnabled, emptyRacks: s.view.areas.filter((a) => !a.trees.length).length,
    drawn: d.species.map((x) => [x.speciesId, x.renderPath]), drawnLiving: d.counts ? d.counts.living : null,
    cashShown: id('status-cash').checkVisibility(), recipe: s.recipe ? s.recipe.speciesMix : null };
})()`;

// Rack strips, gate and hedgerow bank geometry of a cleared rectangular custom stand (the 2026-12-18 audit's oracle,
// extended to plots of every size used here).
const RACK_GEOMETRY = (w, length) => `(() => {
  const d = diag(), a = s.recipe.surroundAnchors;
  if (!a || !a.extractionCorridors) return { anchors: false };
  const layout = layoutFor(s.view.areas, undefined, { anchors: a });
  const gate = d.surround.perimeterHedge.entrance, strip = a.extractionCorridors[a.gateway.corridorIndex];
  const bankPoints = layout.hedgerowBanks.runs.filter((r) => r.group === 'perimeter').flatMap((r) => r.line);
  return {
    anchors: true,
    strips: d.surround.rackStrips && d.surround.rackStrips.strips,
    clear: a.extractionCorridors.every((c, i) => c.widthM === 4 && c.westXM === 0 && c.eastXM === ${w} &&
      Math.abs(c.southZM + 2 - Math.max(...s.view.areas[i].polygon.map((q) => q.zm))) < 1e-8 &&
      Math.abs(c.northZM - 2 - Math.min(...s.view.areas[i + 1].polygon.map((q) => q.zm))) < 1e-8 &&
      s.view.areas.every((r) => r.trees.every((t) => t.zm < c.southZM || t.zm > c.northZM))),
    aligned: gate.axis.x === -1 && gate.axis.z === 0 && gate.centre.xM < 0 && gate.centre.zM === a.gateway.centre.y &&
      gate.rackEnd.xM === 0 && gate.rackEnd.zM === gate.centre.zM && Math.abs(gate.centre.zM - strip.southZM - 2) < 1e-8 &&
      d.surround.rackStrips.entranceCorridor === strip.corridorId,
    gatewayClear: layout.perimeter.entrance.stemsInside === 0,
    wrapped: a.rackEnds.every((r) => r.west && r.east && bankPoints.some(([x, z]) => x < 0 && Math.abs(z - r.west.y) < 2) &&
      bankPoints.some(([x, z]) => x > a.widthM && Math.abs(z - r.east.y) < 2)) &&
      bankPoints.some(([x, z]) => z < 0 && Math.abs(x - a.widthM / 2) < 2) && bankPoints.some(([x, z]) => z > a.lengthM && Math.abs(x - a.widthM / 2) < 2),
    outside: layout.trees.every((t) => t.xM < 0 || t.zM < 0 || t.xM > ${w} || t.zM > ${length}),
    bank: d.hedgerowBanks.groundContact, banksDrawn: d.hedgerowBanks.drawn,
    hawthorn: d.hedgerowTrees.bySpecies ? d.hedgerowTrees.bySpecies.hawthorn : 0,
  };
})()`;

async function standSwitch(p, label, action, { expectVeil = null } = {}) {
  const before = await p.js('cwb.lastSig');
  await p.js('cwb.frames = []; cwb.recording = true; true');
  await action();
  await settled(p, label);
  await pause(1200);
  await p.js('cwb.recording = false; true');
  const frames = await p.js('cwb.frames');
  const result = analyseSwitch(frames, before);
  if (process.env.CWB_E2E_FRAMES) await writeFile(join(output, tag + '-' + label.replace(/[^a-z0-9]+/gi, '-') + '-frames.json'),
    JSON.stringify({ before, frames }));
  if (expectVeil !== null) result.veilExpected = expectVeil;
  return result;
}

const sixMix = [50, 20, 10, 10, 5, 5];
const only = (i) => SPECIES.map((_, k) => (k === i ? 100 : 0));
let savedSignature = null;
const SIGNATURE = `JSON.stringify([s.economyEnabled, s.economy && s.economy.cashBalanceCents, s.recipe,
  s.view.areas.map((a) => [a.areaId, a.cropTreeIds, a.trees.map((t) => [t.treeId, t.xm, t.zm, t.isLiving])]),
  s.view.areas.flatMap((a) => a.trees.filter((t) => !t.isLiving).map((t) => t.treeId)).sort(),
  s.ecology && s.ecology.speciesByTreeId])`;
const SLOT = 'cwb-e2e-' + tag;

async function journeyA(p) {
  const { js, wait, click } = p;
  // Harness fix A, live: a page evaluation that never settles fails at its own limit with a clear message.
  const started = Date.now();
  let hungMessage = '';
  try { await js('new Promise(() => {})', { timeoutMs: 1500 }); } catch (error) { hungMessage = error.message; }
  check(/CDP evaluate timed out after 1500 ms/.test(hungMessage) && Date.now() - started < 5000,
    'HARNESS-A a hung page evaluation fails after its own 1.5 s limit', { hungMessage, ms: Date.now() - started });

  await dismissIntro(p);
  await fits(p, 'Starting Menu');

  // CWB-02 stand switching with the frame sampler. It runs first, so the Scots pine and Sitka packs load during it.
  const pine = holdPinePack(p.cdp);
  await pine.start();
  const switches = [
    ['custom sessile oak', () => createCustom(p, { label: 'oak', dims: { widthM: 45, depthM: 50 }, racks: 3, mix: only(1) })],
    ['custom Scots pine (pack held until 900 ms after creation)', async () => {
      await createCustom(p, { label: 'pine', dims: { widthM: 45, depthM: 50 }, racks: 3, mix: only(3) });
      pine.arm();
    }],
    ['custom Sitka spruce', () => createCustom(p, { label: 'sitka', dims: { widthM: 45, depthM: 50 }, racks: 3, mix: only(0) })],
    ['custom downy birch', () => createCustom(p, { label: 'birch', dims: { widthM: 45, depthM: 50 }, racks: 3, mix: only(4) })],
    ['Scenario 1', async () => {
      const old = await js('s.view.sessionId');
      await click('#menu-open');
      await click('#start-guided');
      await click('[data-briefing-begin]');
      // Without the desktop app (walk.js) Scenario 1 simply begins: no opening walk to cancel.
      await wait(`s.view.sessionId !== ${JSON.stringify(old)} && id('opening-veil').hidden`, 'Scenario 1 opened', 90000);
    }],
    ['custom beech after Scenario 1', () => createCustom(p, { label: 'beech', dims: { widthM: 45, depthM: 50 }, racks: 3, mix: only(2) })],
  ];
  const veilSeen = [];
  for (const [label, action] of switches) {
    const r = await standSwitch(p, label, action);
    console.log(`  [${tag}] ${label}: ${JSON.stringify(r)}`);
    veilSeen.push([label, r.veilFrames]);
    check(r.shown > 20 && r.hiddenShown === 0 && r.longestOddRun < ODD_RUN,
      `CWB-02 switch to ${label}: no bare-ground frame (${r.shown} visible frames sampled)`, r);
  }
  const held = await pine.stop();
  check(held >= 1 && veilSeen[1][1] > 0, 'CWB-02 the held Scots pine pack was covered by the loading veil', { held, veilSeen });
  await pageHealth(p, 'after stand switching');

  // CWB-01 six-species mix.
  const preview = await createCustom(p, { label: 'six-species 5 racks', dims: { widthM: 80, depthM: 70 }, racks: 5, stocking: 1500,
    mix: sixMix, money: true });
  await settled(p, 'six-species stand');
  const six = await js(STAND_SUMMARY);
  const lanes = preview && preview.data && preview.data.custom ? preview.data.custom.lanes : [];
  const fromPreview = { 'sitka-spruce': 0, 'sessile-oak': 0, beech: 0, 'scots-pine': 0, 'downy-birch': 0, 'common-alder': 0 };
  for (const l of lanes) {
    fromPreview['sitka-spruce'] += l.sitkaCount; fromPreview['sessile-oak'] += l.oakCount; fromPreview.beech += l.beechCount;
    fromPreview['scots-pine'] += l.scotsPineCount; fromPreview['downy-birch'] += l.birchCount; fromPreview['common-alder'] += l.alderCount;
  }
  const engineSorted = Object.fromEntries(Object.keys(fromPreview).map((k) => [k, six.engine[k] || 0]));
  check(lanes.length === 5 && JSON.stringify(engineSorted) === JSON.stringify(fromPreview) && six.living === preview.data.custom.livingStems,
    'CWB-01a six-species engine counts equal the server preview for the same input', { engineSorted, fromPreview });
  check(SPECIES.every((sp, i) => Math.abs((engineSorted[ENGINE_SPECIES[sp] || sp] / six.living) * 100 - sixMix[i]) <= 3),
    'CWB-01b each species within 3 points of its 50/20/10/10/5/5 share', engineSorted);
  const paths = Object.fromEntries(six.drawn);
  check(Object.keys(paths).length === 6 && ASSET_SPECIES.every((sp) => paths[sp] === 'asset') &&
    paths['downy-birch'] === 'procedural' && paths['common-alder'] === 'procedural' && six.drawnLiving === six.living,
    'CWB-01c all six species drawn: four asset models, birch and alder procedural, every living tree drawn', { paths, drawnLiving: six.drawnLiving });
  check(six.racks === 5 && six.emptyRacks === 0 && six.money === true && six.cashShown,
    'CWB-01d 5 racks, Money On with the cash readout shown', six);
  await fits(p, 'six-species stand');
  await p.shot(join(output, tag + '-six-species.png'));

  // CWB-03 Money Off / On and 3-8 rack layouts on varied plots.
  const layouts = [[48, 42, 3, false], [64, 60, 4, true], [75, 85, 5, false], [96, 90, 6, true], [100, 98, 7, false], [40, 112, 8, true]];
  for (const [w, l, racks, money] of layouts) {
    await createCustom(p, { label: `${racks} racks ${w}x${l}`, dims: { widthM: w, depthM: l }, racks, stocking: 1200,
      mix: sixMix, money });
    await settled(p, `${racks}-rack stand`);
    const sum = await js(STAND_SUMMARY);
    const geo = await js(RACK_GEOMETRY(w, l));
    check(sum.racks === racks && sum.emptyRacks === 0 && sum.money === money && sum.cashShown === money &&
      !sum.drawn.some(([, path]) => path === 'hidden'),
      `CWB-03a ${racks} racks on ${w} x ${l} m, Money ${money ? 'On' : 'Off'}: every rack planted and drawn`, sum);
    check(geo.anchors && geo.strips === racks - 1 && geo.clear && geo.aligned && geo.gatewayClear,
      `CWB-03b ${racks} racks: ${racks - 1} cleared 4 m racks, west gate opens onto a cleared rack`, geo);
    check(geo.wrapped && geo.outside && geo.banksDrawn && geo.bank.floatMaxM === 0 && geo.bank.buryMaxM <= geo.bank.skirtDepthM && geo.hawthorn > 0,
      `CWB-03c ${racks} racks: Earth-and-Stone bank and Spring Hawthorn wrap the plot and every rack end, grounded`, geo);
    await fits(p, `${racks}-rack stand`);
    if (racks === 8) await p.shot(join(output, tag + '-8-racks.png'));
  }

  // CWB-04 recipes the old seat search refused.
  const refused = [
    { label: 'refused recipe 2942', dims: { widthM: 47, depthM: 75.5 }, racks: 6, stocking: 2500, edge: 94, age: 46, seed: 62861598,
      pattern: 'Uniform', uniformClass: 'FreshMoistMineral', mix: [0, 46, 0, 0, 30, 24] },
    { label: 'refused recipe 2963', dims: { widthM: 108, depthM: 119 }, racks: 6, stocking: 1750, edge: 0, age: 48, seed: 14446565,
      pattern: 'StreamCorridor', mix: [15, 24, 28, 3, 12, 18] },
    { label: 'refused recipe 2976', dims: { widthM: 116, depthM: 99 }, racks: 5, stocking: 650, edge: 127, age: 22, seed: 97006370,
      pattern: 'Uniform', uniformClass: 'FreshMoistMineral', mix: [7, 53, 0, 0, 40, 0] },
  ];
  for (const spec of refused) {
    const pre = await createCustom(p, spec);
    await settled(p, spec.label);
    const sum = await js(STAND_SUMMARY);
    const stems = pre && pre.data && pre.data.custom ? pre.data.custom.livingStems : null;
    check(stems > 0 && !pre.data.refusal && sum.living === stems && sum.racks === spec.racks && sum.emptyRacks === 0 &&
      sum.drawnLiving === sum.living && !sum.drawn.some(([, path]) => path === 'hidden'),
      `CWB-04 ${spec.label} (${spec.dims.widthM} x ${spec.dims.depthM} m, ${spec.racks} racks) creates and draws all ${sum.living} stems`,
      { living: sum.living, stems, drawnLiving: sum.drawnLiving, refusal: pre && pre.data && pre.data.refusal });
  }

  // CWB-05 return to the builder from a running five-rack custom stand, and back.
  await createCustom(p, { label: 'five-rack stand', dims: { widthM: 75, depthM: 85 }, racks: 5, mix: [23, 18, 17, 15, 14, 13],
    money: true, stocking: 1500, seed: 73517 });
  await settled(p, 'five-rack stand');
  const session = await js('s.view.sessionId');
  await click('#menu-open');
  await click('#woodland-open');
  await wait("id('demo1-builder').open && id('demo1-body').checkVisibility()", 'builder reopened');
  check(await js("id('demo1-locked').hidden && id('demo1-unlock-chip').textContent === 'Unlocked for owner testing'"),
    'CWB-05a the builder reopens from a running custom stand (testing unlock named as such)');
  await fits(p, 'builder reopened over a custom stand');
  await click('#demo1-cancel');
  await click('#start-resume');
  await settled(p, 'back to the stand');
  check(await js(`s.view.sessionId === ${JSON.stringify(session)} && id('start-menu').hidden && !id('demo1-builder').open`),
    'CWB-05b Cancel and Back to the woodland return to the same custom stand');

  // CWB-06 the stand's own controls on the five-rack stand, then thinning, Save v3.
  await click('#overlays-toggle');
  await click('#overlay-moisture');
  await waitCheck(p, 'diag().management.moisture.customCells === 0 && s.moistureHidden && !s.busy',
    'CWB-06a Soil Moisture off: its cells leave the stand', 8000, '({ cells: diag().management.moisture.customCells, hidden: s.moistureHidden })');
  await click('#overlay-moisture');
  await waitCheck(p, 'diag().management.moisture.customCells > 0 && !s.moistureHidden && !s.busy',
    'CWB-06b Soil Moisture back on: its cells are drawn again', 8000, '({ cells: diag().management.moisture.customCells, hidden: s.moistureHidden })');
  await click('#overlays-toggle');
  const pick = await js(`(() => {
    const a = store.currentArea(), d = diag();
    for (const tree of a.trees) {
      const point = (${standTreePoint})(d, a.areaId, tree, document);
      if (point) return { point, treeId: tree.treeId };
    }
    return null;
  })()`);
  assert(pick, 'a tree crown to click on the five-rack stand');
  await p.press(pick.point);
  await waitCheck(p, `store.selectedId() === ${JSON.stringify(pick.treeId)} && !s.busy`, 'CWB-06c clicking a crown selects that tree');
  check(await js("!store.STAND_INSPECTION_ENABLED && id('crop-inspect-open').hidden"),
    'CWB-06d Inspect in the stand stays hidden after selecting a tree (owner decision 2026-12-18)');
  for (const type of ['mousePressed', 'mouseReleased']) {
    await p.cdp.send('Input.dispatchMouseEvent', { type, ...pick.point, button: 'right', clickCount: 1 });
  }
  await waitCheck(p, `store.currentArea().cropTreeIds.includes(${JSON.stringify(pick.treeId)}) && !s.busy && !s.view.pending.length`,
    'CWB-06e right-click marks the selected tree as a Crop Tree without felling');
  await click('#workplan-open');
  await click('#quick-mark-open');
  await fits(p, 'Quick-Mark card open');
  await click('#quick-mark-stage');
  await waitCheck(p, 's.view.pending.length > 0 && !s.view.approved && !s.busy', 'CWB-06f Quick-Mark staged a thinning in the active rack');
  await click('#extend-tab');
  await fits(p, 'Extend Treatment pane open');
  await waitCheck(p, "id('pane-extend').checkVisibility() && !id('extend-accept').disabled", 'CWB-06g Extend Treatment opens ready to apply', 8000,
    "({ pane: id('pane-extend').checkVisibility(), accept: id('extend-accept').disabled })");
  if (!await js("id('extend-accept').disabled || !id('extend-accept').checkVisibility()")) await click('#extend-accept');
  await waitCheck(p, 'new Set(s.view.pending.map((x) => x.areaId)).size > 1 && s.view.areas.filter((a) => a.cropTreeIds.length).length > 1 && !s.busy',
    'CWB-06h Extend Treatment staged work in other racks', 15000,
    '({ racks: [...new Set(s.view.pending.map((x) => x.areaId))], crop: s.view.areas.map((a) => a.cropTreeIds.length) })');
  await click('[data-pane-button="plan"]');
  await fits(p, 'Work Plan pane open');
  check(await js("id('plan-quote-details').hidden !== s.economyEnabled && s.economyEnabled"), 'CWB-06i Money On: the Work Plan shows its quote');
  await click('#approve');
  await wait('s.view.approved && !s.busy', 'approved');
  await fits(p, 'approved Work Plan');
  await click('#execute');
  await wait('!s.view.approved && !s.busy', 'executed');
  const felled = await js('s.view.areas.flatMap((a) => a.trees.filter((t) => !t.isLiving)).length');
  const felledRacks = await js('s.view.areas.filter((a) => a.trees.some((t) => !t.isLiving)).length');
  check(felled > 0 && felledRacks > 1, 'CWB-06j Execute felled the approved trees in more than one rack', { felled, felledRacks });
  savedSignature = await js(SIGNATURE);
  await click('#menu-open');
  await click('#saves-open');
  await fits(p, 'save dialog open');
  await js(`input('save-slot', ${JSON.stringify(SLOT)})`);
  await click('#save-do');
  await wait(`!!document.querySelector('[data-load="${SLOT}"]') && !s.busy`, 'saved slot listed');
  await fits(p, 'save dialog listing the new slot');
  const listed = await js(`(async () => (await (await fetch('api/multi/saves')).json()).slots.find((x) => x.slot === ${JSON.stringify(SLOT)}))()`);
  check(listed && listed.schemaVersion === 3 && listed.canLoad && listed.economyEnabled === true,
    'CWB-06k saved as a loadable Save v3 slot with Money On', listed);
  await pageHealth(p, 'page A');
}

// The page's own record of Scenario 1 progress: every Scenario 1 stage complete with every real step id (what the runner
// stores at the end of Stage 5). Five 50-year stages cannot be played here. The unlock record is never written by the test.
const SEED_SCENARIO_ONE_COMPLETE = `(async () => {
  const c = await import('./multi/tutorial/curriculum.js');
  const ids = c.scenarioOneLessonIds();
  const lessons = Object.fromEntries(ids.map((lessonId) => [lessonId, { completed: true,
    completedStepIds: c.lessonById(lessonId).steps.map((step) => step.id), activeStepId: null, baselines: {}, thenSnapshot: null }]));
  localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify({ schemaVersion: 1, opening: 'guided', activeLessonId: null, lessons,
    simplifyOverride: false }));
  return ids.length;
})()`;

async function journeyB(p) {
  const { js, wait, click } = p;
  await dismissIntro(p);
  check(await js(`localStorage.getItem(${JSON.stringify(UNLOCK_KEY)}) === null && id('woodland-open').getAttribute('data-locked') === 'true' &&
    !id('woodland-open-lock').hidden && !location.search.includes('unlock')`),
    'CWB-07a a fresh profile after the restart starts with no unlock record and a locked builder tile');
  check(await js(SEED_SCENARIO_ONE_COMPLETE) === 5, 'CWB-07b stored tutorial progress: the five Scenario 1 stages complete (no unlock record)');
  check(await js(`localStorage.getItem(${JSON.stringify(UNLOCK_KEY)}) === null`), 'CWB-07c the unlock record is still absent before the reload');
  await p.cdp.send('Page.reload', { ignoreCache: false });
  await pause(800);
  await dismissIntro(p);
  await waitCheck(p, `localStorage.getItem(${JSON.stringify(UNLOCK_KEY)}) === ${JSON.stringify(UNLOCK_EARNED)}`,
    'CWB-07d after the reload the page itself wrote the unlock record for the completed Scenario 1', 15000);
  await waitCheck(p, "id('woodland-open').getAttribute('data-locked') === 'false' && id('woodland-open-lock').hidden",
    'CWB-07e the builder tile is unlocked without ?unlock', 8000);
  await click('#saves-open');
  await wait(`!!document.querySelector('[data-load="${SLOT}"]')`, 'slot listed after restart');
  await fits(p, 'load dialog open');
  const before = await js('s.view.sessionId');
  await click(`[data-load="${SLOT}"]`);
  await fits(p, 'load confirmation open');
  await click('#load-do');
  await wait(`s.view.sessionId !== ${JSON.stringify(before)} && !s.busy && !id('saves-dialog').open && id('start-menu').hidden`,
    'loaded', 90000);
  await settled(p, 'loaded stand');
  check(await js(SIGNATURE) === savedSignature,
    'CWB-07f Load restores Money, cash, recipe, rack trees, crop marks, felled trees and every species');
  const sum = await js(STAND_SUMMARY);
  check(sum.racks === 5 && !sum.drawn.some(([, path]) => path === 'hidden') && sum.drawn.length === 6 && sum.cashShown,
    'CWB-07g the loaded stand draws all six species, none hidden, cash shown', sum);
  const session = await js('s.view.sessionId');
  await click('#menu-open');
  await click('#woodland-open');
  await waitCheck(p, "id('demo1-builder').open && id('demo1-body').checkVisibility() && id('demo1-locked').hidden && id('demo1-unlock-chip').textContent === 'Unlocked for good'",
    'CWB-07h the builder opens from the loaded custom stand ("Unlocked for good")', 8000,
    "({ open: id('demo1-builder').open, locked: !id('demo1-locked').hidden, chip: id('demo1-unlock-chip').textContent })");
  await fits(p, 'builder open over the loaded stand');
  if (await js("id('demo1-builder').open && !id('demo1-locked').hidden")) await click('#demo1-locked-back');
  else await click('#demo1-cancel');
  await click('#start-resume');
  await settled(p, 'loaded stand again');
  check(await js(`s.view.sessionId === ${JSON.stringify(session)}`) && await js(SIGNATURE) === savedSignature,
    'CWB-07i Cancel returns to the loaded stand unchanged');
  await fits(p, 'loaded stand');
  await pageHealth(p, 'page B');
}

// Negative controls (each on its own fresh server, so the Scots pine pack is not loaded yet). The loading veil is defeated
// in one of three ways while the pine pack is held back; both CWB-02 detectors must report the frames in which Scots pine
// is hidden on screen. If they did not, CWB-02 could pass while the bug it guards is present.
const VEIL_DEFEATS = {
  removed: "v.remove()",
  'display-none': "v.style.display = 'none'",
  transparent: "v.style.transition = 'none'; v.style.opacity = '0'",
  'filter-opacity': "v.style.filter = 'opacity(0)'",
  // A see-through filter on an ancestor (the view host) while the veil is up: coverage is unproven, so frames count as seen.
  'ancestor-filter': "host.style.filter = 'opacity(0)'",
};
async function journeyC(p, defeat) {
  await dismissIntro(p);
  // Held from before the oak stand appears, so the page's idle-time preload cannot load pine before the switch.
  const pine = holdPinePack(p.cdp);
  await pine.start();
  await createCustom(p, { label: 'control oak', dims: { widthM: 45, depthM: 50 }, racks: 3, mix: only(1) });
  await settled(p, 'control oak');
  await p.js(`(() => {
    const host = id('view25d-host');
    window.cwbVeilDefeat = new MutationObserver(() => {
      const veils = host.querySelectorAll('.view25d-veil');
      veils.forEach((v) => { ${VEIL_DEFEATS[defeat]}; });
      if (!veils.length) host.style.filter = '';
    });
    cwbVeilDefeat.observe(host, { childList: true });
    return true;
  })()`);
  const r = await standSwitch(p, 'control pine ' + defeat, async () => {
    await createCustom(p, { label: 'control pine', dims: { widthM: 45, depthM: 50 }, racks: 3, mix: only(3) });
    pine.arm();
  });
  r.held = await pine.stop();
  console.log(`  [${tag}] control (veil ${defeat}): ${JSON.stringify(r)}`);
  await p.js("cwbVeilDefeat.disconnect(); id('view25d-host').style.filter = ''; true");
  check(r.held >= 1 && r.hiddenShown > 0 && r.hiddenSpecies.includes('scots-pine') && r.veilFrames === 0,
    `CONTROL veil ${defeat}: the sampler reports visible frames with Scots pine hidden and no covering veil`, r);
  check(r.longestOddRun >= ODD_RUN, `CONTROL veil ${defeat}: the pixel check reports a bare-ground run`, r);
  if (defeat !== 'removed') { await pageHealth(p, `control page (veil ${defeat})`); return; }

  // The overflow check must see a page wider than the window, and on its own an open dialog wider inside than its box.
  const wide = await p.js(`(() => {
    const extra = document.createElement('div');
    extra.style.cssText = 'width:' + (innerWidth + 400) + 'px;height:4px';
    document.body.append(extra);
    const r = ${NO_OVERFLOW};
    extra.remove();
    return r;
  })()`);
  check(!wide.ok, 'CONTROL the overflow check reports a page 400 px wider than the window', wide);
  await p.click('#menu-open');
  await p.click('#saves-open');
  await fits(p, 'control save dialog open');
  const dialog = await p.js(`(() => {
    const extra = document.createElement('div');
    extra.style.cssText = 'width:2000px;height:4px';
    id('saves-dialog').append(extra);
    const r = ${NO_OVERFLOW};
    extra.remove();
    return r;
  })()`);
  check(!dialog.ok && dialog.doc <= dialog.innerWidth && dialog.body <= dialog.innerWidth &&
    dialog.boxes.some((b) => b.id === 'saves-dialog' && b.over > 1),
    'CONTROL the overflow check reports an open dialog wider inside than its box while the page itself fits', dialog);
  await fits(p, 'control save dialog after the wide child is removed');
  // On its own, the Work Plan's scrolling body wider inside than its box, while the page and the pane itself fit.
  await p.click('#saves-close');
  await p.click('#start-resume');
  await p.click('[data-pane-button="plan"]');
  await p.wait("id('plan-sheet-body').checkVisibility()", 'control Work Plan body shown');
  await fits(p, 'control Work Plan open');
  const planBody = await p.js(`(() => {
    const extra = document.createElement('div');
    extra.style.cssText = 'width:900px;height:4px';
    id('plan-sheet-body').append(extra);
    const r = ${NO_OVERFLOW};
    extra.remove();
    return r;
  })()`);
  const box = (name) => planBody.boxes.find((b) => b.id === name);
  check(!planBody.ok && planBody.doc <= planBody.innerWidth && planBody.body <= planBody.innerWidth &&
    box('pane-plan') && box('pane-plan').over <= 1 && box('plan-sheet-body') && box('plan-sheet-body').over > 1,
    'CONTROL the overflow check reports the Work Plan body scrolling sideways while the page and the pane fit', planBody);
  await fits(p, 'control Work Plan after the wide child is removed');
  await pageHealth(p, 'control page (veil removed)');
}

const setup = (extra = '') => ({
  webgl: true,
  beforeNavigate: (cdp) => cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: BEFORE_NAVIGATE + extra }),
});

let fatal = null;
try {
  if (FAULTS.length) console.log(`FAULTS INJECTED [${tag}]: ${FAULTS.join(', ')} (this run must FAIL)`);
  // --control-only runs just the negative controls (below): a quick check of the detectors.
  const full = !process.argv.includes('--control-only');
  if (full) await withServer(scratch, 'cwb', async (url) => {
    assert(!PROTECTED_PORTS.includes(Number(new URL(url).port)), 'protected port');
    await withPage(scratch, width, height, tag + '-a', url + '?unlock=builder', async (p) => {
      try { await journeyA(p); }
      catch (error) { await p.shot(join(output, tag + '-a-failure.png')).catch(() => {}); throw error; }
    }, output, setup(FAULT_SCRIPT));
  }, check);
  // The same data folder after a real stop, a fresh browser profile with no unlock record and no ?unlock.
  if (full) await withServer(scratch, 'cwb', async (url) => {
    assert(!PROTECTED_PORTS.includes(Number(new URL(url).port)), 'protected port');
    await withPage(scratch, width, height, tag + '-b', url, async (p) => {
      try { await journeyB(p); }
      catch (error) { await p.shot(join(output, tag + '-b-failure.png')).catch(() => {}); throw error; }
    }, output, setup(FAULT_SCRIPT));
  }, check);
  // Each control on its own fresh server: a restarted server reopens the last woodland, whose Scots pine would be loaded.
  for (const defeat of Object.keys(VEIL_DEFEATS)) {
    await withServer(scratch, 'control-' + defeat, async (url) => {
      assert(!PROTECTED_PORTS.includes(Number(new URL(url).port)), 'protected port');
      await withPage(scratch, width, height, tag + '-c-' + defeat, url + '?unlock=builder', async (p) => {
        try { await journeyC(p, defeat); }
        catch (error) { await p.shot(join(output, tag + '-c-' + defeat + '-failure.png')).catch(() => {}); throw error; }
      }, output, setup());
    }, check);
  }
} catch (error) {
  fatal = error;
  console.log(`FAIL [${tag}] fatal: ${maskUrl(error.stack || error.message).slice(0, 1200)}`);
} finally {
  if (process.env.CWB_E2E_OUT) {
    await writeFile(join(output, tag + '-summary.json'), JSON.stringify({ passed, failed, fatal: fatal ? fatal.message : null }, null, 2) + '\n')
      .catch(() => {});
  }
  await rm(scratch, { recursive: true, force: true, maxRetries: 3 });
}
console.log(`CWB-E2E [${tag}]: ${failed.length || fatal ? 'FAIL' : 'PASS'} (${passed} passed, ${failed.length + (fatal ? 1 : 0)} failed)`);
process.exit(failed.length || fatal ? 1 : 0);
