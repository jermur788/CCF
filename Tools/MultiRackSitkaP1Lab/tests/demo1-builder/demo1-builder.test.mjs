// Demo 1 Woodland Builder, multi-size rectangular surround, Demo 1 scope and the Unified Woodland View
// (packet multi-2d-demo1-builder-unified-woodland-v1).
// Runs under plain Linux node with no packages: node tests/demo1-builder/demo1-builder.test.mjs
// Pure helpers are imported directly; modes/interactive.js is loaded through node:module registerHooks with its API / pane
// boundary replaced by no-op stubs, so the real setLens runs. The live engine answers (presets, preview, anchors, create) are
// checked separately by tests/demo1-builder/demo1-api-contract.mjs against the built server.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const multiUrl = new URL('../../src/Ui/multi/', import.meta.url);
const uiUrl = new URL('../../src/Ui/', import.meta.url);
const srcOf = (path) => readFileSync(new URL(path, multiUrl), 'utf8');
const uiSrc = (path) => readFileSync(new URL(path, uiUrl), 'utf8');

let passed = 0;
let failed = 0;
async function check(name, body) {
  try {
    await body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name);
    console.log('  ' + String(error && error.stack ? error.stack : error).split('\n').slice(0, 6).join('\n  '));
  }
}

const store = await import(new URL('store.js', multiUrl).href);
const curriculum = await import(new URL('tutorial/curriculum.js', multiUrl).href);
const surround = await import(new URL('map/view25d/surround.js', multiUrl).href);
const {
  DEMO1_BUILDER_TESTING_UNLOCK, DEMO1_UNLOCK_STORAGE_KEY, DEMO1_SPECIES_IDS, DEMO1_UNSAVED_CHOICES, LENS_IDS, LENSES, SCENARIO_SCOPES,
  SHORTCUTS, balanceMix, builderUnlockState, demo1CreateState, demo1FormFromPreset, demo1NeedsUnsavedChoice, demo1PlanModel,
  demo1Request, demo1Summary, isDemo1Scope, readBuilderUnlocked, recordBuilderUnlock, scopeAllowsSpecies, scopedExtensionSlots,
  shortcutAction, visibleLensIds,
} = store;

// ---- A minimal browser-storage double -------------------------------------------------------------------------------------
function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => { map.set(k, String(v)); }, removeItem: (k) => map.delete(k), map };
}
const blockedStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };

// ---- Engine-shaped anchor payloads for the four required sizes ----------------------------------------------------------
// Mirrors api/multi/** recipe.surroundAnchors (MultiApi.Demo1Builder.cs projecting Core's RectangularSurroundAnchors): outer
// boundary and setback outline counter-clockwise from the south-west corner, rack ends at each rack's centre line, gateway on
// the rack whose centre is nearest the middle (lower index on a tie), 2 m setback, 4 m gateway. The live contract harness
// checks the real engine output has this shape.
function anchorsFor(W, L, n) {
  const s = 2, gw = 4;
  const rackEnds = Array.from({ length: n }, (_, i) => {
    const x = (W * (2 * i + 1)) / (2 * n);
    return { rackIndex: i, south: { x, y: 0 }, north: { x, y: L } };
  });
  let gate = 0;
  rackEnds.forEach((r, i) => { if (Math.abs(r.south.x - W / 2) < Math.abs(rackEnds[gate].south.x - W / 2) - 1e-9) gate = i; });
  const rect = (w, so, e, no) => [{ x: w, y: so }, { x: e, y: so }, { x: e, y: no }, { x: w, y: no }];
  return {
    source: 'engine:RectangularSurroundAnchors', widthM: W, lengthM: L, rackCount: n, setbackM: s,
    outerBoundary: rect(0, 0, W, L), hedgerowSetbackOutline: rect(-s, -s, W + s, L + s),
    gateway: { rackIndex: gate, centre: { x: rackEnds[gate].south.x, y: 0 }, widthM: gw, depthM: s, outwardDirection: 'South', outwardUnitNormal: { x: 0, y: -1 } },
    rackEnds,
  };
}
function racksFor(W, L, n) {
  return Array.from({ length: n }, (_, i) => {
    const x0 = (W * i) / n, x1 = (W * (i + 1)) / n;
    return { rackIndex: i, areaId: 'R' + (i + 1), label: 'Rack ' + (i + 1), totalStems: 100,
      polygon: [{ xm: x0, zm: 0 }, { xm: x1, zm: 0 }, { xm: x1, zm: L }, { xm: x0, zm: L }] };
  });
}
// 112 x 120 m / 8: the 14 m minimum management rack (owner decision, 11 December 2026) needs at least 112 m for 8 racks.
const SIZES = [[40, 40, 2], [60, 80, 3], [80, 80, 5], [112, 120, 8]];

// =========================================================================================================================
// A. Demo 1 Woodland Builder
// =========================================================================================================================
const csharp = uiSrc('MultiApi.Demo1Builder.cs');
await check('B01 three ready-made rectangles; Preset 1 (3-Rack Mixed Showcase, 60/20/20) is the default', () => {
  const presets = [...csharp.matchAll(/new\("([\w-]+)", "([^"]+)",\s*\n\s*"[^"]*",\s*\n\s*new MultiDemo1Input\((\d+), (\d+), (\d+), (\d+), (\d+), (true|false), (\d+)\)\)/g)]
    .map((m) => ({ id: m[1], title: m[2], w: +m[3], l: +m[4], racks: +m[5], oak: +m[6], beech: +m[7], edge: m[8] === 'true' }));
  assert.deepEqual(presets.map(({ id, title, w, l, racks, oak, beech, edge }) => [id, title, w, l, racks, 100 - oak - beech, oak, beech, edge]), [
    ['mixed-showcase-3', '3-Rack Mixed Showcase', 60, 80, 3, 60, 20, 20, true],
    ['sitka-plantation-5', '5-Rack Sitka Plantation', 80, 80, 5, 100, 0, 0, true],
    ['practice-wood-2', '2-Rack Practice Wood', 40, 40, 2, 100, 0, 0, false],
  ]);
  assert.match(csharp, /Demo1Presets,\s*\n\s*Demo1Presets\[0\]\.PresetId,/, 'the default preset id is Preset 1');
  // The form a preset produces (what the page posts): sitka is the remainder, exactly Core's CustomSplit convention.
  const form = demo1FormFromPreset({ presetId: 'mixed-showcase-3', values: { widthM: 60, lengthM: 80, rackCount: 3, oakPercent: 20, beechPercent: 20, matureEdge: true, seed: 418203 } });
  assert.deepEqual({ ...form.mix }, { 'sitka-spruce': 60, 'sessile-oak': 20, beech: 20 });
  assert.deepEqual({ ...demo1Request(form) }, { widthM: 60, lengthM: 80, rackCount: 3, oakPercent: 20, beechPercent: 20, matureEdge: true, seed: 418203 });
});

await check('B02 Starting Age is Core\'s fixed Demo 1 age (25): a read-only chip, never a slider or a posted field', () => {
  const core = readFileSync(new URL('../../src/Core/MultiArea/ForestMaker/Demo1RectangularWoodland.cs', import.meta.url), 'utf8');
  assert.match(core, /internal const int StartAgeYears = 25;/);
  assert.match(csharp, /Demo1RectangularWoodland\.StartAgeYears,/, 'options pass Core\'s age through');
  const html = srcOf('multi.html');
  const dialog = html.slice(html.indexOf('<dialog id="demo1-builder"'), html.indexOf('</dialog>', html.indexOf('<dialog id="demo1-builder"')));
  assert.match(dialog, /<span id="demo1-age" class="d1-chip d1-age"[^>]*>Age 25<\/span>/);
  assert.ok(!/age[^"]*-range|id="demo1-age"[^>]*type=/.test(dialog), 'no age slider or age input');
  assert.ok(!('startAgeYears' in demo1Request({ widthM: 60, lengthM: 80, rackCount: 3, mix: { 'sitka-spruce': 100 }, seed: 1 })), 'age is never posted');
});

await check('B03 the three-species mix always totals 100 % and only Sitka spruce, sessile oak and beech exist', () => {
  assert.deepEqual([...DEMO1_SPECIES_IDS], ['sitka-spruce', 'sessile-oak', 'beech']);
  let mix = { 'sitka-spruce': 60, 'sessile-oak': 20, beech: 20 };
  const moved = balanceMix(mix, 'sessile-oak', 50);
  assert.deepEqual({ ...moved }, { 'sessile-oak': 50, 'sitka-spruce': 38, beech: 12 }, 'the others keep their 3:1 proportion');
  assert.deepEqual({ ...balanceMix({ 'sitka-spruce': 100, 'sessile-oak': 0, beech: 0 }, 'sitka-spruce', 40) }, { 'sitka-spruce': 40, 'sessile-oak': 30, beech: 30 }, 'two zeros share evenly');
  assert.equal(balanceMix(mix, 'beech', 140).beech, 100, 'clamped to 100');
  assert.equal(balanceMix(mix, 'beech', -5).beech, 0, 'clamped to 0');
  // A deterministic run of 500 slider moves never leaves 100 %, never goes negative, never fractional.
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 500; i++) {
    mix = balanceMix(mix, DEMO1_SPECIES_IDS[Math.floor(rnd() * 3)], Math.floor(rnd() * 101));
    const values = DEMO1_SPECIES_IDS.map((id) => mix[id]);
    assert.equal(values.reduce((t, v) => t + v, 0), 100);
    assert.ok(values.every((v) => Number.isInteger(v) && v >= 0 && v <= 100));
  }
  assert.ok(!('pine' in mix) && Object.keys(mix).length === 3);
  assert.match(csharp, /new MultiDemo1SpeciesDto\("sitka-spruce", "Sitka spruce"\),\s*\n\s*new MultiDemo1SpeciesDto\("sessile-oak", "Sessile oak"\),\s*\n\s*new MultiDemo1SpeciesDto\("beech", "European beech"\),\s*\n\s*\}/);
});

await check('B04 3,000-tree cap: Create is disabled above Core\'s cap, with a calm note from 2,500 trees; all from Core\'s flags', () => {
  assert.match(csharp, /private const int Demo1NearCapFromTrees = 2_500;/);
  assert.match(csharp, /OverCap: total > livingCap/);
  assert.match(csharp, /int livingCap = ForestMakerBounds\.MaxLivingStems;/);
  const ok = demo1CreateState({ livingTrees: 1008, livingTreeCap: 3000, nearCap: false, overCap: false });
  assert.deepEqual([ok.disabled, ok.tone], [false, 'ok']);
  const near = demo1CreateState({ livingTrees: 2520, livingTreeCap: 3000, nearCap: true, overCap: false });
  assert.deepEqual([near.disabled, near.tone], [false, 'near']);
  assert.match(near.message, /2,520 trees is a large woodland\. It will still work/);
  const over = demo1CreateState({ livingTrees: 3024, livingTreeCap: 3000, nearCap: true, overCap: true });
  assert.deepEqual([over.disabled, over.tone], [true, 'over']);
  assert.match(over.message, /about 3,024 trees, above the 3,000-tree limit/);
  assert.equal(demo1CreateState(null).disabled, true, 'no preview yet: disabled');
  assert.equal(demo1CreateState({ overCap: false }, { refusal: { message: 'width out of range' } }).disabled, true, 'a Core refusal disables Create');
  // The page never counts trees: the only tree figures are Core's livingTrees / livingTreeCap fields.
  const builder = srcOf('dialogs/woodland.js').slice(srcOf('dialogs/woodland.js').indexOf('// ---- Demo 1 Woodland Builder'));
  assert.ok(!/stemsPerHa|2100|10_?000|\* ?p\.widthM|widthM \* /.test(builder), 'no tree or area arithmetic in the builder code');
});

await check('B05 unsaved work: a calm inline choice (Save, Then Create / Replace Without Saving / Keep Working), focused on Keep Working', () => {
  assert.equal(demo1NeedsUnsavedChoice({ hasUnsavedProgress: true }), true);
  assert.equal(demo1NeedsUnsavedChoice({ hasUnsavedProgress: false }), false);
  assert.equal(demo1NeedsUnsavedChoice(null), false);
  assert.deepEqual(DEMO1_UNSAVED_CHOICES.map((c) => c.label), ['Save, Then Create', 'Replace Without Saving', 'Keep Working']);
  const html = srcOf('multi.html');
  for (const [id, label] of [['demo1-save-then-create', 'Save, Then Create'], ['demo1-replace', 'Replace Without Saving'], ['demo1-keep', 'Keep Working']]) {
    assert.ok(html.includes('id="' + id + '"') && html.includes('>' + label + '</button>'), label);
  }
  const js = srcOf('dialogs/woodland.js');
  assert.match(js, /function showDemo1Unsaved\(\) \{\n  byId\('demo1-unsaved'\)\.hidden = false;\n[^\n]*\n  byId\('demo1-keep'\)\.focus\(\);/);
  assert.match(js, /if \(demo1NeedsUnsavedChoice\(\{ hasUnsavedProgress: state\.hasUnsavedProgress \}\)\) \{ showDemo1Unsaved\(\); return; \}/);
  assert.match(js, /jsonCall\('api\/multi\/save', 'POST', \{ fence: currentFence\(\), slot, replaceExisting: false \}\)/, 'Save, Then Create saves first');
  assert.match(js, /notice\.code === 'WoodlandUnsavedProgress'\) \{\n    showDemo1Unsaved\(\);/, 'the server guard also lands on the choice');
});

await check('B06 builder layout: no-scroll fixed card at 1280 x 720 and 1920 x 1080, live theme tokens and the bundled fonts only', () => {
  const css = srcOf('multi.css');
  const block = css.slice(css.indexOf('/* ---- Demo 1 Woodland Builder'));
  assert.match(block, /dialog\.demo1-builder \{[^}]*height: min\(820px, calc\(100vh - 32px\)\);[^}]*overflow: hidden;/);
  assert.match(block, /width: min\(1240px, calc\(100vw - 32px\)\)/);
  assert.match(block, /@media \(max-width: 1599px\), \(max-height: 900px\)/, 'a compact tier for 1280 x 720');
  assert.ok(/var\(--font-display\)/.test(block) && /var\(--font-body\)/.test(block) && /var\(--s2-butter\)/.test(block), 'theme tokens');
  assert.ok(!/https?:|@import|fonts\.googleapis|@font-face/.test(block), 'no external font or CDN');
  const html = srcOf('multi.html');
  assert.ok(!/fonts\.googleapis|cdn\.|<link[^>]+https?:/.test(html), 'the page loads nothing external');
});

// ---- Unlock flag: both values ---------------------------------------------------------------------------------------------
// Stage 4 (open playtest access): DEMO1_BUILDER_TESTING_UNLOCK is true so a fresh profile opens straight into the Woodland
// Builder without completing Scenario 1 or passing a URL parameter. U03 still proves the earned-only gate when flag is false.
await check('U01 DEMO1_BUILDER_TESTING_UNLOCK is one clearly named top-level flag, now true (open playtest access)', () => {
  assert.equal(DEMO1_BUILDER_TESTING_UNLOCK, true);
  const src = srcOf('store.js');
  assert.equal((src.match(/export const DEMO1_BUILDER_TESTING_UNLOCK = (true|false);/g) || []).length, 1, 'declared exactly once');
  assert.ok(src.indexOf('DEMO1_BUILDER_TESTING_UNLOCK = ') < src.indexOf('export const SVG_NS'), 'at the top of store.js');
  assert.match(src, /export function builderUnlockState\(storage, testingUnlock = DEMO1_BUILDER_TESTING_UNLOCK\)/, 'the default reads the flag');
});

await check('U02 flag true: unlocked immediately (fresh browser, blocked storage, nothing earned)', () => {
  for (const storage of [memoryStorage(), blockedStorage, null]) {
    const u = builderUnlockState(storage, true);
    assert.deepEqual({ ...u }, { unlocked: true, earned: false, testing: true });
  }
  assert.equal(builderUnlockState(memoryStorage()).unlocked, true, 'the shipped default (flag true) is unlocked in a fresh browser');
});

await check('U03 flag false: locked until Scenario 1 is finished, then unlocked for good (persisted in browser storage)', () => {
  const storage = memoryStorage();
  assert.deepEqual({ ...builderUnlockState(storage, false) }, { unlocked: false, earned: false, testing: false }, 'locked at first');
  // Scenario 1 not finished: the runner records nothing.
  const progress = { schemaVersion: 1, lessons: {} };
  const ids = curriculum.scenarioOneLessonIds();
  assert.deepEqual(ids, ['01-reading-releasing', 's1-02-second-thinning', '02-bringing-on-next-generation', 's1-04-expanding-light']);
  for (const id of ids.slice(0, 4)) progress.lessons[id] = { completed: true, completedStepIds: ['x'] };
  assert.equal(curriculum.scenarioOneComplete(progress), false, 'old Stage 4 without a closing visit has not earned completion');
  progress.lessons[ids[3]].completedStepIds.push('finish');
  assert.equal(curriculum.scenarioOneComplete(progress), true);
  assert.equal(recordBuilderUnlock(storage), true, 'stored');
  assert.equal(storage.map.get(DEMO1_UNLOCK_STORAGE_KEY), 'scenario-1-complete');
  // A later visit (fresh state object, same browser storage): still unlocked with the flag false.
  assert.deepEqual({ ...builderUnlockState(storage, false) }, { unlocked: true, earned: true, testing: false });
  assert.equal(readBuilderUnlocked(storage), true);
  // Replaying Scenario 1 clears only the five stage records; the unlock key is separate and stays.
  const runner = srcOf('tutorial/runner.js');
  assert.match(runner, /function applyScenarioOnePlan\(plan\) \{\n  for \(const id of plan\.clearLessonIds\) delete progress\.lessons\[id\];/);
  assert.ok(!/removeItem\(DEMO1_UNLOCK_STORAGE_KEY/.test(runner + srcOf('tutorial/persistence.js')), 'nothing ever removes the unlock');
  // Blocked storage with the flag false: stays locked, never throws.
  assert.equal(builderUnlockState(blockedStorage, false).unlocked, false);
  assert.equal(recordBuilderUnlock(blockedStorage), false);
  // The runner records the unlock after every tutorial render once the last stage is complete.
  assert.match(runner, /if \(dirty\) persist\(\);\n  recordScenarioOneUnlock\(\);/);
  assert.match(runner, /if \(ui\.builderUnlockStored \|\| !scenarioOneComplete\(progress\)\) return;\n  ui\.builderUnlockStored = recordBuilderUnlock\(browserStorage\(\)\);/);
});

await check('U04 Starting Menu: unlocked Woodland Builder card, adaptive Start / Continue / Replay on Scenario 1', () => {
  const html = srcOf('multi.html');
  assert.match(html, /id="woodland-open" class="start-tile woodland-open builder-tile"[^>]*data-locked="false"/);
  assert.match(html, /<span id="woodland-open-lock" class="builder-lock" hidden>/);
  assert.ok(!/Locked until Scenario 1 is complete/.test(html), 'untrue lock copy removed');
  assert.match(html, /<section id="demo1-locked" class="d1-locked" hidden>/);
  const main = srcOf('main.js');
  assert.match(main, /tile\.setAttribute\('data-locked', String\(!unlock\.unlocked\)\);\n    byId\('woodland-open-lock'\)\.hidden = unlock\.unlocked;/);
  assert.match(main, /if \(isDemo1Scope\(\)\) openDemo1Builder\(currentBuilderUnlock\(\)\);/);
  const start = curriculum.scenarioOneButton({ lessons: {} });
  assert.deepEqual([start.mode, start.title], ['start', 'Start Scenario 1 (Guided Tutorial)']); // renamed in 4b2fdf2f2
  const cont = curriculum.scenarioOneButton({ activeLessonId: 's1-02-second-thinning', lessons: { '01-reading-releasing': { completed: true, completedStepIds: ['a'] }, 's1-02-second-thinning': { completed: false, completedStepIds: ['b'] } } });
  assert.deepEqual([cont.mode, cont.title, cont.sub], ['continue', 'Continue Scenario 1', 'Stage 2 of 4 · Transforming a Sitka Plantation']);
  const all = Object.fromEntries(curriculum.scenarioOneLessonIds().map((id) => [id, { completed: true, completedStepIds: ['finish'] }]));
  const replay = curriculum.scenarioOneButton({ lessons: all });
  assert.deepEqual([replay.mode, replay.title], ['replay', 'Replay Scenario 1']);
  assert.equal(curriculum.scenarioOneTarget({ lessons: all }), '01-reading-releasing', 'Replay starts Stage 1');
  assert.match(main, /const lessonId = key === 'guided' \? chooseScenarioOne\(\) : chooseOpening\(key\);/);
});

// =========================================================================================================================
// B. Multi-size rectangular hedgerow / gateway / access path alignment
// =========================================================================================================================
await check('S01 builder plan follows Core\'s anchors for 40x40/2, 60x80/3, 80x80/5 and 100x120/8 (numbered racks, gateway gap, aligned path)', () => {
  for (const [W, L, n] of SIZES) {
    const a = anchorsFor(W, L, n);
    const model = demo1PlanModel({ widthM: W, lengthM: L, rackCount: n, areaHa: (W * L) / 1e4, livingTrees: 1, startAgeYears: 25, racks: racksFor(W, L, n), surroundAnchors: a });
    assert.ok(model.anchored, W + 'x' + L);
    assert.deepEqual(model.racks.map((r) => r.number), Array.from({ length: n }, (_, i) => i + 1), 'numbered racks');
    const g = a.gateway, half = g.widthM / 2;
    // Hedge polyline runs right round the setback outline and stops at the two gateway edges (svg y = L - Y; south = L + s).
    const pts = model.hedge.split(' ').map((p) => p.split(',').map(Number));
    assert.deepEqual(pts[0], [g.centre.x + half, L + a.setbackM], 'starts at the east gateway edge');
    assert.deepEqual(pts[pts.length - 1], [g.centre.x - half, L + a.setbackM], 'ends at the west gateway edge');
    assert.equal(pts.length, 6, 'four setback corners between the two gateway edges');
    // Entrance path: exactly the gateway width, centred on the gateway rack's line, leaving the south boundary.
    assert.deepEqual([model.path.x, model.path.width, model.path.y], [g.centre.x - half, g.widthM, L]);
    const entranceRack = model.racks.find((r) => r.entrance);
    assert.equal(entranceRack.index, g.rackIndex);
    assert.equal(entranceRack.centreLine.x1, Math.round(g.centre.x * 100) / 100, 'the path continues the gateway rack line');
    assert.match(demo1Summary({ widthM: W, lengthM: L, areaHa: (W * L) / 1e4, rackCount: n, livingTrees: 1234, startAgeYears: 25 }), new RegExp('^' + W + ' × ' + L + ' m · [0-9.]+ ha · ' + n + ' racks · 1,234 trees · Age 25$'));
  }
});

await check('S02 2.5D surround consumes the anchors for every size: hedge, hedgerow trees, gateway and access path, with zero tree / gateway overlap', () => {
  const D = surround.SURROUND_DIMENSIONS;
  for (const [W, L, n] of SIZES) {
    const a = anchorsFor(W, L, n);
    const areas = racksFor(W, L, n).map((r) => ({ areaId: r.areaId, polygon: r.polygon }));
    const layout = surround.deriveSurroundLayout(areas, undefined, { anchors: a });
    const tag = W + 'x' + L + '/' + n;
    assert.ok(layout.available && layout.anchors, tag + ' layout uses the anchors');
    assert.equal(layout.anchors.footprint, 'engine outer boundary', tag);
    assert.equal(layout.perimeter.offsetM, a.setbackM + surround.SURROUND_ANCHOR_HEDGE_MARGIN_M, tag + ' hedge line = setback + margin');
    assert.deepEqual([layout.footprint.minXM, layout.footprint.maxXM, layout.footprint.minZM, layout.footprint.maxZM], [0, W, 0, L], tag + ' footprint = Core outer boundary');
    const e = layout.perimeter.entrance;
    assert.ok(e && e.available, tag + ' entrance placed: ' + JSON.stringify(e));
    assert.ok(Math.abs(e.centre.xM - a.gateway.centre.x) < 1e-3, tag + ' gateway gap centred on Core gateway x');
    assert.deepEqual([e.rackEnd.xM, e.rackEnd.zM], [a.gateway.centre.x, 0], tag + ' rack end = Core gateway centre');
    assert.equal(e.widthM, a.gateway.widthM + surround.SURROUND_ANCHOR_GATEWAY_EASE_M);
    assert.equal(layout.accessRoad.widthM, a.gateway.widthM, tag + ' path is the gateway width');
    assert.equal(e.stemsInside, 0, tag + ' no hedge plant inside the gateway opening');
    const road = layout.accessRoad.line;
    assert.deepEqual(road[road.length - 1], [a.gateway.centre.x, 0], tag + ' path ends at the gateway');
    // Zero overlap: no hedge plant (any group) reaches into the gateway opening band, no tree stands in the opening or on the
    // path, and nothing crosses into the stand's clearance band.
    const half = e.clearWidthM / 2;
    const gx = a.gateway.centre.x;
    for (const p of layout.hedges.filter((h) => h.group === 'perimeter')) {
      const outline = surround.surroundPlanOutline(p, 1, 32);
      const inOpening = outline.some(([x, z]) => Math.abs(x - gx) < half - 0.05 && z < 0 && z > -layout.perimeter.offsetM - 3.5);
      assert.ok(!inOpening, tag + ' perimeter plant in the gateway at ' + p.xM.toFixed(2) + ',' + p.zM.toFixed(2));
    }
    for (const t of layout.trees) {
      assert.ok(!(Math.abs(t.xM - gx) < half + 0.5 && t.zM < 0 && t.zM > -(layout.perimeter.offsetM + 4)), tag + ' tree in the gateway opening');
      assert.ok(surround.distanceOutsideFootprint(layout.footprint, t.xM, t.zM) >= D.innerClearanceM, tag + ' tree clear of the stand');
      for (let i = 0; i < road.length - 1; i++) {
        const [ax, az] = road[i], [bx, bz] = road[i + 1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const k = l2 > 0 ? Math.max(0, Math.min(1, ((t.xM - ax) * dx + (t.zM - az) * dz) / l2)) : 0;
        assert.ok(Math.hypot(t.xM - (ax + dx * k), t.zM - (az + dz * k)) >= layout.accessRoad.widthM / 2, tag + ' tree trunk on the access path');
      }
    }
    // Hedgerow standards (hawthorn / oak / beech) follow the whole rectangle: some stand beyond every side but the south.
    const standards = layout.trees.filter((t) => t.kind === 'standard');
    assert.ok(standards.some((t) => t.xM < 0) && standards.some((t) => t.xM > W) && standards.some((t) => t.zM > L), tag + ' boundary trees round the plot');
    assert.ok(new Set(standards.map((t) => t.model.replace(/-\d+$/, ''))).size >= 2, tag + ' mixed hawthorn / oak / beech boundary trees');
  }
});

await check('S03 without anchors (Scenario 1 starter, MA-1, any other woodland) the surround is unchanged; partial display keeps the displayed racks', () => {
  const areas = racksFor(40, 40, 2).map((r) => ({ areaId: r.areaId, polygon: r.polygon }));
  const legacy = surround.deriveSurroundLayout(areas, undefined, { entrance: { rackStart: { xM: 20, zM: 40 }, rackEnd: { xM: 20, zM: 0 } } });
  assert.equal(legacy.anchors, null);
  assert.equal(legacy.perimeter.offsetM, 2.8);
  assert.equal(legacy.perimeter.entrance.centre.xM, 20, 'the derived central rack line, as before');
  assert.equal(legacy.accessRoad.widthM, surround.SURROUND_ENTRANCE.roadWidthM);
  assert.equal(surround.normaliseSurroundAnchors({ widthM: 40 }), null, 'incomplete anchors are ignored');
  // 8 racks with only racks 3-5 displayed: footprint stays the displayed racks (no phantom stand); Core's gateway still decides
  // the entrance when its rack is displayed.
  const a = anchorsFor(100, 120, 8);
  const shown = racksFor(100, 120, 8).slice(2, 5).map((r) => ({ areaId: r.areaId, polygon: r.polygon }));
  const partial = surround.deriveSurroundLayout(shown, undefined, { anchors: a });
  assert.match(partial.anchors.footprint, /displayed racks/);
  assert.equal(partial.footprint.minXM, 25);
  assert.ok(partial.perimeter.entrance.available && Math.abs(partial.perimeter.entrance.centre.xM - a.gateway.centre.x) < 1e-3);
  const adapter = srcOf('map/view25d/adapter.js');
  assert.match(adapter, /const anchors = normaliseSurroundAnchors\(frame\.surroundAnchors\);/);
  assert.match(adapter, /deriveSurroundLayout\(areas, undefined, anchors \? \{ anchors \} : \{ entrance \}\)/);
  assert.match(srcOf('map/contract.js'), /surroundAnchors: f\.surroundAnchors && typeof f\.surroundAnchors === 'object' \? f\.surroundAnchors : null,/);
});

await check('S04 the API passes Core\'s RectangularSurroundAnchors through read-only (no Core edits, no geometry maths in the UI layer)', () => {
  // Entrance gate / visible racks packet: CreateForRecipe aligns the gateway with Core's chosen extraction corridor.
  assert.match(csharp, /anchors = RectangularSurroundAnchors\.CreateForRecipe\(recipe,\s*\n\s*RectangularSurroundAnchors\.DefaultSetbackMetres, gatewayWidth\);/);
  assert.ok(!/RectangularSurroundAnchors\.Create\(/.test(csharp), 'the rack-centre overload is no longer used');
  assert.match(csharp, /if \(!recipe\.RectangularBoundaryCellOwnership && !recipe\.ClearExtractionRackCorridors\) return null;/);
  assert.match(uiSrc('MultiApi.Woodland.cs'), /SurroundAnchorsFor\(r\), r\.StartingStandVersion, r\.Terrain\?\.Wire\);/,
    'eligible rectangles carry the anchors (then the stand version, a401c57be, and the terrain block, 0baabb702)');
  assert.match(uiSrc('MultiApi.Woodland.cs'), /"demo1" => MultiSessionHost\.BuildForestMaker\(\s*\n\s*BuildDemo1Recipe\(/);
  // geometry.js packed asset blocks are untouched by this packet (their bytes are pinned by pack-trees.py --check).
  assert.ok(!srcOf('map/view25d/geometry.js').includes('surroundAnchors'));
});

// =========================================================================================================================
// C. Demo 1 scope and the Unified Woodland View
// =========================================================================================================================
await check('D01 Demo 1 scope: lens bar Woodland + Regeneration; three species; no extension readings; Scenario 2+ expands by config', () => {
  assert.equal(isDemo1Scope(), true);
  assert.deepEqual(visibleLensIds(null), ['woodland', 'regeneration']);
  assert.deepEqual(visibleLensIds(null, 'scenario-2'), ['woodland', 'regeneration', 'harvesting', 'habitat']);
  for (const id of ['scots-pine', 'downy-birch', 'common-alder']) assert.equal(scopeAllowsSpecies(id), false, id + ' hidden in Demo 1');
  for (const id of DEMO1_SPECIES_IDS) assert.equal(scopeAllowsSpecies(id), true);
  for (const id of LENS_IDS) assert.deepEqual(scopedExtensionSlots(LENSES[id]), [], id + ' shows no later-scenario readings in Demo 1');
  assert.ok(scopedExtensionSlots(LENSES.regeneration, 'scenario-2').length > 0, 'they return with Scenario 2');
  assert.deepEqual([...SCENARIO_SCOPES.demo1.hidden].sort(), ['budget', 'common-alder', 'deer-browsing-presets', 'downy-birch', 'felling-destinations',
    'habitat-lens', 'harvesting-lens', 'irregular-field-shapes', 'jay-acorn-dispersal', 'money', 'quotes', 'real-world-survey-plots', 'scots-pine',
    'soil-moisture-painting', 'standing-deadwood', 'windstorms']);
});

await check('D02 Demo 1 exclusion: every later-scenario control on screen is tagged and hidden; zero excluded species or systems visible', () => {
  const html = srcOf('multi.html');
  const tagged = (id) => new RegExp('id="' + id + '"[^>]*data-scope-hide="demo1"|data-scope-hide="demo1"[^>]*id="' + id + '"').test(html);
  for (const id of ['start-money', 'start-inspect', 'economy-toggle', 'inspect-open', 'economy-strip', 'woodland-custom-fields', 'woodland-site',
    'woodland-natural', 'plant-species-pine', 'plant-species-birch', 'plant-species-alder', 'woodland-choices', 'woodland-intro']) assert.ok(tagged(id), id + ' is hidden in Demo 1');
  assert.match(html, /<label class="check-row woodland-econ-row" data-scope-hide="demo1">/, 'Money opt-in hidden');
  for (const lens of ['harvesting', 'habitat']) assert.match(html, new RegExp('data-lens-btn="' + lens + '" aria-pressed="false" data-scope-hide="demo1"'));
  assert.match(srcOf('multi.css'), /body\[data-scope="demo1"\] \[data-scope-hide~="demo1"\] \{ display: none !important; \}/);
  assert.match(srcOf('main.js'), /document\.body\.setAttribute\('data-scope', isDemo1Scope\(\) \? 'demo1' : 'scenario-2'\);/);
  // The builder itself offers nothing outside pure three-species forestry.
  const dialog = html.slice(html.indexOf('<dialog id="demo1-builder"'), html.indexOf('</dialog>', html.indexOf('<dialog id="demo1-builder"')));
  assert.ok(!/Scots pine|birch|alder|deer|moisture|storm|wind|jay|deadwood|Money|€|quote|survey|L-shape|wedge|stream/i.test(dialog), 'builder copy is pure forestry');
  // Planting offers only Sitka / oak / beech in Demo 1, and the server refuses Money / moisture / natural options for demo1.
  assert.match(srcOf('modes/interactive.js'), /const pine = scenarioOne \|\| !scopeAllowsSpecies\('scots-pine'\) \? null : scotsPineEcology\(\);/);
  assert.match(srcOf('modes/interactive.js'), /const native = scenarioOne \|\| !scopeAllowsSpecies\('downy-birch'\) \? null : birchAlderEcology\(\);/);
  assert.match(uiSrc('MultiApi.Woodland.cs'), /throw new P1Refusal\("Demo1BuilderScope",/);
  assert.match(srcOf('dialogs/woodland.js'), /choice: 'demo1', demo1: previewed, economyEnabled: false,/);
});

await check('W01 Unified Woodland View: one Woodland lens; no Trees lens anywhere on the lens bar, key map or ? card', () => {
  assert.deepEqual(LENS_IDS, ['woodland', 'regeneration', 'harvesting', 'habitat']);
  assert.ok(!('trees' in LENSES));
  const html = srcOf('multi.html');
  assert.ok(!html.includes('data-lens-btn="trees"'), 'no Trees lens button');
  assert.match(html, /data-lens-btn="woodland" aria-pressed="true"><span class="lens-key" aria-hidden="true">1<\/span>/);
  assert.match(html, /data-lens-btn="regeneration" aria-pressed="false"><span class="lens-key" aria-hidden="true">2<\/span>/);
  assert.deepEqual(LENSES.woodland.tools, ['tree', 'cell'], 'Select Tree in Woodland: click any tree, mark, tick rivals');
  assert.deepEqual({ ...shortcutAction({ key: '!', code: 'Digit1', shiftKey: true }) }, { action: 'lens', lensId: 'woodland' });
  assert.deepEqual({ ...shortcutAction({ key: '@', code: 'Digit2', shiftKey: true }) }, { action: 'lens', lensId: 'regeneration' });
  assert.equal(shortcutAction({ key: 'g' }).action, 'rings', 'G cycles the candidate rings in the Woodland lens');
  assert.equal(shortcutAction({ key: '3', code: 'Digit3' }).action, 'tick', 'rival 3 ticks');
  const all = SHORTCUTS.map(([k, t]) => k + ' ' + t).join('\n');
  assert.ok(!/Trees lens|Woodland, Trees/.test(all), 'the ? card has no Trees lens');
  assert.match(all, /Shift \+ 1 – 2 Switch lens by its place in the lens bar: Shift \+ 1 Woodland, Shift \+ 2 Regeneration/);
});

await check('W02 Map Key: Habitat Tree double green ring and H always shown; stem-detail chips join while on the map; header "Symbols on the map now"', () => {
  assert.ok(LENSES.woodland.legendKeys.includes('habitat-tree'));
  const key = srcOf('map/map-key.js');
  // S1 reshuffle (2026-12-25): a designated Habitat Tree is two rings and an H, a candidate one dashed ring, in the live stand palette.
  const entry = key.slice(key.indexOf("{ key: 'habitat-tree'"), key.indexOf("{ key: 'crop-candidate'"));
  assert.equal(entry.match(/class: 'legend-habitat-ring'/g)?.length, 2, 'two rings');
  assert.match(entry, /class: 'legend-habitat-letter'[^\n]*'H'\)/);
  assert.match(srcOf('multi.css'), /\.legend-habitat-ring \{ fill: none; stroke: #5fe08a; \}/);
  assert.match(srcOf('multi.css'), /\.legend-candidate-ring\.is-habitat \{ stroke: #6fbf73; stroke-dasharray: [^;]+; \}/);
  assert.match(key, /'Symbols on the map now · ' \+ spec\.lensLabel/);
  const main = srcOf('main.js');
  for (const k of ['selected', 'reference', 'prune', 'crop-candidate', 'habitat-candidate']) assert.ok(main.includes("contextual.push('" + k + "')"), k);
});

await check('W03 a ground overlay the player switched on stays on across lens switches (real setLens, stubbed boundaries)', async () => {
  const elements = new Map();
  const fakeEl = () => ({ open: false, hidden: false, focus() {}, setAttribute() {}, getAttribute() { return null; } });
  globalThis.document = { getElementById: (id) => { if (!elements.has(id)) elements.set(id, fakeEl()); return elements.get(id); }, querySelector: () => null, querySelectorAll: () => [] };
  const interactiveUrl = new URL('modes/interactive.js', multiUrl).href;
  const stub = (names) => 'data:text/javascript,' + encodeURIComponent(names.map((n) => 'export const ' + n + ' = () => {};').join('\n'));
  const apiNames = ['announce', 'applyPayload', 'call', 'clearAlert', 'currentFence', 'refreshMultiStandFrame', 'rereadButton', 'showAlert',
    'showBudgetExceeded', 'showGuardRefusal', 'showLockAlert', 'showRefusal'];
  registerHooks({ resolve(specifier, context, nextResolve) {
    if (context.parentURL === interactiveUrl && specifier === '../api.js') return { url: stub(apiNames), shortCircuit: true };
    if (context.parentURL === interactiveUrl && specifier === '../panels/work-plan.js') return { url: stub(['showPane']), shortCircuit: true };
    return nextResolve(specifier, context);
  } });
  const { setLens } = await import(interactiveUrl);
  store.hooks.renderAll = () => {};
  store.state.lens = 'woodland';
  store.state.overlay = 'off';
  setLens('regeneration', false);
  assert.equal(store.state.overlay, 'off', 'Light Guide stays off until chosen');
  store.state.overlay = 'undergrowth'; // the player picks Undergrowth
  setLens('woodland', false);
  assert.equal(store.state.overlay, 'undergrowth', 'kept when returning to Woodland');
  setLens('regeneration', false);
  assert.equal(store.state.overlay, 'undergrowth', 'kept again, not reset to Light Guide');
  store.state.overlay = 'off';
  setLens('woodland', false);
  assert.equal(store.state.overlay, 'off', 'Woodland default is no overlay');
  assert.equal(store.state.mapMode, 'tree', 'still returns to safe Select Tree');
});

await check('W04 Scenario 1, "Just show me the controls" and the encyclopedia: zero stale Trees-lens prompts', () => {
  const lessons = curriculum.LESSONS.flatMap((l) => [l.title, l.intro, ...(l.steps || []).flatMap((s) => [s.prompt, s.note, s.how, s.why, s.spotlight, s.showMe && s.showMe.lens])]).filter(Boolean).join('\n');
  assert.ok(!/Trees lens|Choose Trees|lens:trees|switch briefly to the Trees|Woodland and Trees/.test(lessons), 'no Trees lens prompt in any lesson');
  assert.ok(!curriculum.LESSONS.some((l) => Array.isArray(l.lenses) && l.lenses.includes('trees')), 'no lesson lens limit names trees');
  const stage1 = curriculum.LESSONS.find((l) => l.lessonId === '01-reading-releasing');
  // e1c8f8ccd: the separate "trees" step is gone; the first Crop Tree step reads the tree in the Tree tab instead.
  assert.equal(stage1.steps.find((s) => s.id === 'trees'), undefined);
  const inspect = stage1.steps.find((s) => s.id === 'crop');
  assert.match(inspect.how, /Select R1-99 and press C/);
  assert.equal(stage1.steps[0].overhead.how, 'These two racks are your stand. Start in Rack 1. Overhead (O) shows where crowns meet. Click a tree to see its details in the Tree panel.');
  assert.deepEqual([...stage1.lenses], ['woodland']);
  const controls = curriculum.LESSONS.find((l) => l.lessonId === 'controls');
  assert.match(controls.steps.find((s) => s.id === 'lenses-tools').how, /Shift \+ 1 Woodland, Shift \+ 2 Regeneration/);
  const topics = srcOf('encyclopedia/topics.js');
  assert.ok(!/title: 'Trees Lens'|Key 2 switches|Trees lens is/.test(topics), 'encyclopedia folded Trees into Woodland');
  assert.match(srcOf('main.js'), /trees: \(\) => action\(document\.querySelector\('\[data-pane-button="tree"\]'\)\),/, 'Stage 1 next-action cue points at the Tree tab');
  assert.match(srcOf('multi.html'), /data-pane-button="trees" aria-controls="pane-trees" aria-pressed="false">Tree list<\/button>/, 'More → Tree list (no naming clash)');
});

// =========================================================================================================================
// D. Owner colour rule: theme tokens and bundled fonts only (no new palette, no literal colour in new CSS / SVG / markup)
// =========================================================================================================================
const LITERAL_COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\bhwb\(|\blab\(|\blch\(|\boklch\(/;
// Bound the Demo 1 CSS slice to the Demo 1 Builder section (before the Wave 1 Map Key ring colours and later Wave 2–4 CSS).
const css = srcOf('multi.css');
const demo1Start = css.indexOf('/* ---- Demo 1 scope (packet multi-2d-demo1-builder-unified-woodland-v1)');
const demo1End = css.indexOf('/* Map Key (Unified Woodland View):', demo1Start);
const newCss = css.slice(demo1Start, demo1End);
const htmlSrc = srcOf('multi.html');
const builderHtml = htmlSrc.slice(htmlSrc.indexOf('<dialog id="demo1-builder"'), htmlSrc.indexOf('</dialog>', htmlSrc.indexOf('<dialog id="demo1-builder"')) + 9);
const tileHtml = (htmlSrc.match(/<button type="button" id="woodland-open"[\s\S]*?<\/button>/) || [''])[0];
const builderJs = srcOf('dialogs/woodland.js').slice(srcOf('dialogs/woodland.js').indexOf('// ---- Demo 1 Woodland Builder'));
const mapKeyNew = (srcOf('map/map-key.js').match(/\{ key: 'habitat-tree'[\s\S]*?\{ key: 'habitat-candidate'[^\n]*\n[^\n]*\n[^\n]*\n/) || [''])[0];

await check('C01 no literal colour (hex / rgb / hsl) in the new CSS, builder markup, Woodland Builder card, plan code or new Map Key entries', () => {
  assert.ok(newCss.length > 2000 && builderHtml.length > 2000 && tileHtml.length > 200 && builderJs.length > 2000 && mapKeyNew.length > 200, 'scanned sources found');
  const css = newCss.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [name, text] of [['new CSS', css], ['builder markup', builderHtml], ['builder card', tileHtml], ['builder JS', builderJs], ['Map Key entries', mapKeyNew]]) {
    const hit = text.match(LITERAL_COLOUR);
    assert.ok(!hit, name + ' has a literal colour: ' + (hit && text.slice(Math.max(0, hit.index - 40), hit.index + 20)));
  }
  // Every colour value in the new CSS is a var(--token), color-mix() of tokens, currentColor, none or transparent.
  for (const m of css.matchAll(/(?:^|[;{\s])(color|background|background-color|border(?:-left|-color)?|fill|stroke|accent-color|box-shadow)\s*:\s*([^;}]+)/g)) {
    const value = m[2].trim();
    const words = value.replace(/var\(--[\w-]+(?:,\s*var\(--[\w-]+\))?\)/g, '').replace(/color-mix\(in srgb,[^)]*\)/g, '').replace(/\d+(\.\d+)?(px|%|rem|em)?/g, '')
      .split(/[\s,()]+/).filter(Boolean).filter((w) => !['none', 'transparent', 'currentColor', 'solid', 'dashed', 'inset', 'in', 'srgb', '!important'].includes(w));
    assert.deepEqual(words, [], m[1] + ': ' + value + ' uses only tokens');
  }
  assert.ok(!/\sstyle="/.test(builderHtml + tileHtml), 'no style attributes (the page policy refuses them)');
  assert.ok(!/\b(fill|stroke|stop-color):\s*'/.test(builderJs) && !/'(fill|stroke)'/.test(builderJs), 'the plan sets no fill / stroke attribute: CSS classes only');
  assert.ok(!/(fill|stroke): '/.test(mapKeyNew), 'Map Key entries colour through classes');
});

await check('C02 every token the new CSS reads is defined by the live theme (so it resolves under mist-ink, ink, spruce-forest and charcoal)', () => {
  const themes = [...htmlSrc.matchAll(/<option value="([\w-]+)">/g)].map((m) => m[1]).filter((v) => ['mist-ink', 'ink', 'dark-graphite', 'spruce-forest'].includes(v));
  assert.deepEqual(themes, ['mist-ink', 'ink', 'dark-graphite', 'spruce-forest'], 'the four colour schemes');
  assert.match(htmlSrc, /<html[^>]*data-theme="mist-ink"/, 'mist-ink is the shipped default');
  // Only tokens DEFINED AT THE TOP OF multi.css (the :root baseline the four themes override) may be read: no allowlist, no
  // new colour variable, and no runtime bridge that injects colours (Repair 1, finding 4).
  const rootDefs = new Set([...css.matchAll(/:root\s*\{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/(--[\w-]+)\s*:/g)].map((d) => d[1])));
  const used = new Set([...newCss.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));
  for (const token of used) assert.ok(rootDefs.has(token), token + ' is an existing theme token defined in multi.css :root');
  assert.ok(!/var\(--(?:stand|surround)-/.test(newCss), 'no bridge variable is read');
  const allJs = ['main.js', 'store.js', 'dialogs/woodland.js', 'map/map-key.js', 'map/view25d/adapter.js'].map(srcOf).join('\n');
  assert.ok(!/style\.setProperty\(\s*['"]--/.test(allJs) && !/STAND_PALETTE_TOKENS|applyStandPaletteTokens/.test(allJs), 'no CSSOM colour bridge');
  // Status accents keep one meaning: notice tokens + gold for the 2,500-3,000 note, alert tokens for the disabled state.
  assert.match(newCss, /\.d1-note\[data-tone="near"\] \{[^}]*var\(--notice-line\)[^}]*var\(--gold\)[^}]*var\(--notice-bg\)[^}]*var\(--notice-text\)/);
  assert.match(newCss, /\.d1-note\[data-tone="over"\][^{]*\{[^}]*var\(--alert-line\)[^}]*var\(--danger-edge\)[^}]*var\(--alert-bg\)/);
  // Fonts: Newsreader / Figtree tokens only (registered from bundled bytes by intro/intro.js).
  assert.ok(/var\(--font-display\)/.test(newCss) && /var\(--font-body\)/.test(newCss) && !/font-family:\s*["A-Z]/.test(newCss.replace(/\/\*[\s\S]*?\*\//g, '')));
  // Token definitions at the top of multi.css are untouched by this packet (status accents never redefined per theme).
  assert.match(css, /--gold: #d9b866; --gold-edge: #f1d58e; --gold-text: #1c1708;/);
});

// =========================================================================================================================
// E. Repair 1 (independent review NEEDS CHANGES on 3317682f)
// =========================================================================================================================
await check('R1 Replay resolves to Stage 1 with a fresh starter, never the still-active final stage', () => {
  const ids = curriculum.scenarioOneLessonIds();
  const done = () => ({ activeLessonId: ids[3], lessons: Object.fromEntries(ids.map((id) => [id, { completed: true, completedStepIds: ['finish'] }])) });
  const plan = curriculum.scenarioOnePlan(done());
  assert.deepEqual([plan.mode, plan.lessonId, plan.freshStarter], ['replay', ids[0], true]);
  assert.deepEqual([...plan.clearLessonIds], [...ids, curriculum.RETIRED_LESSON], 'the live and retired stage records are cleared, after the target is fixed');
  // The old order (clear first, then resolve) would land on the still-active Stage 4: the regression this guards against.
  const old = done();
  for (const id of ids) delete old.lessons[id];
  assert.equal(curriculum.scenarioOneTarget(old), ids[3], 'clearing first really does reopen Stage 4');
  // Continue keeps its stage and does not force a new woodland.
  const cont = curriculum.scenarioOnePlan({ activeLessonId: ids[2], lessons: { [ids[0]]: { completed: true }, [ids[1]]: { completed: true }, [ids[2]]: { completed: false, completedStepIds: ['a'] } } });
  assert.deepEqual([cont.lessonId, cont.freshStarter, cont.clearLessonIds.length], [ids[2], false, 0]);
  const runner = srcOf('tutorial/runner.js');
  assert.match(runner, /const lesson = lessonById\(plan\.lessonId\);/);
  // Playtest repair round 2 (Q4): Replay also passes the player's Begin answer (discardConfirmed) to the quiet create.
  assert.match(runner, /createStarterQuietly\(\{ \.\.\.lesson\.starter, freshReplay: true, discardConfirmed \}\);/);
  assert.match(runner, /if \(!starter\.freshReplay && CHECKS\.woodlandIsStarter\(snapshotOf\(state\), \{ starter \}\)\) return;/, 'Replay skips the same-recipe early return');
  assert.ok(!/freshReplay[^\n]*body|body[^\n]*freshReplay/.test(runner), 'the flag is never posted');
  // Playtest fixes 2026-12-17: Restart Scenario 1 asks its own question first (discardConfirmed); every other start keeps the guard.
  assert.match(runner, /if \(state\.hasUnsavedProgress === true && !starter\.discardConfirmed\) \{\n    await createStarterWoodland\(starter\);/, 'the unsaved-work guard still applies');
});

await check('R2 Demo 1 shows no money: no quote stage, quote heading, contractor cost, rate, income, cash or € with Money off', () => {
  assert.equal(store.scopeShowsMoney(), false);
  assert.equal(store.scopeShowsMoney('scenario-2'), true);
  assert.deepEqual([...store.workPlanCopy().stages], ['Mark', 'Review', 'Approve', 'Execute']);
  assert.equal(store.workPlanCopy().impactHeading, 'Impact on the stand');
  assert.deepEqual([...store.workPlanCopy('scenario-2').stages], ['Mark', 'Quote', 'Approve', 'Execute'], 'Scenario 2+ wording kept by config');
  const wp = srcOf('panels/work-plan.js');
  const metrics = wp.slice(wp.indexOf('export function renderPlanMetrics()'), wp.indexOf('function nonHarvestExecutorRow'));
  const demo1Branch = metrics.slice(metrics.indexOf('if (!scopeShowsMoney()) {') + 'if (!scopeShowsMoney()) {'.length, metrics.indexOf('return;', metrics.indexOf('if (!scopeShowsMoney()) {')));
  const branchCode = demo1Branch.replace(/^\s*\/\/.*$/gm, '');
  assert.ok(branchCode.length > 50 && !/Contractor|income|cash|quote|Money/i.test(branchCode), 'Demo 1 metrics: Fell count and basal area only');
  const batch = wp.slice(wp.indexOf('function renderBatchPrune()'), wp.indexOf('function metric('));
  assert.match(batch, /if \(!money\) metrics\.replaceChildren\(el\('strong', \{ 'data-batch-count'/);
  assert.match(batch, /money \? 'Reading the engine quote…' : 'Reading the eligible trees…'/);
  assert.match(wp, /const copy = workPlanCopy\(\);[\s\S]*?heading\.textContent = copy\.impactHeading;[\s\S]*?name\.textContent = copy\.stages\[index\];/);
  assert.match(srcOf('panels/time-history.js'), /\} else if \(scopeShowsMoney\(\)\) \{\n\s*\/\/ Demo 1/);
  // No player-facing Scenario 1 or controls copy talks about quotes or currency.
  const s1 = curriculum.LESSONS.filter((l) => l.scenarioId === 'scenario-1' || l.lessonId === 'controls')
    .flatMap((l) => [l.title, l.intro, ...(l.steps || []).flatMap((st) => [st.prompt, st.note, st.how, st.why])]).filter(Boolean).join('\n');
  assert.ok(!/€|\bquote/i.test(s1), 'no quote or € in Scenario 1 / controls copy');
});

await check('R3 Create is disabled the moment an input changes; only the latest reply counts; Create posts exactly the previewed values', () => {
  const t = store.demo1PreviewTracker();
  const options = { minSideM: 30, maxSideM: 120, minRackCount: 2, maxRackCount: 8, minSeed: 1, maxSeed: 100000000 };
  const formA = { widthM: 60, lengthM: 80, rackCount: 3, mix: { 'sitka-spruce': 60, 'sessile-oak': 20, beech: 20 }, matureEdge: true, seed: 418203 };
  const s1 = store.demo1MarkChanged(t);
  const reqA = demo1Request(formA);
  assert.equal(store.demo1AcceptPreview(t, s1, reqA, { livingTrees: 1008, livingTreeCap: 3000, nearCap: false, overCap: false }, null), true);
  assert.deepEqual({ ...store.demo1SubmittableRequest(t, formA) }, { ...reqA }, 'enabled for the previewed values');
  // The player types 120 x 120: before any reply arrives, Create is already disabled and the old figures are gone.
  const formB = { ...formA, widthM: 120, lengthM: 120 };
  const s2 = store.demo1MarkChanged(t);
  assert.equal(t.preview, null, 'old preview dropped at change time');
  assert.equal(demo1CreateState(t.preview, { busy: t.pending }).disabled, true, 'Create disabled at once');
  assert.equal(store.demo1SubmittableRequest(t, formB), null);
  assert.equal(store.demo1SubmittableRequest(t, formA), null, 'not even the old values can be submitted');
  // A late reply to the OLD request is ignored and cannot re-enable Create.
  assert.equal(store.demo1AcceptPreview(t, s1, reqA, { livingTrees: 1008, livingTreeCap: 3000, overCap: false }, null), false);
  assert.equal(store.demo1SubmittableRequest(t, formB), null);
  // The matching reply is over the cap: still disabled.
  assert.equal(store.demo1AcceptPreview(t, s2, demo1Request(formB), { livingTrees: 3024, livingTreeCap: 3000, nearCap: true, overCap: true }, null), true);
  assert.equal(store.demo1SubmittableRequest(t, formB), null);
  assert.equal(demo1CreateState(t.preview, {}).disabled, true);
  // A within-cap reply enables Create for exactly those values; a form that drifted without a new preview is refused.
  const formC = { ...formA, widthM: 100, lengthM: 100 };
  const s3 = store.demo1MarkChanged(t);
  store.demo1AcceptPreview(t, s3, demo1Request(formC), { livingTrees: 2100, livingTreeCap: 3000, overCap: false }, null);
  assert.deepEqual({ ...store.demo1SubmittableRequest(t, formC) }, { ...demo1Request(formC) });
  assert.equal(store.demo1SubmittableRequest(t, { ...formC, seed: 7 }), null, 'refused if the form differs from the preview');
  assert.ok(Object.isFrozen(t.previewedRequest), 'the posted request is a frozen copy');
  // Wiring: invalidate + bump the sequence at change time, request with that sequence, submit the previewed request.
  const js = srcOf('dialogs/woodland.js');
  const sched = js.slice(js.indexOf('function scheduleDemo1Preview() {'), js.indexOf('function onDemo1Input('));
  assert.ok(sched.indexOf('demo1MarkChanged(demo1.track)') < sched.lastIndexOf('renderDemo1Preview()') && sched.lastIndexOf('renderDemo1Preview()') < sched.indexOf('window.setTimeout'),
    'mark changed and re-render (Create disabled) before the debounce');
  assert.match(js, /requestDemo1Preview\(seq\); \}, 150\);/);
  assert.ok(!/\+\+demo1\.seq/.test(js), 'the sequence is no longer bumped at request time');
  assert.match(js, /const previewed = demo1SubmittableRequest\(demo1\.track, demo1\.form\);/);
  assert.match(js, /byId\('demo1-create'\)\.disabled = create\.disabled \|\| state\.busy \|\| !demo1SubmittableRequest\(t, demo1\.form\);/);
  void options;
});

await check('R4 colour scan fails if a bridge variable or injected colour reappears (guard self-test)', () => {
  const scan = (cssText) => [...cssText.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]);
  const rootDefs = new Set([...css.matchAll(/:root\s*\{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/(--[\w-]+)\s*:/g)].map((d) => d[1])));
  const bad = '.x { stroke: var(--surround-hedge, var(--panel-3)); }';
  assert.ok(scan(bad).some((t) => !rootDefs.has(t)), 'a bridge variable is caught as undefined');
  assert.ok(LITERAL_COLOUR.test('.x { fill: #357a44; }') && LITERAL_COLOUR.test('rgba(1,2,3,.5)'), 'literal colours are caught');
});

await check('R5 narrow racks: Core is offered narrower gateways; with no anchors the plan still draws the hedge (no gateway)', () => {
  assert.match(csharp, /\{ RectangularSurroundAnchors\.DefaultGatewayWidthMetres, 3\.5, 3\.0, 2\.5, 2\.0 \}/);
  assert.match(csharp, /catch \(P1Refusal refusal\) when \(refusal\.Code == "RectangularSurroundGatewayWidthOutOfRange"\)/);
  const model = demo1PlanModel({ widthM: 30, lengthM: 60, rackCount: 8, areaHa: 0.18, livingTrees: 378, startAgeYears: 25, racks: racksFor(30, 60, 8), surroundAnchors: null });
  assert.ok(model.hedge && model.hedge.split(' ').length === 5, 'closed hedge round the plot');
  assert.equal(model.gateway, null);
  assert.equal(model.path, null);
});

await check('R6 player copy says "racks": out-of-range values are caught before the request; Core refusals never show lane wording', () => {
  const o = { minSideM: 30, maxSideM: 120, minRackCount: 2, maxRackCount: 8, minSeed: 1, maxSeed: 100000000 };
  const base = { widthM: 60, lengthM: 80, rackCount: 3, seed: 5 };
  assert.equal(store.demo1ValidateForm(base, o), null);
  assert.equal(store.demo1ValidateForm({ ...base, rackCount: 9 }, o).message, 'Racks must be between 2 and 8.');
  assert.equal(store.demo1ValidateForm({ ...base, rackCount: 1 }, o).message, 'Racks must be between 2 and 8.');
  assert.match(store.demo1ValidateForm({ ...base, widthM: 20 }, o).message, /^Width must be a whole number of metres between 30 and 120\.$/);
  assert.match(store.demo1ValidateForm({ ...base, lengthM: 2.5 }, o).message, /^Length must/);
  assert.match(store.demo1ValidateForm({ ...base, seed: '' }, o).message, /^The seed must be a whole number from 1 to 100,000,000\.$/);
  assert.equal(store.demo1RefusalText({ code: 'ForestMakerLaneCountOutOfRange', message: 'laneCount 9 is outside [2, 8]' }, o), 'Racks must be between 2 and 8.');
  assert.ok(!/lane/i.test(store.demo1RefusalText({ code: 'Unknown', message: 'laneCount 9 bad; lane MA-A empty; 3 lanes' }, o)), 'generic fallback swaps lane wording for racks');
  const js = srcOf('dialogs/woodland.js');
  assert.match(js, /const invalid = demo1ValidateForm\(demo1\.form, demo1\.options\);/);
  assert.match(js, /refusal = t\.refusal \? \{ message: demo1PlayerRefusalText\(t\.refusal, demo1\.options, demo1\.form\) \} : null;/);
});

// =========================================================================================================================
// F. Repair 2 (independent re-review NEEDS CHANGES on aef4fb8c)
// =========================================================================================================================
// The sweep terms (Repair 2, N1): any of these in Demo 1 player text is a failure.
const MONEY_TERMS = /quote|quoted|€|\bEUR\b|\beuros?\b|\bcosts?\b|\bcash\b|\bmoney\b|\bprices?\b|\bfees?\b|contractor|budget|income|revenue|per hour|\/h\b/i;
const discovery = await import(new URL('encyclopedia/discovery.js', multiUrl).href);
const topicsMod = await import(new URL('encyclopedia/topics.js', multiUrl).href);
const textOf = (value) => JSON.stringify(value);

await check('R7 Demo 1 text sweep: no money, quote or currency wording on the gated surfaces; Scenario 2+ keeps its wording', () => {
  // Work Plan ? explanation follows the scope.
  const gate = store.EXPLANATIONS['work-plan-gate'].body;
  assert.ok(!MONEY_TERMS.test(gate) && /Mark → Review → Approve → Execute → Advance Time/.test(gate), 'Work Plan ? text: ' + gate);
  assert.equal('Every action follows ' + store.workPlanCopy('scenario-2').stages.join(' → ') + ' → Advance Time.',
    'Every action follows Mark → Quote → Approve → Execute → Advance Time.', 'Scenario 2+ keeps the original wording');
  // Encyclopedia: Demo 1 variant has no money / quote / contractor topic text; the unscoped data is unchanged.
  discovery.setTopicScope('demo1');
  try {
    const ids = discovery.allTopicIds();
    assert.ok(!ids.includes('harvesting-lens') && !ids.includes('habitat-lens') && ids.includes('work-plans'), 'Demo 1 topic list');
    for (const id of ids) {
      const t = discovery.topicById(id);
      const hit = textOf([t.title, t.summary, t.keywords, t.levels]).match(MONEY_TERMS);
      assert.ok(!hit, id + ' still says "' + (hit && hit[0]) + '"');
      assert.ok(t.related.every((r) => ids.includes(r)), id + ' links only to visible topics');
    }
    assert.equal(discovery.topicById('work-plans').title, 'Work Plans (Mark → Review → Approve → Execute)');
    assert.equal(discovery.topicById('harvesting-lens'), null);
  } finally {
    discovery.setTopicScope(null);
  }
  assert.equal(discovery.topicById('work-plans').title, 'Work Plans (Mark → Quote → Approve → Execute)', 'Scenario 2+ topic unchanged');
  assert.ok(/€2,500 minimum job fee/.test(textOf(discovery.topicById('work-plans'))) && discovery.allTopicIds().length === 19, 'nothing deleted');
  assert.ok(discovery.allTopicIds().includes('stem-form-icons'), 'the 19th topic is the icon guide (e1c8f8ccd)');
  assert.ok(topicsMod.TOPICS.some((t) => t.id === 'harvesting-lens'), 'Harvesting topic kept for Scenario 2+');
  assert.match(srcOf('encyclopedia/panel.js'), /setTopicScope\(isDemo1Scope\(\) \? 'demo1' : null\);/);
  // Scenario 1, controls and the Scenario 1 curriculum note.
  const s1 = curriculum.LESSONS.filter((l) => l.scenarioId === 'scenario-1' || l.lessonId === 'controls')
    .flatMap((l) => [l.title, l.blurb, l.intro, ...(l.steps || []).flatMap((st) => [st.prompt, st.note, st.how, st.why])]).filter(Boolean).join('\n');
  const lessonHit = s1.match(MONEY_TERMS);
  assert.ok(!lessonHit, 'Scenario 1 / controls copy: "' + (lessonHit && s1.slice(Math.max(0, lessonHit.index - 40), lessonHit.index + 20)) + '"');
  assert.ok(!MONEY_TERMS.test(textOf(curriculum.CHROME.scenarios ? curriculum.CHROME.scenarios['scenario-1'] : '')), 'Scenario 1 menu note');
  // ? shortcuts card: the Money reset clause is Demo-1-hidden markup; the rest of the note is clean.
  const html = srcOf('multi.html');
  const note = (html.match(/Keys work outside text fields[^<]*(?:<span data-scope-hide="demo1">[^<]*<\/span>)?[^<]*/) || [''])[0];
  assert.ok(note.includes('<span data-scope-hide="demo1">, Money reset</span>'), 'Money reset is scoped');
  assert.ok(!MONEY_TERMS.test(note.replace(/<span data-scope-hide="demo1">[^<]*<\/span>/, '')), 'the visible Demo 1 note has no money word');
  // Code paths that Demo 1 reaches with Money off.
  const wp = srcOf('panels/work-plan.js');
  assert.match(wp, /\(scopeShowsMoney\(\) \? ' · quote frozen' : ''\)/, 'approved line: no quote in Demo 1');
  assert.match(wp, /scopeShowsMoney\(\) \? 'Light, seed, regeneration, site and money are unavailable in this woodland\.'\n\s*: 'Light, seed, regeneration and site readings are unavailable in this woodland\.'/);
  const th = srcOf('panels/time-history.js');
  assert.match(th, /\} else if \(scopeShowsMoney\(\)\) \{\n\s*\/\/ Repair 2[^\n]*\n\s*facts\.push\(\['Timber and cash', 'Not recorded \(Money Off\)'\]\);/);
  assert.match(th, /\.filter\(\(item\) => scopeShowsMoney\(\) \|\| item\.fieldKey !== 'FinancialLedger'\)/);
  assert.match(th, /\(scopeShowsMoney\(\) \? t\.deadwoodNote \+ ' ' : ''\) \+ t\.wholeWoodlandNote/);
  for (const [file, src] of [['api.js', srcOf('api.js')], ['commands.js', srcOf('commands.js')], ['panels/fell-draft.js', srcOf('panels/fell-draft.js')], ['panels/work-plan.js', wp]]) {
    assert.ok(!/'[^'\n]*payload budget[^'\n]*'|Payload budget exceeded|transport budget/.test(src), file + ' size-limit alerts use plain words');
  }
});

// ---- N2: contrast from the live theme tokens ----------------------------------------------------------------------------
function themeTokens(cssText) {
  const blocks = [...cssText.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const decls = (body) => Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const base = {};
  for (const b of blocks) if (b.sel === ':root') Object.assign(base, decls(b.body));
  const themed = (name) => {
    const out = { ...base };
    for (const b of blocks) if (b.sel.split(',').map((x) => x.trim()).includes('html[data-theme="' + name + '"]')) Object.assign(out, decls(b.body));
    return out;
  };
  return { 'mist-ink': themed('mist-ink'), ink: themed('ink'), 'spruce-forest': themed('spruce-forest'), 'dark-graphite': themed('dark-graphite') };
}
function colourOf(tokens, value, depth = 0) {
  const v = String(value).trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) { assert.ok(depth < 8 && tokens[ref[1]] !== undefined, 'token ' + ref[1] + ' defined'); return colourOf(tokens, tokens[ref[1]], depth + 1); }
  let m = v.match(/^#([0-9a-f]{6})$/i);
  if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), 1];
  m = v.match(/^#([0-9a-f]{3})$/i);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16)).concat(1);
  m = v.match(/^rgba?\(([^)]+)\)$/i);
  if (m) { const p = m[1].split(',').map((x) => parseFloat(x)); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
  throw new Error('not a solid colour: ' + v);
}
const over = (fg, bg, alpha) => { const a = (alpha === undefined ? 1 : alpha) * fg[3]; return [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a)).concat(1); };
const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// The colour a CSS rule paints with (theme token or unified stand-palette hex), read from the rule itself so the check follows multi.css.
function ruleColour(cssText, selector, prop) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = cssText.match(new RegExp(esc + '\\s*\\{[^}]*?\\b' + prop + ':\\s*(var\\(--[\\w-]+\\)|#[0-9a-fA-F]{3,6})'));
  assert.ok(m, selector + ' ' + prop + ' declares a colour');
  return m[1];
}
export function demo1ContrastTable(cssText) {
  const themes = themeTokens(cssText);
  const T = (sel, prop) => ruleColour(cssText, sel, prop);
  const rows = [];
  for (const [theme, tk] of Object.entries(themes)) {
    const c = (v) => colourOf(tk, v);
    const ground = c(T('.d1-plan .d1-plan-ground', 'fill'));
    const floor = c(T('.d1-plan .d1-plan-floor', 'fill'));
    const keyGround = c('var(--interior)'); // .legend .swatch-ground
    const add = (element, kind, ratio) => rows.push({ theme, element, kind, ratio: Math.round(ratio * 100) / 100 });
    add('plan entrance path', 'graphic', contrast(c(T('.d1-plan .d1-plan-path', 'fill')), ground));
    add('plan gateway posts', 'graphic', contrast(c(T('.d1-plan .d1-plan-post', 'fill')), ground));
    add('plan hedgerow (band or edge)', 'graphic', Math.max(contrast(c(T('.d1-plan .d1-plan-hedge', 'stroke')), ground), contrast(c(T('.d1-plan .d1-plan-hedge-edge', 'stroke')), ground)));
    add('plan boundary on floor', 'graphic', contrast(c(T('.d1-plan .d1-plan-floor', 'stroke')), floor));
    add('plan rack centre line', 'graphic', contrast(over(c(T('.d1-plan .d1-plan-rackline', 'stroke')), floor, 0.55), floor));
    add('plan entrance rack line', 'graphic', contrast(c(T('.d1-plan .d1-plan-rackline.is-entrance', 'stroke')), floor));
    const pill = over(c(T('.d1-plan .d1-plan-label', 'stroke')), floor);
    add('plan rack numbers (on pill halo)', 'text', contrast(c(T('.d1-plan .d1-plan-label', 'fill')), pill));
    const halo = over(c(T('.d1-plan .d1-plan-dim', 'stroke')), ground);
    add('plan dimension labels (on halo)', 'text', contrast(c(T('.d1-plan .d1-plan-dim', 'fill')), halo));
    add('Map Key Habitat Tree ring', 'graphic', contrast(c(T('.legend-habitat-ring', 'stroke')), keyGround));
    add('Map Key Crop candidate ring', 'graphic', contrast(c(T('.legend-candidate-ring.is-crop', 'stroke')), keyGround));
    add('Map Key Habitat candidate ring', 'graphic', contrast(c(T('.legend-candidate-ring.is-habitat', 'stroke')), keyGround));
  }
  return rows;
}

await check('R8 plan and Map Key contrast in all four themes: graphics >= 3:1, text >= 4.5:1 (computed from multi.css tokens)', () => {
  const rows = demo1ContrastTable(css);
  assert.equal(rows.length, 44, '11 elements x 4 themes');
  const low = rows.filter((r) => r.ratio < (r.kind === 'text' ? 4.5 : 3));
  assert.deepEqual(low, [], 'below threshold: ' + JSON.stringify(low));
  // The previous path token really was invisible in the default theme: the guard catches it.
  const old = css.replace('.d1-plan .d1-plan-path { fill: var(--ruler-ink); }', '.d1-plan .d1-plan-path { fill: var(--muted); }');
  assert.ok(demo1ContrastTable(old).some((r) => r.theme === 'mist-ink' && r.element === 'plan entrance path' && r.ratio < 1.1), 'old --muted path ~1.00:1 in mist-ink');
  console.log('  contrast table: ' + JSON.stringify(rows.map((r) => [r.theme, r.element, r.ratio])));
});

await check('R9 Replay changes no tutorial progress until the fresh starter session exists (Cancel keeps everything)', () => {
  const pending = { plan: curriculum.scenarioOnePlan({ lessons: Object.fromEntries(curriculum.scenarioOneLessonIds().map((id) => [id, { completed: true }])) }), fromSessionId: 'old' };
  assert.equal(curriculum.scenarioOneReplayReady(pending, { sessionId: 'old', source: { ecologicalYear: 2 } }, true), false, 'guard cancelled: same session, nothing applied');
  assert.equal(curriculum.scenarioOneReplayReady(pending, { sessionId: 'new', source: { ecologicalYear: 0 } }, true), true, 'fresh starter at Year 0: apply');
  assert.equal(curriculum.scenarioOneReplayReady(pending, { sessionId: 'new', source: { ecologicalYear: 0 } }, false), false, 'another woodland: never apply');
  assert.equal(curriculum.scenarioOneReplayReady(pending, { sessionId: 'new', source: { ecologicalYear: 3 } }, true), false, 'not Year 0: never apply');
  assert.equal(curriculum.scenarioOneReplayReady(null, { sessionId: 'new', source: { ecologicalYear: 0 } }, true), false);
  const runner = srcOf('tutorial/runner.js');
  const choose = runner.slice(runner.indexOf('export function chooseScenarioOne('), runner.indexOf('// Clears the records the plan names'));
  const replayBranch = choose.slice(choose.indexOf('if (plan.freshStarter && lesson && lesson.starter) {'), choose.indexOf('return plan.lessonId;') + 21);
  assert.ok(replayBranch.length > 50 && !/delete progress\.lessons|startLesson|persist\(\)|applyScenarioOnePlan/.test(replayBranch), 'the Replay branch itself changes no progress');
  assert.match(replayBranch, /ui\.pendingReplay = Object\.freeze\(\{ plan, fromSessionId: state\.view \? state\.view\.sessionId : null \}\);/);
  assert.match(runner, /if \(!scenarioOneReplayReady\(pending, st\.view, isStarter\)\) return false;\n  applyScenarioOnePlan\(pending\.plan\);/);
  assert.match(runner, /export function tutorialAfterRender\(st\) \{\n  if \(!progress \|\| !st\.view\) return;\n  completePendingReplay\(st\);/);
});

await check('R10 builder number boxes: an empty or partial entry stays as typed (never "0"); it settles only on change', () => {
  assert.ok(Number.isNaN(store.demo1ParseEntry('')) && Number.isNaN(store.demo1ParseEntry('   ')) && Number.isNaN(store.demo1ParseEntry(null)), 'empty reads as NaN, not 0');
  assert.equal(store.demo1ParseEntry('08'), 8);
  assert.equal(store.demo1NormaliseEntry('', 30, 120, 60), 60, 'left empty: back to the last good value');
  assert.equal(store.demo1NormaliseEntry('abc', 2, 8, 3), 3);
  assert.equal(store.demo1NormaliseEntry('150', 30, 120, 60), 120, 'clamped into Core bounds');
  assert.equal(store.demo1NormaliseEntry('1', 2, 8, 3), 2);
  assert.equal(store.demo1NormaliseEntry('72.6', 30, 120, 60), 73);
  // While typing, the empty entry gets the plain-words range hint (Create waits).
  const o = { minSideM: 30, maxSideM: 120, minRackCount: 2, maxRackCount: 8, minSeed: 1, maxSeed: 100000000 };
  assert.equal(store.demo1ValidateForm({ widthM: '', lengthM: 80, rackCount: 3, seed: 5 }, o).message, 'Width must be a whole number of metres between 30 and 120.');
  const js = srcOf('dialogs/woodland.js');
  assert.match(js, /function d1Number\(id\) \{\n  return demo1ParseEntry\(byId\(id\)\.value\);\n\}/);
  assert.match(js, /if \(t\.type === 'range'\) setDemo1Pair\(pair, value\);\n\s*else if \(Number\.isFinite\(value\)\) \{ const range = byId\(pair \+ '-range'\); if \(range\) range\.value = String\(value\); \}/,
    'typing in a box never rewrites that box');
  assert.match(js, /else onDemo1BoxSettled\(event\);/);
  assert.match(js, /const value = demo1NormaliseEntry\(t\.value, min, max, lastGood\);/);
  assert.match(js, /if \(ok\) demo1\.lastGood = request;/, 'the last good values follow every accepted preview');
  assert.match(srcOf('encyclopedia/panel.js'), /\.map\(\(topic\) => topicById\(topic\.id\)\)\.filter\(Boolean\);/, 'the topic list reads the scoped titles');
});

// =========================================================================================================================
// T. Plan tree icons (packet multi-2d-builder-svg-tree-preview-v1)
// =========================================================================================================================
// dialogs/woodland.js is loaded with its API / dialog / DOM boundaries replaced by no-op stubs (it touches no DOM at import),
// so the real exported placement helpers run under plain node.
const woodlandUrl = new URL('dialogs/woodland.js', multiUrl).href;
{
  const stubOf = (names) => 'data:text/javascript,' + encodeURIComponent(names.map((n) => 'export const ' + n + ' = () => {};').join('\n'));
  const stubs = {
    '../api.js': ['announce', 'applyPayload', 'clearAlert', 'currentFence', 'refreshMultiStandFrame', 'showBudgetExceeded'],
    '../commands.js': ['openDialog'], '../dom.js': ['el', 'fixed'], './saves.js': ['jsonCall', 'noticeOf'],
  };
  registerHooks({ resolve(specifier, context, nextResolve) {
    if (context.parentURL === woodlandUrl && Object.hasOwn(stubs, specifier)) return { url: stubOf(stubs[specifier]), shortCircuit: true };
    return nextResolve(specifier, context);
  } });
}
const woodland = await import(woodlandUrl);
const { DEMO1_ICON_BUDGET, DEMO1_EDGE_ICONS_PER_SIDE, demo1ApportionMix, demo1TreeIconFrame, demo1TreeIconLayout, demo1TreeIconText } = woodland;
const woodlandJs = srcOf('dialogs/woodland.js');
const iconSection = woodlandJs.slice(woodlandJs.indexOf('// ---- Demo 1 plan tree icons'), woodlandJs.indexOf('function demo1TreeIconNode('));

const mixOf = (s, o, b) => ({ 'sitka-spruce': s, 'sessile-oak': o, beech: b });
const previewFor = (W, L, n) => ({ widthM: W, lengthM: L, rackCount: n, areaHa: (W * L) / 1e4, livingTrees: 1, startAgeYears: 25,
  racks: racksFor(W, L, n), surroundAnchors: anchorsFor(W, L, n) });
const frameFor = (W, L, n) => { const p = previewFor(W, L, n); return demo1TreeIconFrame(p, demo1PlanModel(p)); };
const formOf = (over = {}) => ({ widthM: 60, lengthM: 80, rackCount: 3, mix: mixOf(60, 20, 20), matureEdge: false, seed: 4242, ...over });
const tally = (icons) => {
  const t = mixOf(0, 0, 0);
  for (const icon of icons) t[icon.speciesId] += 1;
  return t;
};
// Which rack band an interior icon sits in (frame racks are the Core polygons' x extents).
const rackOf = (frame, icon) => frame.racks.findIndex((r) => icon.cx >= r.x0 && icon.cx <= r.x1);
const MIXES = [[60, 20, 20], [100, 0, 0], [0, 100, 0], [0, 0, 100], [34, 33, 33], [33, 33, 34], [50, 50, 0], [1, 1, 98], [70, 15, 15]];

await check('T01 plan tree icons reuse the existing top-down symbols (#ccf-sitka / #ccf-oak / #ccf-beech) in the same document', () => {
  const allowed = { 'sitka-spruce': '#ccf-sitka', 'sessile-oak': '#ccf-oak', beech: '#ccf-beech' };
  const { icons } = demo1TreeIconLayout(frameFor(60, 80, 3), formOf({ matureEdge: true }));
  assert.ok(icons.length > 0);
  for (const icon of icons) assert.equal(icon.href, allowed[icon.speciesId], icon.speciesId + ' uses its existing symbol');
  assert.deepEqual(new Set(icons.map((i) => i.href)), new Set(Object.values(allowed)), 'all three species drawn for 60/20/20');
  // The symbols and the builder's plan SVG live in the same page (multi.html), so a local <use href="#…"> resolves.
  for (const id of ['ccf-sitka', 'ccf-oak', 'ccf-beech']) assert.match(htmlSrc, new RegExp('<symbol id="' + id + '" viewBox="-100 -100 200 200">'));
  assert.ok(htmlSrc.indexOf('<svg id="ccf-symbols"') > 0 && htmlSrc.indexOf('<svg id="demo1-plan"') > 0, 'both SVGs are in multi.html');
  // Drawn as <use> through store.js SPECIES_SYMBOL: no new artwork, no raster crowns, no map-key import.
  assert.match(woodlandJs, /href: '#' \+ SPECIES_SYMBOL\[speciesId\]/);
  assert.match(woodlandJs, /svgNode\('use', \{ href: icon\.href, x: icon\.x, y: icon\.y, width: icon\.size, height: icon\.size,/);
  assert.equal(store.SPECIES_SYMBOL['sitka-spruce'], 'ccf-sitka');
  assert.ok(!/map-key\.js|<image|createElement\('img'|\.png|\.webp|data:image/.test(iconSection), 'no raster crowns');
});

await check('T02 icon species counts match the mix exactly (largest remainder, stable tie-break), on the whole plan and in each rack', () => {
  assert.deepEqual(demo1ApportionMix(mixOf(60, 20, 20), 10), mixOf(6, 2, 2));
  assert.deepEqual(demo1ApportionMix(mixOf(60, 20, 20), 48), mixOf(29, 10, 9), 'tie between oak and beech goes to oak (listed first)');
  assert.deepEqual(demo1ApportionMix(mixOf(33, 33, 34), 10), mixOf(3, 3, 4));
  assert.deepEqual(demo1ApportionMix(mixOf(50, 50, 0), 5), mixOf(3, 2, 0));
  assert.deepEqual(demo1ApportionMix(mixOf(100, 0, 0), 7), mixOf(7, 0, 0));
  assert.deepEqual(demo1ApportionMix(mixOf(0, 0, 0), 7), mixOf(0, 0, 0));
  for (const [W, L, n] of SIZES) {
    const frame = frameFor(W, L, n);
    for (const [s, o, b] of MIXES) {
      const mix = mixOf(s, o, b);
      const { icons, counts } = demo1TreeIconLayout(frame, formOf({ mix }));
      const total = icons.length;
      assert.deepEqual(counts, demo1ApportionMix(mix, total), W + 'x' + L + '/' + n + ' ' + [s, o, b] + ' whole plan');
      assert.deepEqual(tally(icons), counts, 'every counted icon is drawn');
      for (const id of DEMO1_SPECIES_IDS) assert.ok(Math.abs(counts[id] - (total * mix[id]) / 100) < 1, id + ' within one icon of its exact share');
      for (let r = 0; r < n; r += 1) {
        const inRack = icons.filter((i) => rackOf(frame, i) === r);
        const t = tally(inRack);
        for (const id of DEMO1_SPECIES_IDS) {
          assert.ok(Math.abs(t[id] - (inRack.length * mix[id]) / 100) < 1.5, W + 'x' + L + '/' + n + ' rack ' + (r + 1) + ' ' + id + ' follows the mix');
          if (mix[id] === 0) assert.equal(t[id], 0, 'a 0 % species never appears');
        }
      }
    }
  }
  // 100/0/0: every interior icon is Sitka spruce.
  const sitkaOnly = demo1TreeIconLayout(frameFor(80, 80, 5), formOf({ mix: mixOf(100, 0, 0) }));
  assert.ok(sitkaOnly.icons.length > 0 && sitkaOnly.icons.every((i) => i.href === '#ccf-sitka'));
});

await check('T03 the icons react to the mix, rack count, width / length, mature edge and seed (and the renderer reads the live form)', () => {
  const base = demo1TreeIconLayout(frameFor(60, 80, 3), formOf());
  const json = (x) => JSON.stringify(x);
  // Mix
  const mix2 = demo1TreeIconLayout(frameFor(60, 80, 3), formOf({ mix: mixOf(20, 40, 40) }));
  assert.notDeepEqual(mix2.counts, base.counts);
  // Rack count (Core's rack bands) and width / length (Core's plot)
  const racks5 = demo1TreeIconLayout(frameFor(60, 80, 5), formOf());
  assert.notEqual(json(racks5.icons), json(base.icons));
  assert.equal(new Set(racks5.icons.map((i) => rackOf(frameFor(60, 80, 5), i))).size, 5, 'icons in all five racks');
  for (const [W, L] of [[90, 80], [60, 110]]) {
    const resized = demo1TreeIconLayout(frameFor(W, L, 3), formOf());
    assert.notEqual(json(resized.icons), json(base.icons), W + 'x' + L);
    assert.ok(resized.icons.every((i) => i.cx > 0 && i.cx < W && i.cy > 0 && i.cy < L), 'inside the resized plot');
  }
  // Mature edge: on adds exactly the 4 + 4 west / east oak and beech icons and moves nothing else; off adds none.
  const edgeOn = demo1TreeIconLayout(frameFor(60, 80, 3), formOf({ matureEdge: true }));
  const edgeIcons = edgeOn.icons.filter((i) => i.edge);
  assert.equal(base.icons.filter((i) => i.edge).length, 0, 'none when off');
  assert.equal(edgeIcons.length, 2 * DEMO1_EDGE_ICONS_PER_SIDE);
  assert.deepEqual(edgeOn.edgeCounts, mixOf(0, 4, 4));
  assert.ok(edgeIcons.every((i) => i.cx === -2 || i.cx === 62), 'on the west and east hedge lines (Core setback 2 m)');
  assert.equal(json(edgeOn.icons.filter((i) => !i.edge)), json(base.icons), 'interior icons unchanged by the toggle');
  // Seed: same counts, different positions / order.
  const seed2 = demo1TreeIconLayout(frameFor(60, 80, 3), formOf({ seed: 4243 }));
  assert.deepEqual(seed2.counts, base.counts);
  assert.notEqual(json(seed2.icons), json(base.icons));
  // Wiring: every builder input reaches scheduleDemo1Preview -> renderDemo1Preview, which lays the icons out from the CURRENT
  // form (demo1.form) over the last plan Core accepted, so mix / edge / seed show at once and racks follow Core's next reply.
  assert.match(woodlandJs, /const trees = model \? demo1TreeIconLayout\(demo1TreeIconFrame\(drawn, model\), demo1\.form\) : null;\n\s*renderDemo1Plan\(model, trees, drawn\);/);
  const onInput = woodlandJs.slice(woodlandJs.indexOf('function onDemo1Input('), woodlandJs.indexOf('function onDemo1BoxSettled('));
  for (const branch of [/demo1\.form\.mix = balanceMix/, /demo1\.form\.matureEdge = t\.checked;/, /demo1\.form\.seed = /, /'demo1-width': 'widthM', 'demo1-length': 'lengthM', 'demo1-racks': 'rackCount'/]) assert.match(onInput, branch);
  assert.match(onInput, /scheduleDemo1Preview\(\);\n\}$/m);
  assert.match(woodlandJs, /const seq = demo1MarkChanged\(demo1\.track\);\n\s*renderDemo1Preview\(\);/, 'redrawn at change time, before Core replies');
  assert.match(woodlandJs, /demo1\.form\.seed = demo1\.options\.minSeed \+[^\n]*\n[\s\S]{0,200}scheduleDemo1Preview\(\);/, 'Randomise redraws too');
});

await check('T04 same input gives identical output (deterministic from the form seed; no Math.random in placement)', () => {
  for (const [W, L, n] of SIZES) {
    const form = formOf({ matureEdge: true, mix: mixOf(50, 30, 20) });
    const a = demo1TreeIconLayout(frameFor(W, L, n), form);
    const b = demo1TreeIconLayout(frameFor(W, L, n), JSON.parse(JSON.stringify(form)));
    assert.deepEqual(a, b);
    assert.equal(JSON.stringify(a), JSON.stringify(b));
  }
  assert.ok(!/Math\.random|Date\.now|performance\.now/.test(iconSection));
});

await check('T05 bounded and legible at every size: <= budget, no overlaps, clear of rack lines and rack numbers, inside the plot', () => {
  let worst = 0;
  for (let W = 30; W <= 120; W += 15) {
    for (let L = 30; L <= 120; L += 15) {
      for (let n = 2; n <= 8; n += 1) {
        const frame = frameFor(W, L, n);
        const { icons } = demo1TreeIconLayout(frame, formOf({ matureEdge: true, seed: W * 1000 + L * 10 + n }));
        const interior = icons.filter((i) => !i.edge);
        const tag = W + 'x' + L + '/' + n;
        worst = Math.max(worst, interior.length);
        assert.ok(interior.length <= DEMO1_ICON_BUDGET, tag + ' within the icon budget');
        assert.ok(interior.length >= 2 * n, tag + ' every rack half shows trees');
        for (let r = 0; r < n; r += 1) assert.ok(interior.some((i) => rackOf(frame, i) === r), tag + ' rack ' + (r + 1));
        for (const i of interior) {
          assert.ok(i.y >= frame.labelClearY - 1e-6, tag + ' below the rack numbers');
          assert.ok(i.x >= 0 && i.x + i.size <= W + 1e-6 && i.y + i.size <= L + 1e-6, tag + ' inside the plot');
          for (const rack of frame.racks) assert.ok(Math.abs(i.cx - rack.cx) >= i.size / 2 - 0.011, tag + ' clear of the rack line');
        }
        for (const i of icons.filter((x) => x.edge)) {
          for (const rack of frame.racks) {
            const apart = Math.abs(i.cx - rack.cx) >= i.size / 2 + frame.fontSize * 0.6 - 0.011 || i.y >= frame.labelClearY - 0.011;
            assert.ok(apart, tag + ' edge tree clear of rack number ' + (frame.racks.indexOf(rack) + 1));
          }
        }
        const all = icons;
        for (let a = 0; a < all.length; a += 1) {
          for (let b = a + 1; b < all.length; b += 1) {
            const p = all[a], q = all[b];
            const apart = Math.abs(p.cx - q.cx) >= (p.size + q.size) / 2 - 0.011 || Math.abs(p.cy - q.cy) >= (p.size + q.size) / 2 - 0.011;
            assert.ok(apart, tag + ' icons do not overlap');
          }
        }
      }
    }
  }
  assert.ok(worst <= DEMO1_ICON_BUDGET && worst >= 24, 'budget used: ' + worst);
});

await check('T06 purely visual: no growth, mortality, yield or other forestry maths; the edge rule is pinned to Core; empty plans draw nothing', () => {
  const code = iconSection.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.ok(!/\b(dbh|basal|growth|grow|mortality|yield|increment|volume|stems?PerHa|density|heightM|ageYears|survival|competition)\b/i.test(code), 'no forestry terms in the placement code');
  assert.ok(!/jsonCall|fetch\(|api\/multi/.test(code), 'no request from the placement code');
  // Mirrors Core: 4 per west and east outer edge, alternating oak / beech (west starts oak, east starts beech).
  const recipeCs = readFileSync(new URL('../../src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs', import.meta.url), 'utf8');
  const generatorCs = readFileSync(new URL('../../src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs', import.meta.url), 'utf8');
  assert.match(recipeCs, new RegExp('EdgeBroadleavesPerOuterEdge = ' + DEMO1_EDGE_ICONS_PER_SIDE + ';'));
  assert.match(generatorCs, /string westSpecies = k % 2 == 0 \? Phase2Species\.OakId : Phase2Species\.BeechId;/);
  assert.match(generatorCs, /string eastSpecies = k % 2 == 0 \? Phase2Species\.BeechId : Phase2Species\.OakId;/);
  const edgeOn = demo1TreeIconLayout(frameFor(60, 80, 3), formOf({ matureEdge: true })).icons.filter((i) => i.edge);
  assert.deepEqual(edgeOn.filter((i) => i.cx < 0).map((i) => i.speciesId), ['sessile-oak', 'beech', 'sessile-oak', 'beech']);
  assert.deepEqual(edgeOn.filter((i) => i.cx > 60).map((i) => i.speciesId), ['beech', 'sessile-oak', 'beech', 'sessile-oak']);
  // Core's north positions L * (2k + 1) / 8 drawn with north at the top (svg y = L - north).
  assert.deepEqual(edgeOn.filter((i) => i.cx < 0).map((i) => i.cy), [70, 50, 30, 10]);
  // Nothing to place on: no plan, or Core's over-cap answer (no racks) -> no interior icons.
  assert.deepEqual(demo1TreeIconLayout(null, formOf()).icons, []);
  const overCap = { widthM: 120, lengthM: 120, racks: [], surroundAnchors: anchorsFor(120, 120, 8) };
  assert.equal(demo1TreeIconLayout(demo1TreeIconFrame(overCap, demo1PlanModel(overCap)), formOf()).icons.length, 0);
  // Honest wording for screen readers and the key: illustrative, not actual tree positions.
  const text = demo1TreeIconText(demo1TreeIconLayout(frameFor(60, 80, 3), formOf({ matureEdge: true })), { 'sitka-spruce': 'Sitka spruce', 'sessile-oak': 'Sessile oak', beech: 'European beech' });
  assert.match(text, /^Tree icons show the species mix in proportion \(\d+ Sitka spruce, \d+ Sessile oak, \d+ European beech\), plus 8 mature oak and beech along the west and east edges\. They are an illustrative layout, not the actual tree positions\.$/);
  assert.match(woodlandJs, /'Tree mix \(illustrative\)'/);
  // Draw order: interior icons under the hedge, edge icons over it, rack numbers over every icon.
  const render = woodlandJs.slice(woodlandJs.indexOf('function renderDemo1Plan('), woodlandJs.indexOf('function renderDemo1Preview('));
  const at = (re) => render.search(re);
  assert.ok(at(/'data-d1': 'tree-icons'/) < at(/'d1-plan-hedge-edge'/) && at(/'d1-plan-hedge-edge'/) < at(/'edge-tree-icons'/) && at(/'edge-tree-icons'/) < at(/'d1-plan-label'/));
});

// =========================================================================================================================
// G. Entrance gate, rack-aligned track and visible extraction racks (packet entrance-gate-and-visible-racks, base 73bea944)
// =========================================================================================================================
// Engine-shaped anchors WITH Core's extraction corridors (what api/multi/** now sends): one 4 m corridor on every interior
// rack boundary (ids ER-00k between MA-x and MA-y), the gateway on corridors[(count - 1) / 2] (the central corridor for an odd
// count, the western inner corridor for an even count), and its rackIndex = the corridor's western rack. A test fixture only:
// the live harness (demo1-api-contract.mjs) checks the real engine values have this shape.
const letter = (i) => String.fromCharCode(65 + i);
function corridorAnchorsFor(W, L, n) {
  const a = anchorsFor(W, L, n);
  const extractionCorridors = Array.from({ length: n - 1 }, (_, i) => {
    const c = (W * (i + 1)) / n;
    return { corridorIndex: i, corridorId: 'ER-00' + (i + 1), westAreaId: 'MA-' + letter(i), eastAreaId: 'MA-' + letter(i + 1),
      centreXM: c, westXM: c - 2, eastXM: c + 2, southZM: 0, northZM: L, widthM: 4 };
  });
  const k = Math.floor((extractionCorridors.length - 1) / 2);
  const gc = extractionCorridors[k];
  return { ...a, gateway: { ...a.gateway, rackIndex: k, corridorIndex: k, centre: { x: gc.centreXM, y: 0 } }, extractionCorridors };
}
const maAreas = (W, L, n) => racksFor(W, L, n).map((r, i) => ({ areaId: 'MA-' + letter(i), polygon: r.polygon }));
const sceneVertices = (mesh) => { const p = mesh.geometry.attributes.position; return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), -p.getZ(i)]); };
const meshNamed = (layer, name) => { let hit = null; layer.rootGroup.traverse((o) => { if (o.name === name) hit = o; }); return hit; };

await check('G01 an entry gate stands at the hedgerow gateway: two grounded posts either side of the track, two open leaves clear of it', () => {
  const G = surround.SURROUND_ENTRY_GATE;
  for (const [W, L, n] of SIZES) {
    const a = corridorAnchorsFor(W, L, n), tag = W + 'x' + L + '/' + n, gx = a.gateway.centre.x, hw = a.gateway.widthM / 2;
    const layout = surround.deriveSurroundLayout(maAreas(W, L, n), undefined, { anchors: a });
    const gate = layout.entryGate, e = layout.perimeter.entrance;
    assert.ok(gate && e.gate === true && layout.perimeter.gate === true, tag + ' gate planned');
    assert.deepEqual([gate.xM, gate.zM], [e.centre.xM, e.centre.zM], tag + ' gate on the hedge opening');
    assert.equal(gate.zM, -layout.perimeter.offsetM, tag + ' gate on the hedge line');
    const across = gate.posts.map((p) => p.xM - gx), postAt = hw + G.postOutsideRoadM;
    assert.ok(Math.abs(across[0] + postAt) < 1e-9 && Math.abs(across[1] - postAt) < 1e-9, tag + ' posts straddle the track: ' + across);
    assert.ok(gate.posts.every((p) => Math.abs(p.xM - gx) + G.postSizeM / 2 < e.widthM / 2), tag + ' posts inside the eased opening');
    const assets = surround.createSurroundAssets();
    const layer = surround.buildSurroundLayer(layout, assets, { baseHeightAt: () => 0 });
    try {
      const mesh = meshNamed(layer, 'surround-entry-gate');
      assert.ok(mesh && mesh.material === assets.materials.matte && layer.summary.entryGate.drawn && layer.summary.perimeterHedge.gate === true, tag + ' gate mesh drawn');
      const v = sceneVertices(mesh);
      // Within a few metres of the gateway, standing on the ground (posts set below it), and never over the track.
      assert.ok(v.every(([x, , z]) => Math.abs(x - gx) < hw + 1 && z < -layout.perimeter.offsetM + 0.5 && z > -layout.perimeter.offsetM - hw - 0.5), tag + ' gate near the gateway');
      assert.ok(v.every(([x]) => Math.abs(x - gx) >= hw - 1e-6), tag + ' nothing of the gate stands on the track');
      assert.ok(Math.min(...v.map(([, y]) => y)) < 0 && Math.max(...v.map(([, y]) => y)) > G.postHeightM - 0.3, tag + ' posts set into the ground, about 1.5 m tall');
    } finally { layer.dispose(); assets.dispose(); }
  }
});

await check('G02 no hedgerow plant, bank module or edge / hedgerow tree stands inside the entrance corridor (lane to gateway)', () => {
  for (const [W, L, n] of SIZES) {
    const a = corridorAnchorsFor(W, L, n), tag = W + 'x' + L + '/' + n, gx = a.gateway.centre.x;
    const layout = surround.deriveSurroundLayout(maAreas(W, L, n), undefined, { anchors: a });
    const e = layout.perimeter.entrance, road = layout.accessRoad.line;
    const half = e.widthM / 2; // the eased opening: gateway width + 1 m
    const laneZ = road[0][1];
    const inCorridor = ([x, z]) => Math.abs(x - gx) < half - 1e-6 && z < 0 && z > laneZ;
    assert.ok(road.every(([x]) => x === gx), tag + ' straight track');
    for (const h of layout.hedges) assert.ok(!surround.surroundPlanOutline(h, 1, 32).some(inCorridor), tag + ' ' + h.group + ' hedge plant in the entrance corridor');
    for (const t of layout.trees) assert.ok(!inCorridor([t.xM, t.zM]), tag + ' ' + t.kind + ' tree trunk in the entrance corridor');
    for (const m of layout.hedgerowBanks.modules) assert.ok(!surround.hedgebankPlanCorners(m).some(inCorridor), tag + ' hedge bank in the entrance corridor');
    // Inside the woodland the track runs onto a corridor Core cleared of planted trees (Core's corridor read-out).
    const gc = a.extractionCorridors[a.gateway.corridorIndex];
    assert.ok(gc.westXM <= gx - a.gateway.widthM / 2 && gx + a.gateway.widthM / 2 <= gc.eastXM, tag + ' gateway fits the cleared corridor');
  }
});

await check('G03 the entrance, gate and rutted track line up with Core\'s chosen extraction corridor, not the rack centre', () => {
  for (const [W, L, n] of SIZES) {
    const a = corridorAnchorsFor(W, L, n), tag = W + 'x' + L + '/' + n;
    const gc = a.extractionCorridors[a.gateway.corridorIndex], rackCentre = a.rackEnds[a.gateway.rackIndex].south.x;
    assert.notEqual(gc.centreXM, rackCentre, tag + ' fixture: corridor and rack centre differ');
    const layout = surround.deriveSurroundLayout(maAreas(W, L, n), undefined, { anchors: a });
    const e = layout.perimeter.entrance;
    assert.equal(e.centre.xM, gc.centreXM, tag + ' hedge opening on the corridor centre line');
    assert.deepEqual([e.rackEnd.xM, e.rackEnd.zM], [gc.centreXM, gc.southZM], tag + ' track meets the corridor\'s south end');
    assert.deepEqual([e.axis.x, e.axis.z], [0, -1], tag + ' track runs straight along the corridor');
    assert.match(e.alignedWith, new RegExp('extraction rack ' + gc.corridorId + ' between ' + gc.westAreaId + ' and ' + gc.eastAreaId));
    assert.equal(layout.anchors.gateway.corridorIndex, gc.corridorIndex);
    assert.equal(layout.entryGate.xM, gc.centreXM, tag + ' gate centred on the corridor');
    assert.ok(layout.accessRoad.line.every(([x]) => x === gc.centreXM), tag + ' whole track on the corridor centre line');
    assert.deepEqual(layout.accessRoad.line[layout.accessRoad.line.length - 1], [gc.centreXM, gc.southZM]);
    assert.ok(layout.trackRuts && layout.trackRuts.runsOnto === gc.corridorId, tag + ' track ruts run onto the gateway corridor');
    const strip = layout.rackStrips.find((r) => r.entrance);
    assert.equal(strip.corridorId, gc.corridorId, tag + ' the gateway strip is the entrance corridor');
    // Built: the rut ribbons on the track sit at the same offsets from the same centre line as the strip's ruts.
    const assets = surround.createSurroundAssets();
    const layer = surround.buildSurroundLayer(layout, assets, { baseHeightAt: () => 0 });
    try {
      const ruts = sceneVertices(meshNamed(layer, 'surround-track-ruts'));
      const R = surround.SURROUND_RACK_STRIP;
      const offsets = [...new Set(ruts.map(([x]) => Math.round((x - gc.centreXM) * 1000) / 1000))].sort((p, q) => p - q);
      const g = R.rutHalfGaugeM, w = R.rutWidthM / 2, r3 = (v) => Math.round(v * 1000) / 1000;
      assert.deepEqual(offsets, [-g - w, -g, -g + w, g - w, g, g + w].map(r3), tag + ' track ruts at the corridor rut offsets');
      assert.ok(Math.max(...ruts.map(([, , z]) => z)) === gc.southZM, tag + ' ruts reach the corridor\'s south end');
      assert.equal(layer.summary.trackRuts.runsOnto, gc.corridorId);
    } finally { layer.dispose(); assets.dispose(); }
  }
});

await check('G04 one continuous cleared rack strip per Core corridor, at the read-out\'s own coordinates (no rack maths in surround.js)', () => {
  for (const [W, L, n] of SIZES) {
    const a = corridorAnchorsFor(W, L, n), tag = W + 'x' + L + '/' + n;
    const layout = surround.deriveSurroundLayout(maAreas(W, L, n), undefined, { anchors: a });
    assert.equal(layout.rackStrips.length, a.extractionCorridors.length, tag + ' one strip per corridor');
    layout.rackStrips.forEach((r, i) => {
      const c = a.extractionCorridors[i];
      assert.deepEqual([r.corridorId, r.westXM, r.eastXM, r.southZM, r.northZM, r.centreXM], [c.corridorId, c.westXM, c.eastXM, c.southZM, c.northZM, c.centreXM], tag + ' strip ' + c.corridorId);
    });
    const assets = surround.createSurroundAssets();
    const floorY = 1.25;
    const layer = surround.buildSurroundLayer(layout, assets, { baseHeightAt: () => floorY });
    try {
      const mesh = meshNamed(layer, 'surround-rack-strips');
      assert.ok(mesh && mesh.material === assets.materials.lane && layer.summary.rackStrips.strips === a.extractionCorridors.length, tag + ' strips drawn');
      const v = sceneVertices(mesh);
      for (const c of a.extractionCorridors) {
        const mine = v.filter(([x]) => x >= c.westXM - 1e-6 && x <= c.eastXM + 1e-6);
        const xs = mine.map(([x]) => x), zs = mine.map(([, , z]) => z);
        assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], [c.westXM, c.eastXM, c.southZM, c.northZM], tag + ' ' + c.corridorId + ' extent');
        // Continuous: rows at most rowStepM apart all the way from the south end to the north end.
        const rows = [...new Set(zs)].sort((p, q) => p - q);
        assert.ok(rows.every((z, i) => i === 0 || z - rows[i - 1] <= surround.SURROUND_RACK_STRIP.rowStepM + 1e-9), tag + ' ' + c.corridorId + ' continuous');
        // On the stand floor (lifted clear of its relief) away from the ends; the ruts dip a little.
        const mid = mine.filter(([, , z]) => z > c.southZM + 2 && z < c.northZM - 2).map(([, y]) => y);
        const R = surround.SURROUND_RACK_STRIP;
        assert.ok(mid.every((y) => y >= floorY + R.liftM - R.rutDepthM - 1e-6 && y <= floorY + R.liftM + 1e-6), tag + ' ' + c.corridorId + ' on the stand floor');
      }
      assert.ok(v.every(([x]) => a.extractionCorridors.some((c) => x >= c.westXM - 1e-6 && x <= c.eastXM + 1e-6)), tag + ' nothing outside the corridors');
    } finally { layer.dispose(); assets.dispose(); }
  }
  // Partial display: a corridor is drawn only when both its racks are displayed.
  const a = corridorAnchorsFor(100, 120, 8);
  const shown = maAreas(100, 120, 8).slice(2, 5);
  const partial = surround.deriveSurroundLayout(shown, undefined, { anchors: a });
  assert.deepEqual(partial.rackStrips.map((r) => r.corridorId), ['ER-003', 'ER-004']);
  // Source pin: the strip record is a straight copy of the read-out (no arithmetic), and the renderer never derives rack
  // positions from a width or a rack count.
  const src = srcOf('map/view25d/surround.js');
  const stripOf = src.slice(src.indexOf('function rackStripOf('), src.indexOf('// True when a plan outline point comes within'));
  assert.ok(!/[-+*/]\s*[\w(]/.test(stripOf.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n').replace(/=>/g, '')), 'rackStripOf copies values only');
  const strips = src.slice(src.indexOf('function rackStripProfile('), src.indexOf('// Two earth wheel ruts along the gravel access track'));
  assert.ok(!/rackCount|laneCount|rackEnds|widthM\s*\/|\/\s*n\b/.test(strips), 'strip drawing uses only the corridor record');
});

await check('G05 the 14 m minimum-rack refusal is explained in plain words (no code, no stack text), naming 14 m and the way out', () => {
  const o = { minSideM: 30, maxSideM: 120, minRackCount: 2, maxRackCount: 8, minSeed: 1, maxSeed: 100000000, minManagementRackWidthM: 14 };
  const notice = { code: 'ForestMakerRackCorridorsTooNarrow',
    message: '5 racks across 60 m are narrower than 14.0 m each; at most 4 racks fit 60 m beside 4.0 m extraction corridors; choose fewer racks or a wider woodland' };
  const text = woodland.demo1PlayerRefusalText(notice, o, { widthM: 60, rackCount: 5 });
  assert.equal(text, '5 racks across 60 m would be too narrow. Each management rack must be at least 14 m wide so trees can grow beside the cleared extraction racks. Try a wider woodland or fewer racks.');
  assert.ok(!/ForestMaker|Corridors|Exception|\bat\s+\w+\.|\{|\}/.test(text), 'no raw code or stack text');
  assert.equal(woodland.demo1PlayerRefusalText({ code: 'ForestMakerRackCorridorsTooNarrow', message: 'x' }, { ...o, minManagementRackWidthM: undefined }, null),
    'Each management rack must be at least 14 m wide so trees can grow beside the cleared extraction racks. Try a wider woodland or fewer racks.');
  // Every other refusal keeps the store wording.
  assert.equal(woodland.demo1PlayerRefusalText({ code: 'ForestMakerLaneCountOutOfRange', message: 'laneCount 9' }, o, null), 'Racks must be between 2 and 8.');
  // The 14 m is Core's own minimum (Year0RackClearance.Demo1MinManagementRackWidthM), passed through the options.
  const clearance = readFileSync(new URL('../../src/Core/MultiArea/ForestMaker/Year0RackClearance.cs', import.meta.url), 'utf8');
  assert.match(clearance, /internal const double Demo1MinManagementRackWidthM = 14\.0;/);
  assert.match(csharp, /Year0RackClearance\.Demo1MinManagementRackWidthM,/, 'options pass Core\'s minimum through');
  assert.equal(woodland.DEMO1_MIN_RACK_WIDTH_TEXT, '14 m');
  assert.ok(!MONEY_TERMS.test(text), 'Demo 1 text sweep');
});

// Core's rack-cap table as api/multi/woodland/options sends it (Year0RackClearance.MaxValidRacks per whole-metre width). The
// live harness checks the real table; here it is restated so the page logic can be exercised without a server.
const rackLimits = Array.from({ length: 91 }, (_, i) => ({ widthM: 30 + i, maxRackCount: Math.min(8, Math.max(2, Math.floor((30 + i) / 14))) }));
const capOptions = { minSideM: 30, maxSideM: 120, minRackCount: 2, maxRackCount: 8, minSeed: 1, maxSeed: 100000000, minManagementRackWidthM: 14, rackLimits };

await check('G07 the Racks slider is capped at Core\'s limit for the width and steps down quietly when the width narrows', () => {
  const capOf = (w) => woodland.demo1RackCapFor(capOptions, w);
  assert.deepEqual([30, 40, 41, 42, 60, 80, 100, 112, 120].map(capOf), [2, 2, 2, 3, 4, 5, 7, 8, 8], 'caps read from Core\'s table');
  assert.equal(capOf(29), null, 'outside Core\'s table: no cap');
  assert.equal(capOf(60.5), null, 'a part-typed width is not looked up');
  assert.equal(woodland.demo1RackCapFor({ ...capOptions, rackLimits: undefined }, 60), null, 'no table, no cap');
  // Owner packet: 40 -> 2, 60 -> 4, 80 -> 5, 120 -> 8 as the slider maximum.
  for (const [w, max] of [[40, 2], [60, 4], [80, 5], [120, 8]])
    assert.equal(woodland.demo1RackCapState(capOptions, { widthM: w, rackCount: 2 }).max, max, w + ' m slider maximum');
  assert.deepEqual(woodland.demo1RackCapState(capOptions, { widthM: 60, rackCount: 5 }), { max: 4, cap: 4, stepTo: 4 }, '60 m / 5 racks steps down to 4');
  assert.deepEqual(woodland.demo1RackCapState(capOptions, { widthM: 80, rackCount: 5 }), { max: 5, cap: 5, stepTo: null }, '80 m / 5 racks fits');
  assert.deepEqual(woodland.demo1RackCapState(capOptions, { widthM: 40, rackCount: 8 }), { max: 2, cap: 2, stepTo: 2 }, '40 m / 8 racks steps down to 2');
  assert.deepEqual(woodland.demo1RackCapState(capOptions, { widthM: '6', rackCount: 5 }), { max: 8, cap: null, stepTo: null }, 'typing: Core\'s overall maximum, no step');
  const note = woodland.demo1RackStepNote(capOptions, 5, 4, 60);
  assert.equal(note, 'Racks reduced from 5 to 4: at 60 m wide, each management rack needs at least 14 m.');
  assert.ok(!MONEY_TERMS.test(note) && !/ForestMaker|Refus/.test(note), 'quiet player words');
  // Every preset fits its own width, so choosing a preset never steps its racks down.
  for (const [w, n] of [[60, 3], [80, 5], [40, 2]]) assert.equal(woodland.demo1RackCapState(capOptions, { widthM: w, rackCount: n }).stepTo, null);
  // Wiring: the width pair (slider and settled box) runs the cap; the racks box settles to the cap; nothing computes 14 m here.
  assert.match(woodlandJs, /applyDemo1RackCap\(pair === 'demo1-width'\);/);
  assert.match(woodlandJs, /if \(t\.id === 'demo1-width'\) applyDemo1RackCap\(true\);/);
  assert.match(woodlandJs, /'demo1-racks': \['rackCount', o\.minRackCount, demo1RackCapState\(o, demo1\.form\)\.max \?\? o\.maxRackCount\]/);
  const capSection = woodlandJs.slice(woodlandJs.indexOf('export function demo1RackCapFor('), woodlandJs.indexOf('export function demo1RackStepNote('));
  assert.ok(!/\b14\b|\/\s*14|Math\.floor/.test(capSection), 'the cap is read from Core, never computed');
});

await check('G08 the bird\'s-eye plan draws every Core corridor (N - 1) and the entrance path on the gateway corridor; icons stay off the strips', () => {
  for (const [W, L, n] of [[40, 40, 2], [60, 80, 3], [60, 80, 4], [80, 80, 5], [112, 120, 8]]) {
    const tag = W + 'x' + L + '/' + n;
    const preview = { ...previewFor(W, L, n), surroundAnchors: corridorAnchorsFor(W, L, n) };
    const a = preview.surroundAnchors;
    const strips = woodland.demo1PlanCorridors(preview);
    assert.equal(strips.length, n - 1, tag + ' one plan strip per corridor');
    strips.forEach((st, i) => {
      const c = a.extractionCorridors[i];
      assert.deepEqual([st.x, st.y, st.width, st.height], [c.westXM, L - c.northZM, c.eastXM - c.westXM, c.northZM - c.southZM].map((v) => Math.round(v * 100) / 100), tag + ' strip ' + i + ' at Core\'s coordinates');
      assert.deepEqual([st.line.x1, st.line.x2], [Math.round(c.centreXM * 100) / 100, Math.round(c.centreXM * 100) / 100], tag + ' centre line ' + i);
      assert.equal(st.entrance, i === a.gateway.corridorIndex, tag + ' entrance flag ' + i);
    });
    assert.equal(strips.filter((st) => st.entrance).length, 1, tag + ' exactly one entrance corridor');
    const model = demo1PlanModel(preview);
    const gate = strips.find((st) => st.entrance);
    assert.ok(Math.abs(model.path.x + model.path.width / 2 - gate.centreXM) <= 0.01, tag + ' entrance path on the gateway corridor centre line');
    assert.ok(Math.abs((model.gateway.x1 + model.gateway.x2) / 2 - gate.centreXM) <= 0.01, tag + ' gateway posts either side of that corridor');
    const frame = demo1TreeIconFrame(preview, model);
    const { icons } = demo1TreeIconLayout(frame, formOf({ matureEdge: true, widthM: W, lengthM: L, rackCount: n }));
    const interior = icons.filter((i) => !i.edge);
    assert.ok(interior.length >= 2 * n, tag + ' every rack half still shows trees');
    for (const i of interior)
      for (const c of a.extractionCorridors)
        assert.ok(i.cx + i.size / 2 <= c.westXM + 1e-6 || i.cx - i.size / 2 >= c.eastXM - 1e-6, tag + ' icon clear of corridor ' + c.corridorId);
  }
  assert.deepEqual(woodland.demo1PlanCorridors(previewFor(60, 80, 3)), [], 'no corridors from Core, none drawn');
  assert.deepEqual(woodland.demo1PlanCorridors(null), []);
  // The renderer draws the strips and their centre lines from demo1PlanCorridors; rack centre lines only without corridors.
  assert.match(woodlandJs, /for \(const c of corridors\) \{\s*\n\s*plan\.append\(svgNode\('rect', \{ class: 'd1-plan-path d1-plan-corridor'/);
  assert.match(woodlandJs, /if \(!corridors\.length\) plan\.append\(svgNode\('line', \{ \.\.\.rack\.centreLine/);
  const planSection = woodlandJs.slice(woodlandJs.indexOf('export function demo1PlanCorridors('), woodlandJs.indexOf('// Draws demo1PlanModel'));
  assert.ok(!/rackCount|laneCount|widthM\s*\/|\/\s*n\b/.test(planSection), 'corridor positions are read, never computed');
});

await check('G06 without Core corridors nothing new is drawn: no anchors = the Scenario 1 open gap; old anchors = gate only', () => {
  const legacy = surround.deriveSurroundLayout(maAreas(40, 40, 2), undefined, { entrance: { rackStart: { xM: 20, zM: 40 }, rackEnd: { xM: 20, zM: 0 } } });
  assert.ok(legacy.entryGate === null && legacy.rackStrips.length === 0 && legacy.trackRuts === null && legacy.perimeter.gate === false && legacy.perimeter.entrance.gate === false);
  const assets = surround.createSurroundAssets();
  const layer = surround.buildSurroundLayer(legacy, assets, {});
  assert.ok(!meshNamed(layer, 'surround-entry-gate') && !meshNamed(layer, 'surround-rack-strips') && !meshNamed(layer, 'surround-track-ruts'));
  assert.ok(layer.summary.entryGate === null && layer.summary.rackStrips === null && layer.summary.trackRuts === null && layer.summary.perimeterHedge.gate === false);
  layer.dispose();
  // Anchors without a corridor read-out (rack-centre gateway): the gate is drawn, no strips and no ruts are invented.
  const plain = surround.deriveSurroundLayout(maAreas(60, 80, 3), undefined, { anchors: anchorsFor(60, 80, 3) });
  assert.ok(plain.entryGate && plain.rackStrips.length === 0 && plain.trackRuts === null);
  assert.equal(plain.entryGate.xM, 30, 'gate on Core\'s rack-centre gateway');
  assets.dispose();
});

// Owner decision 11 December 2026: store.js / main.js stay fenced (Wave 1), so the 2.5D frame still shows the focused rack and
// its neighbours. view25d itself must draw EVERY corridor whose two racks are in the frame, never a single strip, so a later
// change that widens visibleLaneIds shows all N - 1 strips with no further view25d edit.
await check('G09 view25d draws every corridor between the displayed racks for N = 2..8 and any rack window; nothing narrows it to one', () => {
  const assets = surround.createSurroundAssets();
  try {
    for (let n = 2; n <= 8; n += 1) {
      const W = Math.max(30, 14 * n), L = 40;
      const a = corridorAnchorsFor(W, L, n), all = maAreas(W, L, n);
      const gate = a.extractionCorridors[a.gateway.corridorIndex];
      // Every contiguous window of displayed racks: the focus-and-neighbours frames of today, and the whole woodland.
      for (let first = 0; first < n; first += 1) {
        for (let last = first; last < n; last += 1) {
          const shown = all.slice(first, last + 1), tag = n + ' racks, MA-' + letter(first) + '..MA-' + letter(last);
          const layout = surround.deriveSurroundLayout(shown, undefined, { anchors: a });
          const expected = a.extractionCorridors.filter((c) => c.corridorIndex >= first && c.corridorIndex < last).map((c) => c.corridorId);
          assert.deepEqual(layout.rackStrips.map((r) => r.corridorId), expected, tag + ': one strip per corridor between displayed racks');
          const gateShown = expected.includes(gate.corridorId);
          assert.equal(layout.rackStrips.filter((r) => r.entrance).length, gateShown ? 1 : 0, tag + ': the gateway strip is marked when shown');
          assert.equal(Boolean(layout.trackRuts), gateShown, tag + ': track ruts run onto the gateway strip only when it is shown');
          if (gateShown) assert.equal(layout.trackRuts.runsOnto, gate.corridorId, tag + ': ruts run onto ' + gate.corridorId);
        }
      }
      // The whole woodland (what a widened visibleLaneIds will send): N - 1 strips in ONE built mesh, the outer boundary as
      // footprint, and the gate, track and ruts on Core's gateway corridor.
      const layout = surround.deriveSurroundLayout(all, undefined, { anchors: a });
      assert.equal(layout.anchors && layout.anchors.footprint, 'engine outer boundary', n + ' racks: footprint is the engine outer boundary');
      const layer = surround.buildSurroundLayer(layout, assets, { baseHeightAt: () => 0 });
      try {
        const s = layer.summary.rackStrips;
        assert.ok(s && s.drawn && s.strips === n - 1, n + ' racks: N - 1 strips drawn, got ' + (s && s.strips));
        assert.deepEqual(s.corridors, a.extractionCorridors.map((c) => c.corridorId), n + ' racks: every corridor drawn, west to east');
        assert.equal(s.entranceCorridor, gate.corridorId, n + ' racks: entrance corridor');
        assert.equal(layout.entryGate.xM, gate.centreXM, n + ' racks: gate on the gateway corridor centre line');
      } finally { layer.dispose(); }
    }
  } finally { assets.dispose(); }

  // Source scan: the only corridor filters in surround.js are the validity check and the both-racks-displayed check; the
  // gateway corridor is LOOKED UP (find) for the gate, never used to replace the list; the adapter hands Core's anchors over
  // unchanged; no other view25d module reads the corridor list at all. There is no scene.js in view25d.
  const src = srcOf('map/view25d/surround.js');
  const filters = src.match(/corridors?\.filter\(/g) || [];
  assert.equal(filters.length, 1, 'one corridor filter in surroundOptionsFromAnchors');
  assert.match(src, /const firstId = c => c\.southAreaId \?\? c\.westAreaId;/);
  assert.match(src, /const nextId = c => c\.northAreaId \?\? c\.eastAreaId;/);
  assert.match(src, /corridors: Object\.freeze\(corridors\.filter\(\(c\) => shownIds\.has\(firstId\(c\)\) && shownIds\.has\(nextId\(c\)\)\)\)/);
  assert.match(src, /return list\.filter\(\(c\) => c && Number\.isInteger\(c\.corridorIndex\) && finite\(c\) && c\.eastXM > c\.westXM && c\.northZM > c\.southZM\);/);
  assert.match(src, /const rackStrips = anchored \? anchored\.corridors\.map\(\(c\) => rackStripOf\(c, anchored\.gateCorridor\)\) : \[\];/);
  assert.ok(!/corridors?\s*\[\s*0\s*\]|corridors?\.slice\(|extractionCorridors\s*\[|rackStrips\s*\[\s*0\s*\]\s*\]/.test(src.replace(/surface: strips\[0\]\.surface/, '')),
    'no corridor list is indexed or sliced down');
  assert.match(src, /for \(const strip of strips\) \{/, 'buildRackStrips loops over every strip');
  for (const file of ['adapter.js', 'geometry.js', 'paths-road.js', 'turntable.js', 'competitor-badges.js']) {
    assert.ok(!srcOf('map/view25d/' + file).includes('extractionCorridors'), file + ' never reads the corridor list');
  }
  assert.match(srcOf('map/view25d/adapter.js'), /deriveSurroundLayout\(areas, undefined, anchors \? \{ anchors \} : \{ entrance \}\)/);
  assert.throws(() => srcOf('map/view25d/scene.js'), /ENOENT/, 'no scene.js in view25d');
});

console.log('demo1-builder: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
