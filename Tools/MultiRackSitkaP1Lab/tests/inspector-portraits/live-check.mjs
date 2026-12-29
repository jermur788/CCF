// Live Tree Inspector portrait check for Scots pine, Downy birch and Common alder (native Chromium over CDP, no Playwright).
// One fresh sitkap1-ui process on an ephemeral loopback port and one fresh browser profile per viewport, through the shared
// harness in tests/tutorial-flow-fix/harness.mjs. Zero Unity launches.
//
// With --scenario-one, check real stem icons, marks and a year change on the Scenario One starter instead of the presets.
// For each viewport (1920x1080 and 1280x720) it opens the real wet-valley birch/alder preset, then the Scots pine preset, and
// for a living tree of each new species shows Woodland, Crop Tree and Habitat Tree through the real inspector buttons, and
// Pruned through the real engine (Prune order, approve, execute) when the engine allows it. It also selects a tree felled by
// a real Fell order, and a tree the engine killed after real engine years (api/multi/year/advance), and goes back. It checks the frame size and accents, aria-hidden, local ids, no clipping and no horizontal
// scroll, and that the page logged no console, CSP, 404 or 5xx problems. It also parses all 48 module SVGs with DOMParser.
// The tree title must show completely in every one of these views. Sitka spruce, pine, birch and alder are each checked with
// a three-digit title ("R1-182") as Woodland, Crop Tree, Habitat Tree and Pending Fell. Once per viewport the
// title is also cut on purpose in several ways, to prove that the same measurement reports it, and then put back.
//
// Run from Tools/MultiRackSitkaP1Lab after a Release build of src/Ui:
//   CHROMIUM=/usr/bin/chromium-browser DOTNET=$(command -v dotnet) NODE_OPTIONS=--no-warnings \
//     node tests/inspector-portraits/live-check.mjs [--shots <dir>] [--only=1920|1280] [--species=a,b] [--scenario-one]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { makeScratch, pause, until, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { revealFor } from '../shared/start-menu.mjs';

const args = process.argv.slice(2);
const shotsAt = args.indexOf('--shots');
const shotsDir = shotsAt >= 0 ? args[shotsAt + 1] : null;
const only = args.find((a) => a.startsWith('--only='))?.slice(7);
const scenarioOne = args.includes('--scenario-one');
const webgl = !args.includes('--no-webgl');
const RESERVED_PORTS = [5187, 33767, 34567, 43649, 46593];
// --species=scots-pine (for example) limits a debugging run to the presets holding those species; the full check runs all.
const onlySpecies = args.find((a) => a.startsWith('--species='))?.slice(10).split(',');
const PRESETS = [
  { presetId: 'fm-064-wet-valley-birch-alder-v1', species: ['downy-birch', 'common-alder'] },
  { presetId: 'fm-064-scots-pine-sitka-two-zone-v1', species: ['scots-pine'] },
].map((preset) => ({ ...preset, species: preset.species.filter((sp) => !onlySpecies || onlySpecies.includes(sp)) })).filter((preset) => preset.species.length);
const ACCENTS = { crop: ['rgb(228, 195, 132)', 'rgba(165, 137, 85, 0.667)'], habitat: ['rgb(63, 155, 84)', 'rgb(111, 191, 115)'] };
const FORM_KEYS = ['coarse', 'forked', 'cavity', 'sweep'];
const THREE_DIGITS = /^R\d+-\d{3}$/;
const STORE = "(await import(new URL('multi/store.js', location.href)))";
// Software WebGL (SwiftShader) on a busy CPU can freeze the page for several minutes after a woodland re-read or an executed
// plan. Allow slow stand redraws, but check the portrait promptly once the page settles.
const SLOW = 600000;
process.env.CDP_EVALUATE_TIMEOUT_MS ||= String(SLOW);

const scratch = await makeScratch();
const output = join(scratch, 'out');
await mkdir(output, { recursive: true });
if (shotsDir) await mkdir(shotsDir, { recursive: true });

let passed = 0;
let failed = 0;
const notes = [];
function ok(pass, label, detail) {
  if (pass) passed += 1; else failed += 1;
  console.log((pass ? 'PASS ' : 'FAIL ') + label + (pass || detail === undefined ? '' : ' :: ' + JSON.stringify(detail).slice(0, 600)));
  return pass;
}
function note(text) { notes.push(text); console.log('NOTE ' + text); }

// Page code: the title's own drawn text (one rectangle per line) and everything in the panel that cuts it, from the title
// element itself up to the pane. Each entry names the element and the way it cuts, for example "insp-id horizontal". The
// real checks (SNAPSHOT) and the deliberate cuts (proveTitleCheck) both use this one function.
const MEASURE_TITLE = `function measureTitle() {
  const heading = document.getElementById('insp-id');
  const text = document.createRange();
  text.selectNodeContents(heading);
  const titleLines = [...text.getClientRects()].map((line) => line.toJSON());
  // A line's rectangle is as tall as the font allows, which can be taller than the title's own box although no letter is cut.
  // So the title's own box is compared with the height of the letters. Ancestors must hold the whole rectangle.
  const pen = document.createElement('canvas').getContext('2d');
  pen.font = getComputedStyle(heading).font;
  const ink = pen.measureText(heading.textContent);
  const above = Math.max(0, ink.fontBoundingBoxAscent - ink.actualBoundingBoxAscent);
  const below = Math.max(0, ink.fontBoundingBoxDescent - ink.actualBoundingBoxDescent);
  const titleCutBy = [];
  for (let el = heading; el && el.id !== 'pane-tree'; el = el.parentElement) {
    const own = el === heading;
    const style = getComputedStyle(el);
    const report = (how) => titleCutBy.push((el.id || el.className) + ' ' + how);
    // Overflow and paint containment cut at the inside of the border, separately for each axis.
    const b = el.getBoundingClientRect();
    const left = b.left + parseFloat(style.borderLeftWidth), right = b.right - parseFloat(style.borderRightWidth);
    const top = b.top + parseFloat(style.borderTopWidth), bottom = b.bottom - parseFloat(style.borderBottomWidth);
    const paint = /paint|strict|content/.test(style.contain);
    if ((paint || style.overflowX !== 'visible') && titleLines.some((line) => line.left < left - 0.05 || line.right > right + 0.05)) report('horizontal');
    if ((paint || style.overflowY !== 'visible') && titleLines.some((line) => own
      ? line.top + above < top - 0.5 || line.bottom - below > bottom + 0.5
      : line.top < top - 0.05 || line.bottom > bottom + 0.05)) report('vertical');
    // These can cut any shape, and nothing around the title needs them, so using one at all is reported.
    if (style.clipPath !== 'none') report('clip-path');
    if (style.clip !== 'auto') report('clip');
    if (style.maskImage !== 'none') report('mask');
  }
  return { titleText: heading.textContent, titleLines, titleCutBy, close: document.getElementById('inspect-close').getBoundingClientRect().toJSON() };
}`;

// Deliberate cuts for proveTitleCheck: inline styles by element id, and the only thing the measurement must report (null:
// nothing is cut, so it must stay silent). The margins give the cut text room, so that no ancestor cuts it as well.
const TITLE_BREAKS = [
  { name: 'the title cuts its own width', reports: 'insp-id horizontal',
    styles: { 'insp-id': 'display: block; width: 36px; white-space: nowrap; overflow: hidden' } },
  { name: 'the title cuts its own width with an ellipsis', reports: 'insp-id horizontal',
    styles: { 'insp-id': 'display: block; width: 36px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis' } },
  { name: 'the title cuts its own height only', reports: 'insp-id vertical',
    styles: { 'insp-id': 'display: block; height: 12px; margin-bottom: 40px; white-space: nowrap; overflow-x: visible; overflow-y: clip' } },
  { name: 'the title keeps only its first line', reports: 'insp-id vertical',
    styles: { 'insp-id': 'display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; width: 2.3em; margin-bottom: 40px; white-space: normal; word-break: break-all; overflow: hidden' } },
  { name: 'the title has a clip-path', reports: 'insp-id clip-path',
    styles: { 'insp-id': 'display: block; clip-path: inset(0 40px 0 0)' } },
  { name: 'the element around the title cuts it', reports: 'inspector-heading horizontal',
    styles: { 'insp-id': 'white-space: nowrap', 'inspector-heading': 'flex: none; width: 36px; overflow: hidden' } },
  { name: 'a title box that hides overflow but holds every letter', reports: null,
    styles: { 'insp-id': 'display: block; white-space: nowrap; overflow: hidden' } },
];

// Everything the checks need about the inspector and its portrait, measured in the page.
const SNAPSHOT = `(async () => {
  ${MEASURE_TITLE}
  const s = ${STORE};
  await Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1000))]);
  await new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); setTimeout(done, 400); });
  const id = s.selectedId();
  const tree = id ? s.treeIn(s.state.areaId, id) : null;
  const item = id ? s.itemOf(s.state.areaId, id) : null;
  const box = document.getElementById('insp-portrait');
  const svg = box?.querySelector('svg');
  const head = document.querySelector('#inspector-body .ref-head');
  const title = document.querySelector('#inspector-body .ref-id');
  const r = (el) => el ? el.getBoundingClientRect().toJSON() : null;
  const st = box && getComputedStyle(box);
  const defs = svg ? [...svg.querySelectorAll('[id]')].map((el) => el.id) : [];
  const refs = svg ? [...svg.querySelectorAll('*'), svg].flatMap((el) => [...el.attributes].flatMap(({ name, value }) => {
    if (name === 'aria-labelledby') return value.split(/\\s+/);
    if (name === 'href' || name === 'xlink:href') return [value.slice(1)];
    return [...value.matchAll(/url\\(#([^)]+)\\)/g)].map((m) => m[1]);
  })) : [];
  const overflow = ['#pane-tree', '#tree-panel', '#inspector-body .ref-card', '#inspector-body .ref-head', '#inspector-body .ref-id']
    .filter((sel) => {
      const el = document.querySelector(sel);
      // The Close button extends into the grid gap. The text must still fit and stay clear of it.
      const limit = el === head ? Math.ceil(r(document.getElementById('inspect-close')).right - r(head).left) : 0;
      return el && el.scrollWidth > Math.max(el.clientWidth, limit);
    });
  return {
    id, species: id ? s.speciesOf(id) : null, living: tree?.isLiving ?? null, status: item?.status ?? null, crop: Boolean(item?.isCrop),
    habitat: id ? s.isHabitatTree(s.state.areaId, id) : null, slot: Boolean(box), key: box?.dataset.portrait ?? null,
    state: box?.dataset.portraitState ?? null, count: head ? head.querySelectorAll('.tree-portrait svg').length : -1,
    stem: document.querySelector('#insp-form [data-stem]')?.dataset.stem,
    ...measureTitle(),
    page: [innerWidth, innerHeight, document.documentElement.scrollWidth, document.documentElement.clientWidth], overflow,
    head: r(head), title: r(title), frame: r(box), svgRect: r(svg), radius: st?.borderRadius ?? null,
    color: st?.borderTopColor ?? null, outline: st?.outlineColor ?? null, outlineStyle: st?.outlineStyle, outlineWidth: st?.outlineWidth ?? null,
    viewBox: svg?.getAttribute('viewBox') ?? null, hidden: box ? [box.getAttribute('aria-hidden'), svg?.getAttribute('aria-hidden')] : null,
    focusable: svg?.getAttribute('focusable') ?? null, defs: defs.length, refs: refs.length,
    local: refs.every((ref) => svg.contains(document.getElementById(ref))),
    unique: defs.every((d) => document.querySelectorAll('[id="' + d + '"]').length === 1),
    markup: svg ? svg.outerHTML.length : 0,
  };
})()`;

async function runViewport(width, height) {
  let deadSeen = false;
  let lastHabitat = null;
  let titleCheckProven = false;
  const tag = 'portraits-' + width;
  const frameSize = width === 1920 ? [64, 76] : [56, 66];
  const L = (text) => width + 'x' + height + ' ' + text;
  await withServer(scratch, tag, async (url) => {
    const port = Number(new URL(url).port);
    ok(port > 0 && !RESERVED_PORTS.includes(port), L('server is on an ephemeral loopback port that is not reserved'), port);
    await withPage(scratch, width, height, tag, url, async (p) => {
      const snap = () => p.js(SNAPSHOT, { timeoutMs: SLOW });
      const calm = () => p.wait("!document.documentElement.classList.contains('busy')", 'UI idle', SLOW);
      // A real click on a control, first opening the closed container that holds it with its own toggle (shared helper).
      const act = async (selector) => { await calm(); await revealFor(p.cdp, selector); await calm(); await still(selector); await p.click(selector); };
      // The panel moves while a tree's readings arrive, and a click aimed just before that lands on the control next to the
      // intended one. So wait until the control stays in place.
      const still = (selector) => p.wait(`(async () => {
        const control = document.querySelector(${JSON.stringify(selector)});
        if (!control) return true; // the click reports a missing control
        control.scrollIntoView({ block: 'center', inline: 'nearest' });
        const top = control.getBoundingClientRect().top;
        await new Promise((done) => setTimeout(done, 300));
        return control.isConnected && control.getBoundingClientRect().top === top;
      })()`, selector + ' to stay in place', SLOW);
      // The "Preparing the woodland" loading screen (the intro dialog) and the opening veil cover the workspace until the
      // stand is drawn; software WebGL makes that slow.
      // After an executed plan or a re-read woodland the stand redraw can freeze the page for one to several minutes
      // (SwiftShader): wait until the page answers quickly three times in a row.
      const steady = async () => {
        const end = Date.now() + SLOW;
        for (let quick = 0; quick < 3 && Date.now() < end;) {
          const t0 = Date.now();
          const answered = await p.js('1', { timeoutMs: 10000 }).then(() => true, () => false);
          quick = answered && Date.now() - t0 < 2000 ? quick + 1 : 0;
          await pause(answered ? 1500 : 500);
        }
      };
      // A real click whose effect is checked in the engine state the page holds. On a heavily loaded CPU a click can be lost
      // (it lands while the panel is re-rendering). Only when the page is steady and idle and the effect is still missing
      // is the control clicked again (at most three clicks), so a slow click is never doubled.
      const actUntil = async (selector, effect, label) => {
        const met = () => p.js(`(async () => Boolean(${effect}))()`, { timeoutMs: SLOW });
        for (let attempt = 1; attempt <= 3; attempt += 1) {
          await act(selector);
          if (await p.wait(`(async () => Boolean(${effect}))()`, label, 60000).then(() => true, () => false)) return;
          await steady();
          await calm();
          if (await met()) return;
          console.log('INFO ' + L(selector + ' click ' + attempt + ' had no effect (' + label + '); clicking again'));
        }
        await p.wait(`(async () => Boolean(${effect}))()`, label, SLOW);
      };
      const settled = () => p.wait("!document.getElementById('intro-screen')?.open && !document.getElementById('opening-veil')?.checkVisibility() && !document.documentElement.classList.contains('busy')",
        'loading screen gone', SLOW);
      const shot = async (name) => { if (shotsDir) await p.shot(join(shotsDir, 'live-' + width + 'x' + height + '-' + name + '.png')); };
      const api = (path, body) => p.js(`(async () => { const r = await fetch(${JSON.stringify(path)}, ${body === undefined
        ? "{ cache: 'no-store', credentials: 'omit' }"
        : `{ method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
        let payload = null; try { payload = await r.json(); } catch {} return { status: r.status, payload }; })()`, { timeoutMs: SLOW });

      await dismissIntroOpening(p.cdp);
      const start = scenarioOne ? '#start-guided' : '#start-controls';
      await p.wait(`document.querySelector('${start}')?.checkVisibility()`, 'Starting Menu', 30000);
      await pause(800);
      await p.click(start);
      if (scenarioOne) await p.click('[data-briefing-begin]');
      await p.wait("document.getElementById('start-menu').hidden && Boolean(document.querySelector('#view25d-host canvas'))", 'woodland', SLOW);
      await settled();
      await p.click('#learn-open');
      await p.click('#tutorial-menu-pause');
      await p.wait("!document.getElementById('tutorial-menu-pause')", 'lesson paused', SLOW);
      await p.wait(`(async () => Boolean(${STORE}.state.view))()`, 'store has a view', SLOW);

      // ---- 48 module SVGs under the browser's strict XML parser --------------------------------------------------------
      const parsed = await p.js(`(async () => {
        const { TREE_ILLUSTRATIONS } = await import(new URL('multi/panels/tree-illustrations.js', location.href));
        const out = [];
        for (const [sp, set] of Object.entries(TREE_ILLUSTRATIONS)) for (const [st, svg] of Object.entries(set)) {
          const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
          out.push([sp + ' ' + st, doc.documentElement.nodeName, doc.getElementsByTagName('parsererror').length]);
        }
        return out;
      })()`);
      ok(parsed.length === 48 && parsed.every(([, root, errors]) => root === 'svg' && errors === 0),
        L('all 48 portrait SVGs parse cleanly with DOMParser image/svg+xml'), parsed.filter(([, root, e]) => root !== 'svg' || e));

      if (scenarioOne) {
        await checkForms();
        const problems = p.problems();
        ok(problems.length === 0, L('no page or network errors'), problems.slice(0, 8));
        return;
      }

      for (const preset of PRESETS) {
        // ---- Open the preset woodland through the supported woodland API, then re-read the live UI ----------------------
        const view = (await api('api/multi/view')).payload.view;
        const made = await api('api/multi/woodland/new', { choice: 'preset', presetId: preset.presetId, economyEnabled: true,
          fence: { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision }, confirmDiscardUnsaved: true });
        ok(made.status === 200, L('opened preset ' + preset.presetId), made.status);
        await act('#reread');
        await steady();
        await calm();
        if (await p.js("Boolean(document.getElementById('details-dialog')?.open)", { timeoutMs: SLOW })) await act('#details-close');
        await steady();
        await p.wait(`(async () => { const s = ${STORE}; return Boolean(s.state.ecology?.speciesByTreeId) && s.state.view.areas.length >= 2
          && Object.values(s.state.ecology.speciesByTreeId).some((v) => ${JSON.stringify(preset.species)}.includes(v)); })()`,
          'preset ecology loaded', SLOW);
        await p.wait("Boolean(document.querySelector('#view25d-host canvas'))", '2.5D stand canvas', SLOW);
        await settled();

        const runtimeKeys = await p.js(`(async () => [...new Set(Object.values(${STORE}.state.ecology.speciesByTreeId))].sort())()`, { timeoutMs: SLOW });
        ok(preset.species.every((sp) => runtimeKeys.includes(sp)), L('ecology.speciesByTreeId emits ' + preset.species.join(' and ') + ' at runtime'), runtimeKeys);

        for (const species of preset.species) lastHabitat = { species, treeId: await speciesJourney(species) };
      }

      // ---- Dead tree through real engine years --------------------------------------------------------------------------
      // No preset starts with a dead tree. If none was met above, advance whole years through the same endpoint as the
      // Advance Year control (api/multi/year/advance) until the engine kills a tree in the active rack, re-read the page,
      // and switch from the last Habitat portrait to the dead tree and back.
      if (!deadSeen && lastHabitat?.treeId) {
        // Trees felled by the orders above are also "not living"; only a tree the engine killed counts here.
        const felled = new Set((await trees()).filter((t) => t.status === 'Felled').map((t) => t.treeId));
        let years = 0;
        let dead = null;
        while (!dead && years < 15) {
          const v = (await api('api/multi/view')).payload.view;
          const step = await api('api/multi/year/advance', { fence: { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision }, consentToCancelWork: true });
          if (!ok(step.status === 200, L('engine year ' + (years + 1) + ' advanced through api/multi/year/advance'), step.status)) break;
          years += 1;
          const after = (await api('api/multi/view')).payload.view;
          const area = after.areas.find((a) => a.trees.some((t) => t.treeId === lastHabitat.treeId));
          dead = area?.trees.find((t) => !t.isLiving && !felled.has(t.treeId)) ?? null;
        }
        if (ok(Boolean(dead), L('the engine produced a dead tree in the active rack within ' + years + ' years'), years)) {
          await act('#reread');
          await steady();
          await calm();
          if (await p.js("Boolean(document.getElementById('details-dialog')?.open)", { timeoutMs: SLOW })) await act('#details-close');
          await steady();
          await settled();
          await p.wait(`(async () => ${STORE}.treeIn(${STORE}.state.areaId, ${JSON.stringify(dead.treeId)})?.isLiving === false)()`, 'page shows the dead tree', SLOW);
          const list = await trees();
          const back = list.find((t) => t.treeId === lastHabitat.treeId && t.isLiving && t.habitat) ? 'habitat'
            : null;
          const home = back ? lastHabitat.treeId : list.find((t) => t.isLiving && t.status === 'Living' && t.species === lastHabitat.species && !t.crop && !t.habitat && plain(t))?.treeId;
          const role = back || 'woodland';
          await select(home);
          await expectPortrait(lastHabitat.species, role, lastHabitat.species + ' ' + home + ' shows its ' + role + ' portrait before the dead tree');
          await select(dead.treeId);
          const deadView = await expectBlank('dead tree ' + dead.treeId + ' (' + deadView0(list, dead.treeId) + ', after ' + years + ' engine years) shows no portrait and no gap');
          ok(deadView.living === false && deadView.status !== 'Felled' && deadView.status !== 'Living', L('the selected tree died in the engine, not by felling (isLiving false, status ' + deadView.status + ')'), deadView);
          if (shotsDir) await shot('dead-tree-no-portrait');
          await select(home);
          await expectPortrait(lastHabitat.species, role, lastHabitat.species + ' back from the dead tree: the ' + role + ' portrait returns');
        }
      }
      // ---- Sitka spruce: the same three-digit title check in every role ------------------------------------------------
      if (!onlySpecies || onlySpecies.includes('sitka-spruce')) await sitkaTitles();
      // ---- Page health -------------------------------------------------------------------------------------------------
      const problems = p.problems();
      ok(problems.length === 0, L('zero console errors, exceptions, CSP reports, failed loads, 404s and 5xx'), problems.slice(0, 8));

      async function checkForms() {
        let layout;
        for (const [label, stem, mark] of [
          ['R1-99', 'straight'], ['R1-122', 'coarse'], ['R2-13', 'forked'],
          ['R1-93', 'coarse', 'habitat'], ['R1-11', 'sweep', 'crop'],
        ]) {
          const id = await p.js(`(async () => ${STORE}.treeIdFromLabel('${label}'))()`);
          await select(id);
          const form = stem === 'straight' ? 'woodland' : stem;
          const show = async (role, step) => {
            const v = await expectPortrait('sitka-spruce', role, label + ' shows ' + role + ' (' + step + ')');
            ok(v.id === id && v.titleText === label && v.stem === stem && v.living &&
              v.crop === (role === 'crop') && v.habitat === (role === 'habitat'),
              L(label + ' stem icon and marks agree ' + step), [v.titleText, v.stem, v.crop, v.habitat]);
            const position = [v.head.x, v.head.width, v.frame.x, v.title.x];
            layout ??= position;
            ok(position.every((n, i) => n === layout[i]), L(label + ' frame and title stay aligned ' + step), position);
            await shot(label + '-' + step);
          };
          await show(form, stem);
          if (mark) {
            const button = '#' + mark + '-button';
            const marked = mark === 'crop' ? `${STORE}.itemOf(${STORE}.state.areaId, '${id}').isCrop`
              : `${STORE}.isHabitatTree(${STORE}.state.areaId, '${id}')`;
            await actUntil(button, marked, mark + ' marked');
            await show(mark, mark);
            await actUntil(button, '!' + marked, mark + ' removed');
            await show(form, 'unmarked');
          }
        }
        await act('#advance');
        await p.wait(`(async () => ${STORE}.state.view.source.ecologicalYear === 1 && !${STORE}.state.busy)()`, 'year one');
        await settled();
        // Advance Year opens Results. Return to Tree without selecting anything again.
        await act('[data-pane-button="tree"]');
        const after = await snap();
        ok(after.titleText === 'R1-11' && after.stem === 'sweep' && portraitOk(after, 'sitka-spruce', 'sweep'),
          L('R1-11 still shows sweep after advancing one year'), after);
        await shot('year-one');
      }

      function deadView0(list, id) { const t = list.find((x) => x.treeId === id); return (t?.status ?? '?') + ', ' + (t?.species ?? '?'); }
      async function trees() {
        return p.js(`(async () => { const s = ${STORE};
          const { fieldTagData } = await import(new URL('multi/map/map-key.js', location.href));
          const area = s.state.view.areas.find((a) => a.areaId === s.state.areaId);
          return area.trees.map((t) => ({ treeId: t.treeId, isLiving: t.isLiving, stem: fieldTagData(null, t, null).stem, species: s.speciesOf(t.treeId),
            status: s.itemOf(area.areaId, t.treeId)?.status ?? null, crop: Boolean(s.itemOf(area.areaId, t.treeId)?.isCrop),
            habitat: s.isHabitatTree(area.areaId, t.treeId), prune: s.pruneStatusOf(area.areaId, t.treeId) || null }));
        })()`, { timeoutMs: SLOW });
      }
      async function select(treeId) {
        await calm();
        if (!await p.js("Boolean(document.getElementById('quick-id')?.checkVisibility())", { timeoutMs: SLOW })) await act('[data-pane-button="tree"]');
        await p.js(`(() => { const el = document.getElementById('quick-id'); el.value = ${JSON.stringify(treeId)};
          el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); })()`, { timeoutMs: SLOW });
        await p.wait(`(async () => ${STORE}.selectedId() === ${JSON.stringify(treeId)} && !document.getElementById('inspector-body').hidden)()`, 'select ' + treeId, SLOW);
        await calm();
        await pause(150);
      }
      // The whole title is drawn: neither its own box nor an ancestor cuts it, it stays on one line, and it is clear of the Close button.
      function titleOk(v) {
        const [line] = v.titleLines;
        const underClose = line && line.right > v.close.left && line.left < v.close.right && line.bottom > v.close.top && line.top < v.close.bottom;
        return v.titleLines.length === 1 && line.width > 0 && v.titleCutBy.length === 0 && !underClose;
      }
      function layoutOk(v) {
        const pageOk = v.page[2] <= v.page[0] && v.overflow.length === 0 && titleOk(v);
        if (!v.slot) return pageOk && v.count === 0 && v.title && v.head && Math.abs(v.title.x - v.head.x) < 0.5;
        const f = v.frame, g = v.svgRect;
        return pageOk && f.width === frameSize[0] && f.height === frameSize[1] && v.radius === '12px' &&
          f.x >= v.head.x - 0.5 && f.right < v.title.x && f.y >= v.head.y - 0.5 && f.bottom <= v.head.bottom + 0.5 &&
          f.right <= width && f.bottom <= height && f.x >= 0 && f.y >= 0 &&
          Math.abs(g.x - f.x - 1) < 0.01 && Math.abs(g.y - f.y - 1) < 0.01 && Math.abs(f.right - g.right - 1) < 0.01 && Math.abs(f.bottom - g.bottom - 1) < 0.01;
      }
      function portraitOk(v, species, role) {
        const accentOk = role in ACCENTS ? v.color === ACCENTS[role][0] && v.outline === ACCENTS[role][1] && v.outlineWidth === '1px'
          : v.color === 'rgb(47, 87, 80)' && v.outlineStyle === 'none';
        return v.slot && v.key === species + '|' + role && v.state === role && v.count === 1 && v.viewBox === (role in ACCENTS ? '0 0 112 132' : '0 0 96 120') &&
          v.hidden?.[0] === 'true' && v.hidden?.[1] === 'true' && v.focusable === 'false' && v.unique && v.local && v.defs > 0 && v.refs > 0 &&
          accentOk && layoutOk(v);
      }
      async function expectPortrait(species, role, label) {
        await p.wait(`document.getElementById('insp-portrait')?.dataset.portraitState === ${JSON.stringify(role)}`, label, 5000).catch(() => {});
        const v = await snap();
        ok(portraitOk(v, species, role), L(label), v);
        return v;
      }
      // The state checks above also cover the title; this one makes sure it really was a three-digit title.
      function expectThreeDigits(v, species, role) {
        ok(THREE_DIGITS.test(v.titleText) && titleOk(v), L(species + ' "' + v.titleText + '" (' + role + ') shows its whole three-digit title on one line'),
          { text: v.titleText, lines: v.titleLines, cutBy: v.titleCutBy, title: v.title, close: v.close });
      }
      // Proves that the title check can fail: cuts the title on purpose, measures it with the code the real checks use, and
      // puts it back. Each cut is applied, measured and undone in one uninterrupted step, so the page cannot redraw in
      // between and no later check sees it.
      async function proveTitleCheck() {
        if (titleCheckProven) return;
        titleCheckProven = true;
        for (const { name, styles, reports } of TITLE_BREAKS) {
          const { broken, restored, unchanged } = await p.js(`(() => {
            ${MEASURE_TITLE}
            const styles = ${JSON.stringify(styles)};
            const saved = Object.keys(styles).map((id) => [document.getElementById(id), document.getElementById(id).getAttribute('style')]);
            const before = JSON.stringify(measureTitle());
            let broken;
            try {
              for (const [el] of saved) el.style.cssText += '; ' + styles[el.id];
              broken = measureTitle();
            } finally {
              // The page's CSP blocks setAttribute('style'). Chromium only removes the attribute completely once it was read.
              for (const [el, style] of saved) { el.style.cssText = style ?? ''; if (style === null && el.hasAttribute('style')) el.removeAttribute('style'); }
            }
            const restored = measureTitle();
            return { broken, restored, unchanged: JSON.stringify(restored) === before && saved.every(([el, style]) => el.getAttribute('style') === style) };
          })()`, { timeoutMs: SLOW });
          if (reports) ok(!titleOk(broken) && broken.titleCutBy.length === 1 && broken.titleCutBy[0] === reports, L('title check fails when ' + name + ' (' + reports + ')'), broken);
          else ok(titleOk(broken), L('title check stays silent for ' + name), broken);
          ok(titleOk(restored) && unchanged, L('title is whole again after: ' + name), { restored, unchanged });
        }
      }
      async function expectBlank(label) {
        const v = await snap();
        ok(!v.slot && v.count === 0 && layoutOk(v), L(label), v);
        return v;
      }
      async function approveAndExecute() {
        await act('[data-pane-button="plan"]');
        await actUntil('#approve', `${STORE}.state.view.approved`, 'plan approved');
        await actUntil('#execute', `!${STORE}.state.view.approved && !document.documentElement.classList.contains('busy')`, 'plan executed');
        await steady();
        await settled();
        await calm();
      }

      function plain(t) { return !FORM_KEYS.includes(t.stem) && !t.prune?.lifts; }
      function threeDigits(treeId) { return /-0*[1-9]\d\d$/.test(treeId); }
      async function queueFell(species, treeId) {
        await actUntil('#add-reference', `${STORE}.itemOf(${STORE}.state.areaId, ${JSON.stringify(treeId)})?.status === 'PendingFell'`, 'fell queued');
        expectThreeDigits(await expectPortrait(species, 'woodland', species + ' ' + treeId + ' keeps its portrait while Pending Fell'), species, 'Pending Fell');
      }
      async function sitkaTitles() {
        const species = 'sitka-spruce';
        const tree = (await trees()).find((t) => t.isLiving && t.status === 'Living' && t.species === species && !t.crop && !t.habitat && plain(t) && threeDigits(t.treeId));
        if (!ok(Boolean(tree), L(species + ': the active rack has a living tree with a three-digit title'))) return;
        const item = `${STORE}.itemOf(${STORE}.state.areaId, ${JSON.stringify(tree.treeId)})`;
        const isHabitat = `${STORE}.isHabitatTree(${STORE}.state.areaId, ${JSON.stringify(tree.treeId)})`;
        await select(tree.treeId);
        expectThreeDigits(await expectPortrait(species, 'woodland', species + ' ' + tree.treeId + ' shows the Woodland portrait'), species, 'Woodland');
        await proveTitleCheck();
        await actUntil('#crop-button', `${item}?.isCrop`, 'marked Crop Tree');
        expectThreeDigits(await expectPortrait(species, 'crop', species + ' Crop Tree shows the Crop portrait'), species, 'Crop Tree');
        await actUntil('#crop-button', `!${item}?.isCrop`, 'Crop Tree removed');
        await actUntil('#habitat-button', isHabitat, 'marked Habitat Tree');
        expectThreeDigits(await expectPortrait(species, 'habitat', species + ' Habitat Tree shows the Habitat portrait'), species, 'Habitat Tree');
        await actUntil('#habitat-button', '!' + isHabitat, 'Habitat Tree removed');
        await queueFell(species, tree.treeId);
      }

      async function speciesJourney(species) {
        const list = await trees();
        const living = list.filter((t) => t.isLiving && t.status === 'Living' && t.species === species && !t.crop && !t.habitat);
        if (!ok(living.length >= 3, L(species + ': the active rack has living trees of the species'), living.length)) return null;
        const wide = living.filter((t) => plain(t) && threeDigits(t.treeId));
        if (!ok(wide.length >= 2, L(species + ': the active rack has woodland portraits with three-digit titles'), living.map((t) => t.treeId))) return null;
        const target = wide[Math.floor(wide.length / 2)];
        await select(target.treeId);
        expectThreeDigits(await expectPortrait(species, 'woodland', species + ' ' + target.treeId + ' shows the Woodland portrait'), species, 'Woodland');
        if (species === 'downy-birch') await shot('downy-birch-woodland');
        await proveTitleCheck();

        // Crop Tree through the real button, then back.
        const item = `${STORE}.itemOf(${STORE}.state.areaId, ${JSON.stringify(target.treeId)})`;
        await actUntil('#crop-button', `${item}?.isCrop`, 'marked Crop Tree');
        expectThreeDigits(await expectPortrait(species, 'crop', species + ' Crop Tree (real #crop-button) shows the Crop portrait with the gold frame'), species, 'Crop Tree');
        if (species === 'scots-pine') await shot('scots-pine-crop');
        await actUntil('#crop-button', `!${item}?.isCrop`, 'Crop Tree removed');
        await expectPortrait(species, 'woodland', species + ' Crop Tree removed: back to Woodland');

        // Habitat Tree through the real button.
        await actUntil('#habitat-button', `${STORE}.isHabitatTree(${STORE}.state.areaId, ${JSON.stringify(target.treeId)})`, 'marked Habitat Tree');
        expectThreeDigits(await expectPortrait(species, 'habitat', species + ' Habitat Tree (real #habitat-button) shows the Habitat portrait with the green frame'), species, 'Habitat Tree');
        if (species === 'common-alder') await shot('common-alder-habitat');
        const habitatTree = target.treeId;

        // Pruned through the real engine where it allows it: a Prune order, approved and executed.
        const eligible = (await trees()).filter((t) => t.isLiving && t.status === 'Living' && t.species === species && !t.crop && !t.habitat && plain(t) && t.prune?.eligible);
        if (eligible.length) {
          const pruneTree = eligible[0].treeId;
          await select(pruneTree);
          await actUntil('#prune-add', `${STORE}.pruneStatusOf(${STORE}.state.areaId, ${JSON.stringify(pruneTree)})?.planState`, 'prune queued');
          await approveAndExecute();
          await select(pruneTree);
          const lifts = await p.js(`(async () => { const s = ${STORE}; return [s.pruneStatusOf(s.state.areaId, ${JSON.stringify(pruneTree)})?.lifts ?? null,
            s.s4Tree(s.state.areaId, ${JSON.stringify(pruneTree)})?.pruningLifts ?? null]; })()`, { timeoutMs: SLOW });
          ok(Math.max(...lifts.map((n) => n || 0)) > 0, L(species + ' ' + pruneTree + ': the engine recorded a pruning lift after the executed Prune order'), lifts);
          await expectPortrait(species, 'pruned', species + ' pruned through the real engine shows the Pruned portrait');
          if (species === 'downy-birch') await shot('downy-birch-pruned');
        } else {
          const reasons = [...new Set((await trees()).filter((t) => t.species === species && t.isLiving).map((t) => t.prune?.refusalReason).filter(Boolean))];
          note(width + 'x' + height + ' ' + species + ': the engine offers no eligible Prune (' + reasons.join('; ') + '); Pruned is covered by unit-test state only');
        }

        // Felled: a real Fell order, approved and executed, then select it and go back to the Habitat tree.
        const fellTree = (await trees()).find((t) => t.isLiving && t.status === 'Living' && t.species === species && !t.crop && !t.habitat && plain(t) && !t.prune?.planState
          && t.treeId !== habitatTree && threeDigits(t.treeId))?.treeId;
        if (ok(Boolean(fellTree), L(species + ': a separate living tree to fell'))) {
          await select(fellTree);
          await queueFell(species, fellTree);
          await approveAndExecute();
          await select(habitatTree);
          const before = await expectPortrait(species, 'habitat', species + ' Habitat portrait before switching to the felled tree');
          await select(fellTree);
          const felledView = await expectBlank(species + ' ' + fellTree + ' (executed Felled) shows no portrait and no gap');
          ok(felledView.status === 'Felled', L(species + ' the selected tree really is Felled in the engine'), felledView.status);
          if (species === 'scots-pine') await shot('scots-pine-felled-no-portrait');
          await select(habitatTree);
          const after = await expectPortrait(species, 'habitat', species + ' back from the felled tree: the Habitat portrait returns');
          ok(after.markup > 0 && before.markup > 0, L(species + ' the portrait remounts after the felled tree'));
        }

        // Dead: any standing or fallen dead tree in the rack (the engine's own records), then back.
        const dead = (await trees()).find((t) => !t.isLiving && t.status !== 'Felled');
        if (dead) {
          deadSeen = true;
          await select(dead.treeId);
          const deadView = await expectBlank(species + ' -> dead tree ' + dead.treeId + ' (' + dead.status + ', ' + dead.species + ') shows no portrait and no gap');
          ok(deadView.living === false, L('the selected dead tree is not living in the engine'), deadView);
          await select(habitatTree);
          await expectPortrait(species, 'habitat', species + ' back from the dead tree: the Habitat portrait returns');
        } else {
          note(width + 'x' + height + ' ' + species + ': no dead tree in the active rack at this point');
        }
        return habitatTree;
      }
    }, output, { webgl, beforeNavigate: seedTutorialOpeningNone });
  }, (pass, label, detail) => ok(pass, L(label), detail));
}

try {
  for (const [w, h] of [[1920, 1080], [1280, 720]]) {
    if (only && String(w) !== only) continue;
    await runViewport(w, h);
  }
} catch (error) {
  ok(false, 'driver ran to completion', String(error?.stack || error).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/').slice(0, 900));
}
for (const text of notes) console.log('NOTE ' + text);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
