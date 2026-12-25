// Thin, crown-matched ground rings: measured from the pixels the real page draws, in Overhead and in the angled 2.5D view.
//   A  the real page and a real engine woodland: the Crop and Habitat candidate rings switched on with the page's own buttons;
//   B  the real renderer (adapter.js) on a small frame that carries every other ring kind, on trees whose trunk diameters and
//      crown radii vary independently of each other.
// Each ring is isolated by comparing the canvas with and without the mark, then measured along rays from its centre: distance of
// the line from the tree's engine crown radius, line thickness across the stroke, and how steady both stay.
// The checks know nothing about the implementation, so they also run (and fail) on the version before this change.
// Usage: CHROMIUM=... DOTNET=... CCF_ANGLE=gl node tests/thin-ground-rings/drive-thin-rings.mjs --viewport 1920x1080 [--out <dir>]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { ADAPTER, CANVAS, DIAG, STORE, clickEl, evaluate, launchChrome, makeAuditor, newWoodland, sleep, wait25DReady, waitFor } from '../view25d-management-graphics/mg-cdp.mjs';

const opt = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);
const out = opt('out', null);
if (out) mkdirSync(out, { recursive: true });
const J = JSON.stringify;
let passed = 0, failed = 0;
const measurements = {};
function check(ok, title, data) {
  if (ok) passed += 1; else failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} [${W}x${H}] ${title}${ok || data === undefined ? '' : ' ' + J(data).slice(0, 700)}`);
}

// Limits, in CSS pixels. A 2 px line smoothed at both edges reads as 1.4 to 3 px across.
const LINE = { min: 1.4, max: 3 };
const RADIUS_TOLERANCE_PX = 1.5;

// ---- in-page tools --------------------------------------------------------------------------------------------------------
const TOOLS = `(() => {
  const T = window.__rings = {};
  T.grab = (canvas) => { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
  T.same = (a, b) => { for (let i = 0; i < a.data.length; i += 1) if (a.data[i] !== b.data[i]) return false; return true; };
  const median = (list) => { const s = list.slice().sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : null; };
  // rings: [{ id, xM, y, zM, r }] -> per ring the median distance (px) of its outermost line from the crown radius r, the
  // median thickness (px) across the line and the share of rays that met a line.
  T.measure = (d, canvas, off, on, rings) => {
    const box = canvas.getBoundingClientRect(), w = on.width, h = on.height;
    const change = (px, py) => {
      const at = (ix, iy) => { if (ix < 0 || iy < 0 || ix >= w || iy >= h) return 0; const k = 4 * (iy * w + ix);
        return Math.abs(on.data[k] - off.data[k]) + Math.abs(on.data[k + 1] - off.data[k + 1]) + Math.abs(on.data[k + 2] - off.data[k + 2]); };
      const ix = Math.floor(px - 0.5), iy = Math.floor(py - 0.5), fx = px - 0.5 - ix, fy = py - 0.5 - iy;
      return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
    };
    const point = (x, y, z) => { const p = d.projectWorldToClient(x, y, z); return [p.clientX - box.left, p.clientY - box.top]; };
    return rings.map((ring) => {
      const [cx, cy] = point(ring.xM, ring.y, ring.zM);
      const runs = []; let rays = 0;
      for (let i = 0; i < 90; i += 1) {
        const a = (i / 90) * Math.PI * 2;
        const [ex, ey] = point(ring.xM + Math.cos(a) * ring.r, ring.y, ring.zM + Math.sin(a) * ring.r);
        const [qx, qy] = point(ring.xM + Math.cos(a + 0.01) * ring.r, ring.y, ring.zM + Math.sin(a + 0.01) * ring.r);
        const len = Math.hypot(ex - cx, ey - cy), ux = (ex - cx) / len, uy = (ey - cy) / len;
        if (ex < 12 || ey < 12 || ex > w - 12 || ey > h - 12) continue;
        const tl = Math.hypot(qx - ex, qy - ey), slant = Math.abs(ux * (qy - ey) / tl - uy * (qx - ex) / tl); // ray against the line's normal
        rays += 1;
        const step = 0.25, values = [];
        for (let s = Math.max(1, len * 0.3); s <= len * 2.1 + 6; s += step) values.push([s, change(cx + ux * s, cy + uy * s)]);
        // Every separate peak on the ray, as wide as the part above half its height. Walking away from a peak stops where the
        // change rises again, so foliage that is recoloured with the mark does not merge with the line beside it.
        for (let k = 1; k < values.length - 1; k += 1) {
          const peak = values[k][1];
          if (peak < 36 || values[k - 1][1] >= peak || values[k + 1][1] > peak) continue;
          const walk = (dir) => { let at = k, low = peak;
            for (let j = k + dir; j >= 0 && j < values.length; j += dir) {
              const v = values[j][1]; if (v < peak / 2) break; if (v > low + peak * 0.12) break;
              if (v < low) low = v; at = j; }
            return at; };
          const start = walk(-1), end = walk(1);
          runs.push({ ray: i, off: ((values[start][0] + values[end][0]) / 2 - len) * slant, width: (values[end][0] - values[start][0] + step) * slant });
        }
      }
      // This tree's ring is what sits at one distance all the way round; a neighbour's ring only crosses some rays. Of several
      // such lines (a double ring) the outermost counts.
      const near = (off) => runs.filter((x) => Math.abs(x.off - off) <= 1.25);
      const support = runs.map((x) => new Set(near(x.off).map((y) => y.ray)).size), most = Math.max(0, ...support);
      const best = runs.filter((x, k) => support[k] >= most * 0.8).sort((x, y) => y.off - x.off)[0];
      const own = best ? near(best.off) : [];
      return { id: ring.id, r: ring.r, dbhCm: ring.dbhCm, offPx: median(own.map((x) => x.off)), widthPx: median(own.map((x) => x.width)),
        seen: rays ? new Set(own.map((x) => x.ray)).size / rays : 0, rays };
    });
  };
  return true;
})()`;

const round = (m) => ({ ...m, offPx: m.offPx === null ? null : Number(m.offPx.toFixed(2)), widthPx: m.widthPx === null ? null : Number(m.widthPx.toFixed(2)), seen: Number(m.seen.toFixed(2)) });
function judge(title, list, { seen = 0.75 } = {}) {
  const rows = list.filter((m) => m.rays >= 60).map(round);
  measurements[title] = rows;
  const widths = rows.map((m) => m.widthPx);
  check(rows.length > 0 && rows.every((m) => m.seen >= seen && m.offPx !== null && Math.abs(m.offPx) <= RADIUS_TOLERANCE_PX),
    `${title}: the ring lies on the engine crown radius (within ${RADIUS_TOLERANCE_PX} px) on ${rows.length} tree(s)`, rows);
  check(rows.length > 0 && widths.every((x) => x >= LINE.min && x <= LINE.max) && Math.max(...widths) - Math.min(...widths) <= 1,
    `${title}: the line is thin and equally thick on every tree (${Math.min(...widths)}..${Math.max(...widths)} px)`, rows);
}

async function shot(cdp, name) {
  if (!out) return;
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, `${W}x${H}-${name}.png`), Buffer.from(data, 'base64'));
}
const idle = (cdp) => waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle');
const settled = (cdp) => waitFor(cdp, `(async () => { const d = ${DIAG}; return d.camera.snap.animating === false; })()`, 'camera at rest');

// ---- A. the real page -----------------------------------------------------------------------------------------------------
async function realPage(cdp, url) {
  const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3,
    startAgeYears: 30, stemsPerHa: 700, seed: 20261204, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };
  await newWoodland(cdp, url, { choice: 'custom', recipe, standingDeadwood: true });
  await wait25DReady(cdp, 'real woodland');
  await idle(cdp);
  await evaluate(cdp, TOOLS);
  const toggle = async (kind, on) => {
    // The card may still be closing after the last choice, so a press can land on the closing one: press again if it stays shut.
    for (let tries = 0; tries < 5 && await evaluate(cdp, "document.getElementById('overlays-panel').hidden"); tries += 1) { await clickEl(cdp, '#overlays-toggle'); await sleep(300); }
    await waitFor(cdp, "!document.getElementById('overlays-panel').hidden", 'Overlays card open');
    if ((await evaluate(cdp, `document.getElementById('cand-${kind}-toggle').getAttribute('aria-pressed')`)) !== String(on)) await clickEl(cdp, `#cand-${kind}-toggle`);
    await waitFor(cdp, `(async () => { const d = ${DIAG}; return (d.management.candidates.${kind}.length > 0) === ${on}; })()`, `${kind} candidates ${on}`);
    await sleep(150);
  };
  for (const view of ['angled', 'overhead']) {
    if (view === 'overhead') { await evaluate(cdp, "document.getElementById('view25d-overhead').click()"); await sleep(300); await settled(cdp); }
    for (const kind of ['crop', 'habitat']) {
      await toggle('crop', false); await toggle('habitat', false);
      await evaluate(cdp, `(() => { window.__off = window.__rings.grab(${CANVAS}); return true; })()`);
      await toggle(kind, true);
      // The engine crown radius comes from the server payload in the store, never from the renderer's own diagnostics. Only
      // rings no other tree can hide are measured in the angled view: crowns in front of a ring still cover it.
      const list = await evaluate(cdp, `(async () => { const d = ${DIAG}, st = ${STORE}, canvas = ${CANVAS};
        const on = window.__rings.grab(canvas), trees = st.state.view.areas.flatMap((a) => a.trees.map((t) => ({ ...t, areaId: a.areaId })));
        const rings = d.management.candidates.${kind}.map((c) => { const t = trees.find((x) => x.areaId === c.areaId && x.treeId === c.treeId);
          return { id: t.treeId, xM: t.xm, zM: t.zm, y: (t.elevationM || 0) + t.heightM + 0.5, r: t.crownRadiusM, dbhCm: t.dbhCm }; });
        const box = canvas.getBoundingClientRect(); window.__points = rings.map((r) => d.projectWorldToClient(r.xM, r.y - 1.5, r.zM));
        window.__picksOn = window.__points.map((p) => { const h = d.hitTestClientPoint(p.clientX, p.clientY); return h && h.hitKind + ':' + (h.treeId || ''); });
        return window.__rings.measure(d, canvas, window.__off, on, rings); })()`);
      judge(`real page, ${view}, ${kind} candidates`, list.filter((m) => m.seen > (view === 'angled' ? 0.8 : 0.5)), { seen: 0.5 });
      const drawn = list.filter((m) => m.rays >= 60);
      check(drawn.filter((m) => m.seen > 0.5).length >= drawn.length * 0.5, `real page, ${view}, ${kind} candidates: most rings are visible (${drawn.filter((m) => m.seen > 0.5).length} of ${drawn.length})`, drawn.map(round));
      await shot(cdp, `real-${view}-${kind}`);
      if (kind === 'crop') {
        const still = await evaluate(cdp, `(async () => { const first = window.__rings.grab(${CANVAS}); for (let i = 0; i < 8; i += 1) { await new Promise((r) => setTimeout(r, 250));
          if (!window.__rings.same(first, window.__rings.grab(${CANVAS}))) return false; } return true; })()`);
        check(still, `real page, ${view}: the picture does not change over 2 s with nothing touched`);
      }
      await toggle(kind, false);
      const picks = await evaluate(cdp, `(async () => { const d = ${DIAG}; const off = window.__points.map((p) => { const h = d.hitTestClientPoint(p.clientX, p.clientY); return h && h.hitKind + ':' + (h.treeId || ''); });
        return { same: JSON.stringify(off) === JSON.stringify(window.__picksOn), trees: off.filter((x) => /^tree:./.test(x || '')).length, all: off.length }; })()`);
      check(picks.same && picks.trees > 0, `real page, ${view}, ${kind}: clicking through a ring picks the same tree as without it (${picks.trees} of ${picks.all} points on a tree)`, picks);
    }
  }
}

// ---- B. every ring kind ---------------------------------------------------------------------------------------------------
// Two rows of four well spaced trees: the first row has one crown radius and four trunk sizes, the second one trunk size and
// four crown radii.
const TREES = [[10, 2.5], [30, 2.5], [60, 2.5], [90, 2.5], [30, 1.4], [30, 2], [30, 3], [30, 4]];
async function everyKind(cdp) {
  await evaluate(cdp, `(async () => {
    const { createView25dRenderer } = ${ADAPTER}; const { createMapFrame } = await import(new URL('multi/map/contract.js', location.href).href);
    const host = document.createElement('div'); host.id = 'ring-bench'; Object.assign(host.style, { position: 'fixed', inset: '0', zIndex: '99999', background: '#fff' });
    document.body.append(host);
    const items = ${J(TREES)}.map(([dbhCm, radiusM], i) => ({ treeId: 'T-' + (i + 1), label: 'R1-' + (i + 1), speciesLabel: 'Sitka spruce', u: 7 + 14 * (i % 4), v: 24 - 14 * Math.floor(i / 4) - 5,
      xM: 7 + 14 * (i % 4), zM: 5 + 14 * Math.floor(i / 4), elevationM: 0, dbhCm, radiusM, heightM: 14, crownBaseM: 5, status: 'Living', isCrop: false, isHabitat: false,
      speciesId: 'sitka-spruce', prunePlanState: null, standsAsSnag: false, decayStageIndex: -1 }));
    const B = window.__bench = { host, revision: 1 };
    B.items = items;
    B.frame = (change = {}, all = {}) => { const { items: patch = {}, extra = {}, ...rest } = all;
      const area = { areaId: 'A', rackName: 'Rack 1', extent: { minXM: 0, minZM: 0, sideM: 56 }, polygon: [{ xm: 0, zm: 0 }, { xm: 56, zm: 0 }, { xm: 56, zm: 24 }, { xm: 0, zm: 24 }],
        groundElevations: [], planted: [], items: items.map((t) => ({ ...t, ...change, ...(patch[t.treeId] || {}) })) };
      return { ...createMapFrame({ sceneRevision: B.revision += 1, areaId: 'A', visibleAreas: [area], activeArea: area, selection: { kind: null, areaId: 'A', id: null }, ...rest }), ...extra }; };
    B.renderer = createView25dRenderer();
    B.renderer.mount(host, { initialFrame: B.frame() });
    B.renderer.render(B.frame());
    return true; })()`);
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d && d.mounted && d.renderCount > 0 && d.assets && d.assets.ready && d.renderPath === 'asset'; })()`, 'ring bench ready', 60000);
  await sleep(2500);
  const all = "items.map((t) => ({ areaId: 'A', treeId: t.treeId }))";
  const KINDS = {
    'retained Crop Tree': '[{ isCrop: true }]',
    'retained Habitat Tree': '[{ isHabitat: true }]',
    'pending Fell': "[{ status: 'PendingFell' }]",
    'approved Fell': "[{ status: 'ApprovedFell' }]",
    'draft Fell': '[{}, { draftIds: items.map((t) => t.treeId) }]',
    'pending Prune': "[{ prunePlanState: 'PendingPrune' }]",
    'approved Prune': "[{ prunePlanState: 'ApprovedPrune' }]",
    'proposed Crop Tree': `[{}, { extra: { extendPreview: { crop: ${all}, habitat: [], removal: [] } } }]`,
    'proposed Habitat Tree': `[{}, { extra: { extendPreview: { crop: [], habitat: ${all}, removal: [] } } }]`,
    'proposed felling': `[{}, { extra: { extendPreview: { crop: [], habitat: [], removal: ${all} } } }]`,
    'trees in a previewed extraction rack': `[{}, { extra: { extractionRacks: { executed: [], staged: null, preview: { trees: ${all} } } } }]`,
  };
  const grab = (args) => `(async () => { const { items } = window.__bench; window.__bench.renderer.render(window.__bench.frame(...${args})); await new Promise((r) => setTimeout(r, 60)); return window.__rings.grab(window.__bench.host.querySelector('canvas')); })()`;
  for (const view of ['angled', 'overhead']) {
    await evaluate(cdp, `(() => { const r = window.__bench.renderer; ${view === 'overhead' ? "r.setCamera({ kind: 'overhead', on: true });" : "r.setCamera({ kind: 'fit' });"} return true; })()`);
    await sleep(700); await settled(cdp);
    for (const zoom of ['whole stand', 'closer']) {
      if (zoom === 'closer') await evaluate(cdp, "(() => { for (let i = 0; i < 3; i += 1) window.__bench.renderer.setCamera({ kind: 'zoom', step: 1 }); return true; })()");
      for (const [kind, args] of Object.entries(KINDS)) {
        const list = await evaluate(cdp, `(async () => { const d = ${DIAG}, b = window.__bench, canvas = b.host.querySelector('canvas'); const off = await ${grab('[]')}; const on = await ${grab(args)};
          return window.__rings.measure(d, canvas, off, on, b.items.map((t) => ({ id: t.treeId, xM: t.xM, zM: t.zM, y: t.heightM + 0.55, r: t.radiusM, dbhCm: t.dbhCm }))); })()`);
        judge(`${view}, ${zoom}, ${kind}`, list, { seen: 0.4 });
      }
    }
    // All kinds at once on one stand, for the eye and for steadiness.
    await evaluate(cdp, `(async () => { const b = window.__bench; ${view === 'overhead' ? "b.renderer.setCamera({ kind: 'overhead', on: true });" : "b.renderer.setCamera({ kind: 'fit' });"}
      b.mixed = () => b.frame({}, { selection: { kind: 'tree', areaId: 'A', id: 'T-1' }, competition: { targetTreeId: 'T-1', topFive: ['T-2', 'T-3'].map((treeId, i) => ({ treeId, fieldTag: { rank: i + 1, stem: 'straight', crown: null, shields: [] } })) },
        candidateHalos: { crop: [{ areaId: 'A', treeId: 'T-6' }], habitat: [{ areaId: 'A', treeId: 'T-7' }] }, spotDraft: { areaId: 'A', u: 28, v: 12 },
        items: { 'T-1': { isCrop: true, prunePlanState: 'PendingPrune' }, 'T-3': { status: 'PendingFell' }, 'T-4': { isHabitat: true }, 'T-5': { status: 'ApprovedFell' } },
        extra: { extendPreview: { crop: [{ areaId: 'A', treeId: 'T-8' }], habitat: [], removal: [] },
          markCheck: [{ areaId: 'A', treeId: 'T-4', mark: 'HabitatTree', label: 'Habitat Tree' }] } });
      b.renderer.render(b.mixed()); return true; })()`);
    await sleep(700); await settled(cdp);
    await shot(cdp, `kinds-${view}`);
    const steady = await evaluate(cdp, `(async () => { const canvas = window.__bench.host.querySelector('canvas'); const first = window.__rings.grab(canvas); let still = true, moving = 0;
      for (let i = 0; i < 10; i += 1) { await new Promise((r) => setTimeout(r, 200)); if (!window.__rings.same(first, window.__rings.grab(canvas))) still = false;
        moving = Math.max(moving, document.getAnimations().filter((a) => a.effect?.target && window.__bench.host.contains(a.effect.target)).length); }
      return { still, moving }; })()`);
    check(steady.still, `${view}: all ring kinds together stay pixel-identical over 2 s`);
    const pin = await evaluate(cdp, `(async () => { const d = ${DIAG}, b = window.__bench, n = b.host.querySelector('.mark-check-pin'), t = b.items[3], s = getComputedStyle(n), box = n.getBoundingClientRect();
      const c = d.projectWorldToClient(t.xM, t.heightM + 0.5, t.zM), e = d.projectWorldToClient(t.xM, t.heightM + 0.5, t.zM + t.radiusM), f = d.projectWorldToClient(t.xM + t.radiusM, t.heightM + 0.5, t.zM);
      const reach = Math.max(Math.hypot(e.clientX - c.clientX, e.clientY - c.clientY), Math.hypot(f.clientX - c.clientX, f.clientY - c.clientY));
      return { animation: s.animationName, border: parseFloat(s.borderTopWidth), outsidePx: box.width / 2 - reach, offCentre: Math.hypot(box.x + box.width / 2 - c.clientX, box.y + box.height / 2 - c.clientY) }; })()`);
    check(pin.animation === 'none' && steady.moving === 0, `${view}: the "Check my marks" ring does not pulse`, { ...pin, moving: steady.moving });
    check(pin.border <= 2 && Math.abs(pin.outsidePx - 4) <= 1.5 && pin.offCentre <= 1.5, `${view}: the "Check my marks" ring is thin and hugs the crown (4 px outside it)`, pin);
  }
  // Steady while the view moves: small zoom changes must not make lines thicken, thin out or break up.
  const moving = [];
  for (let i = 0; i < 6; i += 1) {
    moving.push(...await evaluate(cdp, `(async () => { const d = ${DIAG}, b = window.__bench, canvas = b.host.querySelector('canvas'), items = b.items; b.renderer.setCamera({ kind: 'set', zoom: ${1 + i * 0.013} });
      const off = await ${grab('[]')}; const on = await ${grab("[{ status: 'ApprovedFell' }]")};
      return window.__rings.measure(d, canvas, off, on, b.items.map((t) => ({ id: t.treeId, xM: t.xM, zM: t.zM, y: t.heightM + 0.5, r: t.radiusM, dbhCm: t.dbhCm }))); })()`));
  }
  judge('while the view moves in small steps', moving, { seen: 0.95 });
}

await withFreshServer(async ({ url }) => {
  const chrome = await launchChrome(defaultChromiumExecutable(), 'default', W, H);
  const { cdp } = chrome;
  try {
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cdp.send(domain + '.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    const audit = makeAuditor(cdp);
    await seedTutorialOpeningNone(cdp);
    await cdp.send('Page.navigate', { url });
    await sleep(500);
    await waitFor(cdp, "document.readyState === 'complete' && Boolean(document.getElementById('view25d-host'))", 'first load');
    await realPage(cdp, url);
    await everyKind(cdp);
    audit.collect();
    check(audit.consoleIssues.length === 0 && audit.bad.length === 0 && audit.csp.length === 0, 'no console error, page error, failed request or content-policy refusal',
      { console: audit.consoleIssues, bad: audit.bad, csp: audit.csp });
  } finally {
    await chrome.close();
  }
}, { label: 'rings' });
if (out) writeFileSync(join(out, `${W}x${H}-measurements.json`), J(measurements, null, 1));
console.log(`THIN-RINGS ${failed ? 'FAIL' : 'PASS'} [${W}x${H}]: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
