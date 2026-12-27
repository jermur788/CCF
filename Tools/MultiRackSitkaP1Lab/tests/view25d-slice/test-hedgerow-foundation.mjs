#!/usr/bin/env node
// U26 — Earth-and-Stone Pass 2. No browser, no GPU.
//  1. Five single-tier Bank/Shrub models with COLOR_0, a 12 cm skirt and three shared maps.
//  2. Materials: exactly two shared materials; foliage alphaTest 0.45 + alphaToCoverage + DoubleSide + COLOR_0, bank opaque
//     single-sided with its normal map + COLOR_0; the 2.5D WebGL context is created antialiased (MSAA).
//  3. Layout (pure): deterministic; perimeter bank passes through every hedgerow standard (trunks on the centre line, trees
//     clear of stones), full_a / full_b on every woodland edge; lane / field banks field_low / gappy; seamless
//     chord joins; end-caps exactly at open run ends; entrance cut with end-caps clear of the access road; nothing within
//     the 1 m stand clearance or on the road.
//  4. Drawing: sibling 'surround-hedgerow-banks', instanced, single tier, nothing beyond the mist cut, shared
//     geometries / materials only, never floats above the drawn ground (flat and sloped), non-pickable, no shadows.
//  5. Disposal and the mounted adapter lifecycle (no draw -> ready -> stand switch -> destroy x2 -> remount), plus payload
//     and texture failures that leave the stand, surround and hedgerow trees untouched.
import { browserPacks, firstDraw, generatedSource } from '../shared/woodland-packs.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { setImmediate as flush } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Box3, Ray, Triangle, DoubleSide, FrontSide, InstancedMesh, Matrix4, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const geometryUrl = pathToFileURL(join(view25d, 'geometry.js')).href;
const surroundUrl = pathToFileURL(join(view25d, 'surround.js')).href;
const adapterUrl = pathToFileURL(join(view25d, 'adapter.js')).href;
const sha = (b) => createHash('sha256').update(b).digest('hex');
const geometryText = generatedSource('geometry.js');
const adapterText = readFileSync(join(view25d, 'adapter.js'), 'utf8');
const texturePins = {
  'hedgebank-bank': '3985a9ddac3806eba25a08a9f7df5b9577e895f7adb747a71a94ff090ba9e209',
  'hedgebank-bank-normal': '161b8c7da388cce9b2ff6ba2b19860b4c776f0addc2ecc3bdcf90f4dded376ba',
  'hedgebank-foliage': '9eeb14cbc37b6191fe2c621eeb41c6bd8b1e7441da83185f5f39254613f68721',
};

const G = await import(geometryUrl);
const S = await import(surroundUrl);
const HB = S.SURROUND_HEDGEBANK;
const { joinBankFaces } = await import(adapterUrl);

// ---- 1. Payload ---------------------------------------------------------------------------------------------------------
const blockOf = (name) => {
  const begin = geometryText.indexOf('// ==== BEGIN GENERATED ' + name + ' PAYLOAD');
  const endMark = '// ==== END GENERATED ' + name + ' PAYLOAD ==== //';
  const end = geometryText.indexOf(endMark, begin) + endMark.length + 1;
  return { begin, end, text: geometryText.slice(begin, end) };
};
const hb = blockOf('HEDGEBANK');
ok(hb.begin > 0 && sha(hb.text) === 'f6ebdc6f2014ec06dddd25367addddb222251fdeab22d401c52a5b148766ebcf',
  'HEDGEBANK matches the locked Earth-and-Stone Pass 2 payload');
ok(blockOf('HEDGEROW').end <= hb.begin && hb.end <= geometryText.indexOf('// ==== BEGIN GENERATED DEADWOOD PAYLOAD') &&
  geometryText.trimEnd().endsWith('// ==== END GENERATED REGEN PAYLOAD ==== //'),
  'HEDGEBANK block sits right after HEDGEROW and before DEADWOOD; REGEN stays last');
assert.equal(sha(Buffer.from(blockOf('HEDGEROW').text, 'utf8')),
  '7d9b7d1a004f5d1bc5c44055e5d831ba1ab02e80f447dd470f4c2417d75bea94', 'Spring Hawthorn pin');
const pins = [['ASSET', 'provenance.json'], ['GROUND', 'ground-provenance.json'], ['PINE', 'pine-provenance.json'], ['TREES', 'trees-provenance.json'],
  ['DEADWOOD', 'deadwood-provenance.json'], ['REGEN', 'regen-provenance.json']];
for (const [name, file] of pins) {
  const p = JSON.parse(readFileSync(join(view25d, 'assets', file), 'utf8'));
  const b = blockOf(name);
  assert.equal(sha(Buffer.from(b.text, 'utf8')), p.output.generatedBlockSha256, name + ' block still matches ' + file);
}
ok(true, 'Spring HEDGEROW matches its separate pin and six blocks match their provenance files');

const EXPECTED = {
  full_a: 6788, full_b: 6585, field_low: 5834, gappy: 5974, endcap: 3323,
};
const payload = G.decodeHedgebankPayload();
const keys = Object.keys(EXPECTED).map((m) => m + ':0').sort();
ok(payload.format === 'ccf-view25d-hedgebank/1' && JSON.stringify(Object.keys(payload.models).sort()) === JSON.stringify(keys) &&
  payload.source.manifestSha256 === 'e82136450227d692a3cc17f23275d6270bd8fbf0761358ea3ee540005bea1010',
  'decoded exactly five single-tier models from the locked workshop');
let maxHalfWidth = 0;
for (const [mod, tris] of Object.entries(EXPECTED)) {
  const m = payload.models[mod + ':0'];
  assert.equal(m.source, 'glb/stone_hedge_' + mod + '.glb');
  assert.equal(m.triangles, tris);
  assert.deepEqual(m.primitives.map(p => p.node), ['Bank', 'Shrub']);
  assert.ok(m.primitives.every(p => p.color.length === p.vertexCount * 3 && p.color.some(c => c < 0.5)), mod + ' COLOR_0 shading');
  assert.ok(m.primitives.some((p) => p.node === 'Bank' && p.texture === 'hedgebank-bank'), mod + ' has a Bank primitive');
  assert.ok(m.primitives.every((p) => (p.node === 'Bank' ? p.texture === 'hedgebank-bank' : p.node === 'Shrub')), mod + ' Bank / Shrub nodes only');
  let yMin = Infinity, xMin = Infinity, xMax = -Infinity;
  for (const p of m.primitives) for (let i = 0; i < p.position.length; i += 3) {
    if (p.node === 'Bank') { yMin = Math.min(yMin, p.position[i + 1]); xMin = Math.min(xMin, p.position[i]); xMax = Math.max(xMax, p.position[i]); }
    const low = mod === 'endcap' ? -HB.capBackM : -3 - HB.overhangM;
    const high = mod === 'endcap' ? HB.endcapLengthM : 3 + HB.overhangM;
    assert.ok(p.position[i] >= low && p.position[i] <= high, mod + ' card overhang');
    maxHalfWidth = Math.max(maxHalfWidth, Math.abs(p.position[i + 2]));
  }
  assert.ok(Math.abs(yMin + 0.12) < 2e-3, mod + ' bank skirt 0.12 m below ground (' + yMin + ')');
  const span = mod === 'endcap' ? [0, 2.5] : [-3, 3];
  assert.ok(Math.abs(xMin - span[0]) < 2e-3 && Math.abs(xMax - span[1]) < 2e-3, mod + ' bank spans ' + span.join('..'));
}
ok(true, 'workshop triangle counts, COLOR_0 tint, Bank + Shrub nodes, 12 cm skirt and module spans');
ok(maxHalfWidth <= HB.planHalfWidthM, `SURROUND_HEDGEBANK.planHalfWidthM (${HB.planHalfWidthM}) covers the decoded half width of every model (${maxHalfWidth.toFixed(4)} m)`);
ok(JSON.stringify(payload.textureKeys) === JSON.stringify(['hedgebank-bank', 'hedgebank-bank-normal', 'hedgebank-foliage']),
  'one shared 1k texture set: bank albedo + bank normal + foliage cutout (foliage normal map not embedded)');
for (const [key, pin] of Object.entries(texturePins)) {
  const re = new RegExp('"' + key + '": \\{ meta: [^\\n]*, uri: \\[\\n([\\s\\S]*?)\\n  \\]\\.join');
  const m = hb.text.match(re);
  assert.ok(m, key + ' uri in block');
  const uri = m[1].split('\n').map((l) => l.trim().replace(/^'|',$/g, '')).join('');
  assert.equal(sha(Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64')), pin, key + ' decodes to the workshop pin');
  assert.equal(geometryText.split(JSON.stringify(key) + ': { meta:').length - 1, 1, key + ' embedded once');
}
ok(true, 'the 3 shared textures are embedded once, byte-identical to every GLB copy, and decode to the workshop SHA-256 pins');
ok(!/https?:\/\//.test(hb.text) && !/hedgebank-foliage-normal/.test(hb.text), 'HEDGEBANK block has no external URL and no foliage normal map');

// ---- 2. Materials and antialiasing ----------------------------------------------------------------------------------------
const prims = G.createSharedPrimitives();
const bank = prims.hedgebank;
ok(bank && bank.ready && bank.state === 'ready', 'Node (no Image): primitives.hedgebank ready immediately');
const mats = new Set(), geos = new Set();
for (const m of Object.values(bank.models)) for (const p of m.primitives) { mats.add(p.material); geos.add(p.geometry); }
const [bankMat, folMat] = ['hedgebank-bank', 'hedgebank-foliage'].map((n) => [...mats].find((m) => m.name === n));
ok(mats.size === 2 && bankMat && folMat, 'every kit primitive uses one of exactly two shared materials (hedgebank-bank, hedgebank-foliage)');
ok(folMat.alphaToCoverage === true && folMat.alphaTest === 0.45 && folMat.transparent === false && folMat.side === DoubleSide && folMat.vertexColors === true &&
  folMat.depthWrite === true,
  'foliage: alphaToCoverage = true, alphaTest 0.45 (GLB MASK cutoff), opaque pass, double-sided, COLOR_0 rim-to-core tint');
ok(bankMat.alphaToCoverage === false && bankMat.alphaTest === 0 && bankMat.transparent === false && bankMat.side === FrontSide && bankMat.vertexColors === true &&
  bankMat.normalScale.x === 1,
  'bank: opaque, single-sided matte Lambert, normal map scale 1 (map / normal attach once decoded), COLOR_0 tint');
ok(bank.resources().geometries.length === geos.size && geos.size === new Set(Object.values(payload.models).flatMap((m) => m.primitives.map((p) => p.geometryKey))).size,
  `geometries de-duplicated by content (${geos.size} unique)`);
ok(/getContext\('webgl2', \{ antialias: true/.test(adapterText) && /new WebGLRenderer\(\{[\s\S]{0,120}antialias: true/.test(adapterText) &&
  /antialias: renderer && typeof renderer\.getContext === 'function'/.test(adapterText),
  '2.5D WebGL2 context and WebGLRenderer are created with antialias: true (MSAA for alpha-to-coverage); diagnostics report it');

// ---- 3. Layout ----------------------------------------------------------------------------------------------------------
const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rect = (id, x0, z0 = 0, side = 40) => ({ areaId: id, extent: { minXM: x0, minZM: z0, sideM: side },
  polygon: P([[x0, z0], [x0 + side, z0], [x0 + side, z0 + side], [x0, z0 + side]]), groundElevations: [], planted: [], items: [] });
const lane = (id, x0, z0, w, l) => ({ areaId: id, extent: { minXM: x0 - 1, minZM: z0 - 1, sideM: Math.max(w, l) + 2 },
  polygon: P([[x0, z0], [x0 + w, z0], [x0 + w, z0 + l], [x0, z0 + l]]), groundElevations: [], planted: [], items: [] });
// The paired Builder captures use a 4 m gateway at the first extraction rack.
const builderAnchors = {
  widthM: 60, lengthM: 80, setbackM: 2,
  outerBoundary: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 80 }, { x: 0, y: 80 }],
  gateway: { rackIndex: 0, corridorIndex: 0, centre: { x: 20, y: 0 }, widthM: 4 },
  rackEnds: [10, 30, 50].map((x, rackIndex) => ({ rackIndex, south: { x, y: 0 }, north: { x, y: 80 } })),
  extractionCorridors: [20, 40].map((x, i) => ({
    corridorIndex: i, corridorId: 'ER-00' + (i + 1), westAreaId: ['MA-A', 'MA-B'][i], eastAreaId: ['MA-B', 'MA-C'][i],
    centreXM: x, westXM: x - 2, eastXM: x + 2, southZM: 0, northZM: 80, widthM: 4,
  })),
};
const FIXTURES = [
  ['two 40 x 40 m racks with entrance', () => [rect('MA-R1', 0), rect('MA-R2', 40)], { rackStart: { xM: 40, zM: 0 }, rackEnd: { xM: 40, zM: 40 } }, true],
  ['16 x 80 m lanes with entrance', () => [lane('MA-L1', 0, 0, 16, 80), lane('MA-L2', 16, 0, 16, 80)], { rackStart: { xM: 16, zM: 80 }, rackEnd: { xM: 16, zM: 0 } }, true],
  // U20's MA-1 plots stacked north-south: east-west rack, L-shaped access road running alongside the west bank (review F1).
  ['MA-1 plots stacked north-south with east-west entrance', () => [rect('MA-A', 0, 0, 40), { ...rect('MA-B', 0, 20, 40) }].map((a, i) => ({ ...a,
    extent: { minXM: 0, minZM: i * 20, sideM: 40 }, polygon: P([[0, i * 20], [40, i * 20], [40, i * 20 + 20], [0, i * 20 + 20]]) })),
  { rackStart: { xM: 0, zM: 20 }, rackEnd: { xM: 40, zM: 20 } }, true],
  // Delta review R1-1: two 40 x 32 m plots west of the origin; a field hedge near the 170 m reach used to join a run that was
  // then skipped as a stub, leaving a flat drawn end.
  ['two 40 x 32 m plots (delta review R1-1)', () => [['MA-W1', -80], ['MA-W2', -40]].map(([id, x0]) => ({ areaId: id,
    extent: { minXM: x0, minZM: 0, sideM: 40 }, polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 32], [x0, 32]]), groundElevations: [], planted: [], items: [] })),
  { rackStart: { xM: -40, zM: 0 }, rackEnd: { xM: -40, zM: 32 } }, true],
  // Delta review 2 R2-2: the reviewer's rotated layout (plots [0,53]x[0,15] + [0,53]x[15,41], rack y = 15, rotated 150 deg and
  // moved by (251, 145)) where an old narrow bend used to split the perimeter. The wider offset now clears it continuously.
  ['rotated 53 x 41 m stand (delta review 2 R2-2)', () => {
    const rot = (pts) => pts.map(([x, z]) => [x * Math.cos(Math.PI * 150 / 180) - z * Math.sin(Math.PI * 150 / 180) + 251, x * Math.sin(Math.PI * 150 / 180) + z * Math.cos(Math.PI * 150 / 180) + 145]);
    return [['MA-X1', [[0, 0], [53, 0], [53, 15], [0, 15]]], ['MA-X2', [[0, 15], [53, 15], [53, 41], [0, 41]]]]
      .map(([id, pts]) => ({ areaId: id, polygon: P(rot(pts)), groundElevations: [], planted: [], items: [] }));
  }, (() => {
    const c = Math.cos(Math.PI * 150 / 180), sn = Math.sin(Math.PI * 150 / 180);
    return { rackStart: { xM: -15 * sn + 251, zM: 15 * c + 145 }, rackEnd: { xM: 53 * c - 15 * sn + 251, zM: 53 * sn + 15 * c + 145 } };
  })(), false],
  ['three 20 x 48 m lanes', () => [lane('MA-M1', 0, 0, 20, 48), lane('MA-M2', 20, 0, 20, 48), lane('MA-M3', 40, 0, 20, 48)], null, true],
  ['pentagon', () => [{ areaId: 'MA-P', extent: { minXM: 0, minZM: 0, sideM: 45 }, polygon: P([[0, 0], [40, 0], [40, 30], [20, 45], [0, 30]]), groundElevations: [], planted: [], items: [] }], null, false],
  ['irregular stand', () => [lane('MA-I1', 0, 0, 16, 80), lane('MA-I2', 16, 0, 16, 56),
    { areaId: 'MA-I3', extent: { minXM: -1, minZM: -1, sideM: 66 }, polygon: P([[32, 0], [52, 0], [60, 40], [32, 64]]), groundElevations: [], planted: [], items: [] }], null, false],
  ['Builder 60 x 80 m', () => ['MA-A', 'MA-B', 'MA-C'].map((id, i) => lane(id, i * 20, 0, 20, 80)),
    null, true, builderAnchors],
];
const lateral = (m, x, z) => {
  const rx = x - m.xM, rz = z - m.zM, along = rx * m.dirX + rz * m.dirZ, across = -rx * m.dirZ + rz * m.dirX;
  const a0 = m.module === 'endcap' ? 0 : -3 * m.sx, a1 = m.module === 'endcap' ? 2.5 * m.sx : 3 * m.sx;
  return along >= a0 - 0.01 && along <= a1 + 0.01 ? Math.abs(across) : Infinity;
};
// Distance across a module's centre line for a point on its earth bank band (6 m modules full length; end-caps only along
// their full-width first capFullWidthM, not the tapered nose); Infinity elsewhere. Fillers never count.
const bankLanding = (m, x, z) => {
  if (m.filler) return Infinity;
  const rx = x - m.xM, rz = z - m.zM, along = rx * m.dirX + rz * m.dirZ, across = -rx * m.dirZ + rz * m.dirX;
  const a0 = m.module === 'endcap' ? 0 : -3 * m.sx, a1 = m.module === 'endcap' ? HB.capFullWidthM * m.sx : 3 * m.sx;
  return along >= a0 - 0.01 && along <= a1 + 0.01 ? Math.abs(across) : Infinity;
};
const ends = (m) => (m.module === 'endcap'
  ? [[m.xM, m.zM], [m.xM + m.dirX * 2.5 * m.sx, m.zM + m.dirZ * 2.5 * m.sx]]
  : [[m.xM - m.dirX * 3 * m.sx, m.zM - m.dirZ * 3 * m.sx], [m.xM + m.dirX * 3 * m.sx, m.zM + m.dirZ * 3 * m.sx]]);
const roadDist = (road, x, z) => Math.min(...road.line.slice(1).map((b, i) => {
  const a = road.line[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
  return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
}));
const layouts = [];
for (const [name, make, entrance, rectangular, anchors] of FIXTURES) {
  const opts = anchors ? { anchors } : entrance ? { entrance } : {};
  const L = S.deriveSurroundLayout(make(), undefined, opts);
  const again = S.deriveSurroundLayout(make(), undefined, opts);
  layouts.push([name, L, entrance]);
  const plan = L.hedgerowBanks;
  ok(plan && JSON.stringify(plan) === JSON.stringify(again.hedgerowBanks) && plan.modules.length > 300,
    `${name}: bank plan deterministic (${plan.modules.length} modules, ${plan.runs.length} runs, ${plan.summary.lengthM} m)`);
  // Single tier throughout.
  const triangles = plan.modules.reduce((total, m) => total + EXPECTED[m.module], 0);
  ok(triangles <= 3_200_000, `${name}: ${triangles} planned bank triangles within the 3.2M budget`);
  // Every junction end runs into another planned (= drawn) bank: within planHalfWidthM of a non-filler module of another run.
  const landsOn = (runId, x, z) => plan.modules.some((m) => m.run !== runId && bankLanding(m, x, z) <= HB.bankBuryM + 1e-6);
  const junctionEnds = plan.runs.flatMap((r) => (r.closed ? [] : [0, 1].filter((e) => r.ends[e] === 'junction').map((e) => [r, r.line[e === 0 ? 0 : r.line.length - 1]])));
  ok(junctionEnds.length > 10 && junctionEnds.every(([r, [x, z]]) => landsOn(r.id, x, z)),
    `${name}: all ${junctionEnds.length} hedge-junction ends land on another drawn EARTH bank (within ${HB.bankBuryM} m of its centre line, never a tapered nose; ${plan.summary.junctionsSnapped} snapped, ${plan.summary.junctionsCapped} capped)`);
  if (name.includes('R2-2')) {
    ok(plan.summary.splitRuns === 0 && plan.summary.droppedModules === 0 &&
      plan.modules.filter(m => m.group === 'perimeter' && m.cap).length === 2,
      `${name}: the perimeter stays continuous except at the two entrance caps (${plan.summary.splitRuns} split, 0 dropped)`);
  }
  ok(plan.summary.droppedModules === 0 && plan.modules.every((m) => m.distM <= HB.reachM) && plan.runs.every((r) => r.line.every(([x, z]) => S.distanceOutsideFootprint(L.footprint, x, z) <= HB.reachM + 0.01)),
    `${name}: no planned module is ever dropped (0; ${plan.summary.trimmedRuns} runs shortened to keep their end-caps) and the plan stops at the ${HB.reachM} m reach`);
  const fp = L.footprint;
  const mods = plan.modules;
  // Every standard's trunk on a bank centre line (not moved: the standards are the layout's own records).
  const stds = L.trees.filter((t) => t.kind === 'standard');
  const worstStd = Math.max(...stds.map((t) => Math.min(...mods.filter((m) => !m.filler && m.group === 'perimeter').map((m) => lateral(m, t.xM, t.zM)))));
  ok(stds.length > 5 && worstStd <= 1e-4,
    `${name}: all ${stds.length} hedgerow standards (hawthorn / oak / beech) stand exactly on the perimeter bank centre line (worst ${worstStd.toExponential(1)} m)`);
  const s = plan.summary;
  ok(s.boundaryTreesOnBank === s.boundaryTrees && s.worstTrunkOffsetM <= HB.sproutBandM,
    `${name}: ${s.boundaryTreesOnBank}/${s.boundaryTrees} boundary trees sprout from a bank (trunk within ${s.worstTrunkOffsetM} m of the centre line, limit ${HB.sproutBandM} m)`);
  const spring = L.trees.filter(t => t.model.startsWith('hawthorn-'));
  for (const t of spring) {
    const spec = S.SURROUND_HEDGEROW_MODELS[t.model];
    const radius = spec.crownEnvelopeM * t.h / spec.refHeightM;
    assert.ok(t.h >= 4.5 && t.h <= 6.5);
    assert.ok(S.distanceOutsideFootprint(fp, t.xM, t.zM) - radius >= S.SURROUND_DIMENSIONS.innerClearanceM);
    if (L.accessRoad) assert.ok(roadDist(L.accessRoad, t.xM, t.zM) >= L.accessRoad.widthM / 2 + radius);
  }
  ok(new Set(spring.map(t => t.model)).size === 3, name + ': Spring crowns clear the racks and access road');
  // The closest non-copse Hawthorn in these fixtures is 1.72 m from its neighbour.
  // Check final positions after sliding stems away from the bank stones.
  for (const t of spring.filter(t => t.kind !== 'copse')) {
    assert.ok(L.trees.every(u => t === u || Math.hypot(u.xM - t.xM, u.zM - t.zM) >= 1.7), name + ' stem spacing');
  }
  if (anchors) {
    ok(L.accessRoad.widthM === 4 && L.rackStrips.length === 2 && s.boundaryTreesOnBank === 58 &&
      s.worstTrunkOffsetM === 0 && spring.length === 52, 'Builder gateway and Spring tree placements match the captured layout');
  }
  // Clearance and road.
  let worstClear = Infinity, worstRoad = Infinity;
  for (const m of mods) for (const [x, z] of S.hedgebankPlanCorners(m)) {
    worstClear = Math.min(worstClear, S.distanceOutsideFootprint(fp, x, z));
    if (L.accessRoad) worstRoad = Math.min(worstRoad, roadDist(L.accessRoad, x, z));
  }
  ok(worstClear >= S.SURROUND_DIMENSIONS.innerClearanceM - 1e-9 && (!L.accessRoad || worstRoad >= L.accessRoad.widthM / 2),
    `${name}: no bank (plan + card overhang) within ${S.SURROUND_DIMENSIONS.innerClearanceM} m of the racks (closest ${worstClear.toFixed(3)} m)` +
    (L.accessRoad ? ` or on the access road (closest ${worstRoad.toFixed(3)} m from its centre line)` : ''));
  // Module kinds per group.
  const nonCap = mods.filter((m) => m.module !== 'endcap');
  ok(nonCap.filter((m) => m.group !== 'perimeter').every((m) => m.module === 'field_low' || m.module === 'gappy') &&
    nonCap.filter((m) => m.group === 'perimeter').every((m) => ['full_a', 'full_b'].includes(m.module)),
    `${name}: lane / field banks are field_low (+ gappy); perimeter uses full_a / full_b`);
  if (rectangular) {
    const south = nonCap.filter((m) => m.group === 'perimeter' && m.zM < fp.minZM - 1 && m.xM > fp.minXM && m.xM < fp.maxXM);
    const nonSouth = nonCap.filter((m) => m.group === 'perimeter' && !m.filler && (m.zM > fp.maxZM + 1 || m.xM > fp.maxXM + 1 || m.xM < fp.minXM - 1) && m.zM > fp.minZM + 6);
    ok(south.length > 3 && south.every((m) => ['full_a', 'full_b'].includes(m.module)) && nonSouth.length > 10 &&
      nonSouth.every((m) => ['full_a', 'full_b'].includes(m.module)) && nonSouth.some((m) => m.module === 'full_a') && nonSouth.some((m) => m.module === 'full_b'),
      `${name}: full-height south side (${south.length} modules), north / east / west (beyond the south corners) full height (${nonSouth.length} full_a / full_b)`);
  }
  const gappy = nonCap.filter((m) => m.module === 'gappy').length;
  ok(gappy > 0 && gappy < 0.25 * nonCap.length && nonCap.some((m) => m.flip) && nonCap.some((m) => !m.flip),
    `${name}: occasional gappy stretches (${gappy} of ${nonCap.length}) and deterministic 180-degree flips`);
  ok(mods.every((m) => m.sx >= 0.2 - 1e-9 && m.sx <= (m.module === 'endcap' ? HB.capMaxScale : HB.maxScale) + 1e-9 && Number.isFinite(m.yaw) &&
    Math.abs(Math.hypot(m.dirX, m.dirZ) - 1) < 1e-9),
    `${name}: length scale 0.2..${HB.maxScale} for 6 m modules (below ${HB.minScale} only for corner chords, short spans and the piece next to a snapped junction) and <= ${HB.capMaxScale} for end-caps`);
  // Seamless joins: every 6 m module end meets another module end exactly (run ends meet an end-cap origin or a junction).
  const byRun = new Map();
  for (const m of mods) { if (!byRun.has(m.run)) byRun.set(m.run, []); byRun.get(m.run).push(m); }
  let unmatched = 0, capsAtEnds = 0, capsExpected = 0, worstNose = 0;
  for (const run of plan.runs) {
    const list = (byRun.get(run.id) || []).filter((m) => !m.filler);
    const pts = list.flatMap((m) => (m.module === 'endcap' ? [ends(m)[0]] : ends(m)));
    const runEnds = run.closed ? [] : [run.line[0], run.line[run.line.length - 1]];
    for (const m of list.filter((x) => x.module !== 'endcap')) for (const e of ends(m)) {
      const others = pts.filter((q) => Math.hypot(q[0] - e[0], q[1] - e[1]) < 1e-6).length;
      if (others < 2 && !runEnds.some((q) => Math.hypot(q[0] - e[0], q[1] - e[1]) < 0.01)) unmatched += 1;
    }
    run.ends.forEach((kind, i) => {
      if (kind !== 'cap') return;
      capsExpected += 1;
      const cap = list.find((m) => m.module === 'endcap' && m.cap === (i === 0 ? 'start' : 'end'));
      if (!cap) return;
      capsAtEnds += 1;
      const nose = ends(cap)[1];
      worstNose = Math.max(worstNose, Math.hypot(nose[0] - runEnds[i][0], nose[1] - runEnds[i][1]));
    });
  }
  const caps = mods.filter((m) => m.module === 'endcap').length;
  ok(unmatched === 0, `${name}: every module joint is seamless (chord ends coincide; 0 unmatched ends)`);
  ok(capsExpected > 0 && capsAtEnds === capsExpected && caps === capsExpected && worstNose < 0.3,
    `${name}: ${caps} end-caps, exactly one at each open (non-junction) run end, nose on the run end (worst ${worstNose.toFixed(3)} m)`);
  if (entrance || anchors) {
    const road = L.accessRoad;
    const perim = plan.runs.filter((r) => r.group === 'perimeter');
    const entranceCaps = mods.filter((m) => m.module === 'endcap' && m.group === 'perimeter' && roadDist(road, ...ends(m)[1]) < 6);
    const noses = entranceCaps.map((m) => ends(m)[1]);
    const noseRoad = noses.map(([x, z]) => roadDist(road, x, z));
    const axisSide = noses.map(([x, z]) => Math.sign((x - road.line[road.line.length - 1][0]) * (road.line[road.line.length - 1][1] - road.line[road.line.length - 2][1]) -
      (z - road.line[road.line.length - 1][1]) * (road.line[road.line.length - 1][0] - road.line[road.line.length - 2][0])));
    ok(perim.every((r) => !r.closed) && perim.every((r) => r.ends.every((e) => e === 'cap')) && entranceCaps.length === 2 &&
      noseRoad.every((d) => d >= HB.roadCutHalfM - 0.02) && (name.includes('east-west') || name.includes('rotated') || noseRoad.every((d) => Math.abs(d - HB.roadCutHalfM) < 0.02)) &&
      Math.hypot(noses[0][0] - noses[1][0], noses[0][1] - noses[1][1]) >= 2 * HB.roadCutHalfM - 0.05 && new Set(axisSide).size === 2,
      `${name}: perimeter bank cut at the woodland entrance and closed by two end-caps ${noseRoad.map((d) => d.toFixed(2)).join(' / ')} m from the road centre line (never blocking the rack entrance)`);
  } else {
    ok(plan.runs.filter((r) => r.group === 'perimeter').every((r) => r.closed) && plan.runs.filter((r) => r.closed).length === L.perimeter.loops,
      `${name}: no entrance, so the perimeter bank is one continuous closed loop per stand outline (${L.perimeter.loops})`);
  }
  ok(!JSON.stringify(plan).match(/volume|basal|revenue|yield|cost|price|speciesId|dbh/i) && L.trees.every((t) => !('hedgebank' in t)),
    `${name}: plan is scenery data only (no forestry / money fields; tree records untouched)`);
}

// ---- 4. Drawing ---------------------------------------------------------------------------------------------------------
const sAssets = S.createSurroundAssets();
// A cut near the reach can leave a planned centre just beyond it. The single-tier kit
// must still draw it, without shifting the joint records of later instances in its batch.
{
  const layout = layouts[0][1];
  const modules = layout.hedgerowBanks.modules.slice();
  modules[0] = { ...modules[0], distM: HB.reachM + 0.001 };
  const plan = { ...layout.hedgerowBanks, modules };
  const layer = G.buildHedgerowBankLayer({ ...layout, hedgerowBanks: plan }, () => 0, bank, S.BANK_DRAW_OPTIONS);
  ok(layer.summary.lodCounts[0] === modules.length, 'a centre beyond the cut still uses LOD0 without dropping a planned instance');
  joinBankFaces(layer, plan);
  assert.throws(() => joinBankFaces(layer, { modules: modules.slice(1) }), /Incomplete hedgerow bank placement/);
  const mismatch = modules.slice();
  mismatch[0] = { ...modules[0], module: 'unknown' };
  assert.throws(() => joinBankFaces(layer, { modules: mismatch }), /instance count mismatch/);
  layer.dispose();
}
// Test the drawn stem against the stone faces, including the shader's bend correction.
// Earth is intentionally penetrated. The stone islands occupy the high-V band of the locked atlas.
function crosses(a, b) {
  const ray = new Ray(), hit = new Vector3();
  for (const [v, w] of [[a.a, a.b], [a.b, a.c], [a.c, a.a]]) {
    ray.origin.copy(v);
    ray.direction.subVectors(w, v).normalize();
    if (ray.intersectTriangle(b.a, b.b, b.c, false, hit) && v.distanceToSquared(hit) <= v.distanceToSquared(w)) return true;
  }
  return false;
}

function checkSpringStems(layout, groundAt, meshes) {
  const trees = G.buildHedgerowTreesLayer(layout, groundAt, prims.hedgerow);
  const stems = [];
  const matrix = new Matrix4();
  for (const mesh of trees.rootGroup.children) {
    if (mesh.userData.species !== 'hawthorn' || mesh.userData.node !== 'Trunk') continue;
    const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const origin = new Vector3().setFromMatrixPosition(matrix);
      const faces = [], bounds = new Box3();
      const vertices = Array.from({ length: pos.count }, (_, k) => new Vector3().fromBufferAttribute(pos, k).applyMatrix4(matrix));
      for (let k = 0; k < index.count; k += 3) {
        const points = [vertices[index.getX(k)], vertices[index.getX(k + 1)], vertices[index.getX(k + 2)]];
        if (points.every(v => v.y > origin.y + 1.8)) continue;
        const box = new Box3().setFromPoints(points);
        bounds.union(box);
        faces.push({ box, triangle: new Triangle(...points) });
      }
      stems.push({ origin, bounds, faces, model: mesh.userData.model });
    }
  }
  let checks = 0;
  const stone = new Triangle(), shift = new Vector3();
  for (const mesh of meshes) {
    if (mesh.userData.node !== 'Bank') continue;
    const { index, attributes: a } = mesh.geometry;
    const stones = [];
    for (let k = 0; k < index.count; k += 3) {
      const ids = [index.getX(k), index.getX(k + 1), index.getX(k + 2)];
      if (ids.every(id => a.uv.getY(id) >= 0.69)) stones.push(ids);
    }
    assert.ok(stones.length > 0);
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const nearby = stems.filter(s => Math.hypot(s.origin.x - matrix.elements[12], s.origin.z - matrix.elements[14]) <= 6);
      if (!nearby.length) continue;
      const start = new Vector3().fromBufferAttribute(a.bankStart, i);
      const end = new Vector3().fromBufferAttribute(a.bankEnd, i);
      const vertex = (v, k) => {
        shift.lerpVectors(start, end, a.bankFraction.getX(k));
        v.fromBufferAttribute(a.position, k).addScaledVector(shift, a.position.getZ(k)).applyMatrix4(matrix);
      };
      for (const [j, k, l] of stones) {
        vertex(stone.a, j);
        vertex(stone.b, k);
        vertex(stone.c, l);
        for (const stem of nearby) {
          checks++;
          if (!stem.bounds.intersectsTriangle(stone)) continue;
          const hit = stem.faces.some(({ box, triangle }) => box.intersectsTriangle(stone) &&
            (crosses(triangle, stone) || crosses(stone, triangle)));
          assert.ok(!hit, stem.model + ' intersects ' + mesh.userData.module + ' stone at ' + stem.origin.toArray());
        }
      }
    }
  }
  trees.dispose();
  assert.ok(checks > 1000 && new Set(stems.map(s => s.model)).size === 3);
  return checks;
}

// The first five fixtures also exercise the bank's full ground-contact and disposal contract.
const perLayer = [];
const groundFixtures = layouts.slice(0, 5);
for (const [name, L] of layouts.slice(groundFixtures.length)) {
  for (const baseHeightAt of [() => 0, (x, z) => 10 + 0.15 * x + 0.05 * z]) {
    const surround = S.buildSurroundLayer(L, sAssets, { baseHeightAt });
    const layer = G.buildHedgerowBankLayer(L, surround.groundAt, bank, S.BANK_DRAW_OPTIONS);
    joinBankFaces(layer, L.hedgerowBanks);
    const checked = checkSpringStems(L, surround.groundAt, layer.rootGroup.children);
    ok(checked > 0, name + ': ' + checked + ' Spring stem / stone checks clear');
    layer.dispose();
    surround.dispose();
  }
}
for (const [name, L] of groundFixtures) {
  for (const [slope, base] of [['flat', () => 0], ['sloped', (x, z) => 10 + 0.15 * x + 0.05 * z]]) {
    const sLayer = S.buildSurroundLayer(L, sAssets, { baseHeightAt: base });
    const layer = G.buildHedgerowBankLayer(L, sLayer.groundAt, bank, S.BANK_DRAW_OPTIONS);
    joinBankFaces(layer, L.hedgerowBanks);
    const sm = layer.summary;
    const meshes = layer.resources().instancedMeshes;
    ok(layer.rootGroup.name === 'surround-hedgerow-banks' && sm.drawn && sm.simulatedTrees === 0 && sm.alphaToCoverage === true &&
      meshes.length === sm.drawCalls && sm.drawCalls <= 10 && meshes.every((m) => m.isInstancedMesh),
      `${name} (${slope}): ${sm.modules} modules in ${sm.drawCalls} instanced draw calls, ${sm.triangles} triangles`);
    const checked = checkSpringStems(L, sLayer.groundAt, meshes);
    ok(checked > 0, name + ' (' + slope + '): ' + checked + ' Spring stem / stone checks clear');
    const want = { 0: L.hedgerowBanks.modules.length, 1: 0, 2: 0 };
    const triSum = meshes.reduce((t, m) => t + (m.geometry.index.count / 3) * m.count, 0);
    ok(JSON.stringify(want) === JSON.stringify(sm.lodCounts) && sm.culledByOption === 0 && sm.modules === L.hedgerowBanks.modules.length && triSum === sm.triangles &&
      triSum === L.hedgerowBanks.modules.reduce((total, m) => total + EXPECTED[m.module], 0),
      `${name} (${slope}): all ${sm.modules} modules drawn at full quality through the ${sm.reachM} m reach`);
    // Rendered-subset joints (review F2 + F3): rebuild the instance order (buckets sorted by 'module:lod', plan order inside)
    // and check, in SCENE coordinates, that both drawn modules at every shared joint put their centre-line end at the same
    // 3D point, and that no drawn 6 m module end is left exposed (only end-cap noses and hedge-junction ends may be open).
    {
      const recBy = new Map();
      for (const m of L.hedgerowBanks.modules) {
        const key = m.module + ':0';
        if (!recBy.has(key)) recBy.set(key, []);
        recBy.get(key).push(m);
      }
      const mat = new Matrix4(), v = new Vector3(), at = new Map();
      let mapped = 0, orderOk = true;
      for (const mesh of meshes.filter((x) => x.userData.node === 'Bank')) {
        const recs = recBy.get(mesh.userData.module + ':' + mesh.userData.lod) || [];
        for (let i = 0; i < mesh.count; i++) {
          const r = recs[i];
          mesh.getMatrixAt(i, mat);
          v.set(0, 0, 0).applyMatrix4(mat);
          if (!r || Math.abs(v.x - r.xM) > 2e-3 || Math.abs(-v.z - r.zM) > 2e-3) { orderOk = false; continue; } // float32 instance storage
          const cap = r.module === 'endcap';
          (r.joints || []).forEach((j, side) => {
            const lx = cap ? (side === 0 ? 0 : 2.5) : (side === 0 ? -3 : 3);
            // Apply the actual per-instance profile corrections at the widest skirt vertex.
            const geo = mesh.geometry, pos = geo.getAttribute('position');
            const start = new Vector3().fromBufferAttribute(geo.attributes.bankStart, i);
            const end = new Vector3().fromBufferAttribute(geo.attributes.bankEnd, i);
            const pts = [null, v.set(lx, 0, 0).applyMatrix4(mat).toArray(), null];
            for (let k = 0; k < pos.count; k++) {
              if (Math.abs(pos.getX(k) - lx) > 1e-4 || Math.abs(pos.getY(k) + 0.12) > 1e-4) continue;
              v.fromBufferAttribute(pos, k);
              const shift = start.clone().lerp(end, geo.attributes.bankFraction.getX(k));
              v.addScaledVector(shift, pos.getZ(k));
              pts[pos.getZ(k) < 0 ? 0 : 2] = v.applyMatrix4(mat).toArray();
            }
            if (j) assert.ok(pts[0] && pts[2], 'both edges of shared skirt present');
            const key = j || ('open:' + r.run + ':' + (cap ? (side === 0 ? 'origin' : 'nose') : side) + ':' + pts[1][0].toFixed(3) + ',' + pts[1][2].toFixed(3));
            if (!at.has(key)) at.set(key, []);
            at.get(key).push({ r, side, cap, pts, shared: Boolean(j) });
          });
          mapped += 1;
        }
      }
      let worstCentre = 0, worstFoot = 0, exposed = 0, sharedJoints = 0;
      const runById = new Map(L.hedgerowBanks.runs.map((r) => [r.id, r]));
      const nearRunEnd = (run, x, zM, kind) => !run.closed && [0, 1].some((e) => run.ends[e] === kind &&
        Math.hypot(run.line[e === 0 ? 0 : run.line.length - 1][0] - x, run.line[e === 0 ? 0 : run.line.length - 1][1] - zM) < 0.05);
      for (const [key, list] of at) {
        if (list[0].shared && list.length >= 2) {
          sharedJoints += 1;
          for (const q of list.slice(1)) {
            worstCentre = Math.max(worstCentre, Math.hypot(q.pts[1][0] - list[0].pts[1][0], q.pts[1][1] - list[0].pts[1][1], q.pts[1][2] - list[0].pts[1][2]));
            // Both edges must coincide on bends and straight joints, including 180-degree flips.
            for (const f of [q.pts[0], q.pts[2]]) {
              const gap = Math.min(...[list[0].pts[0], list[0].pts[2]].map(g => Math.hypot(f[0] - g[0], f[1] - g[1], f[2] - g[2])));
              worstFoot = Math.max(worstFoot, gap);
            }
          }
          continue;
        }
        for (const e of list) {
          if (e.r.filler || (e.cap && e.side === 1)) continue; // fillers overlap a joint; an end-cap's nose is its rounded end
          const p = e.pts[1], run = runById.get(e.r.run);
          const intoBank = L.hedgerowBanks.modules.some((m) => m.run !== e.r.run && bankLanding(m, p[0], -p[2]) <= HB.bankBuryM + 0.01);
          if ((nearRunEnd(run, p[0], -p[2], 'junction') && intoBank) || (e.cap && e.side === 0 && !e.shared && intoBank)) continue; // buried in a neighbouring drawn bank
          exposed += 1;
        }
        void key;
      }
      ok(orderOk && mapped === sm.modules && sharedJoints > 100 && worstCentre <= 1e-4 && exposed === 0 && worstFoot <= 0.001,
        `${name} (${slope}): ${sharedJoints} drawn joints meet exactly in 3D (centre-line gap ${worstCentre.toExponential(1)} m, worst skirt seam including bends ${worstFoot.toExponential(1)} m); 0 exposed module ends`);
    }
    const sharedGeos = new Set(bank.resources().geometries), sharedMats = new Set(bank.resources().materials);
    ok(meshes.every((m) => sharedGeos.has(m.geometry) && sharedMats.has(m.material)) && layer.resources().geometries.length === 0 &&
      layer.resources().materials.length === 0 && layer.resources().textures.length === 0,
      `${name} (${slope}): every instanced mesh reuses the shared kit geometries and the two shared materials (no per-layer copies)`);
    // Ground contact: transform each module's bank-foot sample points with its instance matrix; none may float.
    let worstFloat = -Infinity, worstBury = 0, worstOriginGap = 0, n = 0;
    const mat = new Matrix4(), v = new Vector3();
    for (const mesh of meshes.filter((m) => m.userData.node === 'Bank')) {
      const cap = mesh.userData.module === 'endcap';
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, mat);
        for (const x of cap ? [0, 0.625, 1.25, 1.875, 2.5] : [-3, -1.5, 0, 1.5, 3]) for (const z of [-0.9, 0, 0.9]) {
          v.set(x, 0, z).applyMatrix4(mat);
          const d = v.y - sLayer.groundAt(v.x, -v.z);
          worstFloat = Math.max(worstFloat, d);
          worstBury = Math.max(worstBury, -d);
          n += 1;
        }
        v.set(0, 0, 0).applyMatrix4(mat);
        worstOriginGap = Math.max(worstOriginGap, v.y - sLayer.groundAt(v.x, -v.z));
      }
    }
    ok(n > 1000 && worstFloat <= 1e-4 && worstOriginGap <= 1e-4 && worstBury <= 0.35,
      `${name} (${slope}): ${n} bank-foot samples never float above the drawn ground (max ${worstFloat.toExponential(1)} m) and sink at most ${worstBury.toFixed(3)} m`);
    // Flags, picking, shadows.
    const objs = [];
    layer.rootGroup.traverse((o) => objs.push(o));
    ok(objs.every((o) => o.userData && o.userData.presentationOnly === true && o.userData.displayOnly === true && o.userData.pickable === false &&
      o.userData.role === 'surround' && o.castShadow === false),
      `${name} (${slope}): every bank object presentationOnly / displayOnly / non-pickable / castShadow false (${objs.length} objects)`);
    if (slope === 'flat') {
      layer.rootGroup.updateMatrixWorld(true);
      const m0 = L.hedgerowBanks.modules.find((m) => m.group === 'perimeter' && m.module !== 'endcap');
      const rc = new Raycaster(new Vector3(m0.xM, 50, -m0.zM), new Vector3(0, -1, 0));
      const stock = [];
      layer.rootGroup.traverse((o) => { if (o.isInstancedMesh) InstancedMesh.prototype.raycast.call(o, rc, stock); });
      ok(stock.length > 0 && rc.intersectObject(layer.rootGroup, true).length === 0,
        `${name}: banks are never raycast targets (vertical ray through a perimeter module: ${stock.length} geometric hits, 0 reported)`);
    }
    perLayer.push(layer, sLayer);
  }
}
{
  const empty = G.buildHedgerowBankLayer({ available: false }, () => 0, bank);
  ok(!empty.summary.drawn && empty.resources().instancedMeshes.length === 0, 'no layout -> empty bank group, nothing drawn');
  const pending = G.buildHedgerowBankLayer(layouts[0][1], () => 0, { ready: false });
  ok(!pending.summary.drawn && pending.summary.fallback, 'banks not ready -> nothing drawn (no placeholder)');
}

// ---- 5. Disposal --------------------------------------------------------------------------------------------------------
const counts = new Map();
const watch = (o) => { if (!o || counts.has(o)) return; counts.set(o, 0); o.addEventListener('dispose', () => counts.set(o, counts.get(o) + 1)); };
const layerMeshes = perLayer.filter((l) => l.rootGroup.name === 'surround-hedgerow-banks').flatMap((l) => l.resources().instancedMeshes);
const sharedRes = [...bank.resources().geometries, ...bank.resources().materials];
[...layerMeshes, ...sharedRes].forEach(watch);
for (const l of perLayer) { l.dispose(); l.dispose(); }
ok(layerMeshes.length > 0 && layerMeshes.every((m) => counts.get(m) === 1) && sharedRes.every((o) => counts.get(o) === 0),
  `rebuilds: ${layerMeshes.length} per-layer instanced meshes disposed exactly once; ${sharedRes.length} shared kit geometries / materials untouched`);
prims.dispose();
prims.dispose();
ok(sharedRes.every((o) => counts.get(o) === 1) && bank.disposed, `unmount: all ${sharedRes.length} shared kit geometries / materials disposed exactly once`);
sAssets.dispose();

// ---- 6. Mounted adapter lifecycle ----------------------------------------------------------------------------------------
let lastScene = null;
class FakeRenderer {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setPixelRatio() {} setClearColor() {} dispose() {} forceContextLoss() {}
  render(scene) { scene.updateMatrixWorld(true); lastScene = scene; }
}
globalThis.__HedgebankFakeRenderer = FakeRenderer;
const hook = registerHooks({
  load(url, context, next) {
    if (url.split('?')[0].endsWith('/view25d/geometry.js') && new URL(url).search) {
      const src = readFileSync(fileURLToPath(url), 'utf8');
      return { format: 'module', shortCircuit: true, source: src.replace("from './paths-road.js';", 'from ' + JSON.stringify('./paths-road.js' + new URL(url).search) + ';') };
    }
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const src = readFileSync(fileURLToPath(url), 'utf8');
    return {
      format: 'module', shortCircuit: true,
      source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__HedgebankFakeRenderer(')
        .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
    };
  },
});
const noop = () => {};
const box = { left: 0, top: 0, width: 800, height: 600 };
const evt = { addEventListener: noop, removeEventListener: noop };
const element = () => ({
  ...evt, style: {}, classList: { toggle: noop, remove: noop, add: noop }, setAttribute: noop, replaceChildren: noop,
  appendChild: noop, remove: noop, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => box,
  getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => o[k] ?? noop }),
  getRootNode: () => globalThis.document, ownerDocument: globalThis.document,
});
globalThis.window = { ...evt, devicePixelRatio: 1 };
globalThis.document = { ...evt, createElement: element, getElementById: () => null };
globalThis.getComputedStyle = (x) => x.style;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = noop;
const treeItem = (id, x, z) => ({ treeId: id, speciesId: 'sitka-spruce', status: 'Living', u: x, v: 40 - z, xM: x, zM: z, elevationM: 0, dbhCm: 30, heightM: 18, crownBaseM: 9, radiusM: 2.5, isCrop: false });
const standA = [{ ...rect('MA-R1', 0), items: [treeItem('MA-R1-0001', 20, 20)] }, { ...rect('MA-R2', 40), items: [treeItem('MA-R2-0001', 60, 20)] }];
const standB = [{ ...rect('MA-S1', 300, 100, 60), items: [treeItem('MA-S1-0001', 330, 130)] }];
const frameOf = (areas, rev) => ({ areaId: areas[0].areaId, sceneRevision: rev, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: areas });
const bankUriLens = new Set(Object.values(payload.textureMeta).map((t) => t.uriBytes));
const reachable = (group) => {
  const geometries = new Set(), materials = new Set(), textures = new Set(), instanced = new Set();
  group.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    for (const m of [].concat(o.material || [])) { materials.add(m); for (const val of Object.values(m)) if (val && val.isTexture) textures.add(val); }
    if (o.isInstancedMesh) instanced.add(o);
  });
  return { geometries, materials, textures, instanced };
};
const child = (name) => lastScene && lastScene.children.find((o) => o.name === name);

{
  const parked = [];
  globalThis.Image = class {
    constructor() { this.onload = null; this.onerror = null; this.width = 1024; this.height = 1024; }
    set src(s) { this._s = s; parked.push(() => this.onload && this.onload()); }
    get src() { return this._s; }
    decode() { return Promise.resolve(); }
  };
  const drain = async () => {
    for (let round = 0; round < 6 && parked.length > 0; round++) {
      for (const f of parked.splice(0)) f();
      await flush();
      await flush();
    }
  };
  const io = browserPacks(FakeRenderer, { images: true });
  const A = await import(adapterUrl + '?case=hedgebank-lifecycle');
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: frameOf(standA, 1) });
  await flush();
  ok(!lastScene && A.getActiveView25dDiagnostics().renderCount === 0 && !A.getActiveView25dDiagnostics().counts,
    'held textures leave the entire first scene undrawn');
  await drain();
  await firstDraw(() => lastScene);
  const g1 = child('surround-hedgerow-banks');
  const d1 = A.getActiveView25dDiagnostics();
  ok(d1.renderCount === 1 && d1.assets.ready, 'one complete draw includes the stand and both hedge layers');
  const r1 = reachable(g1);
  ok(Boolean(g1) && Boolean(child('surround-hedgerow-trees')) && lastScene.children.filter((o) => o.name === 'surround-hedgerow-banks').length === 1 &&
    d1.hedgerowBanks.drawn === true && d1.hedgerowBanks.simulatedTrees === 0 && d1.hedgebank.textures.every((t) => t.decoded) &&
    r1.materials.size === 2 && r1.textures.size === 3 && [...r1.materials].some((m) => m.alphaToCoverage === true),
    `ready: sibling 'surround-hedgerow-banks' mounted beside the hedgerow trees (${d1.hedgerowBanks.modules} modules, ${d1.hedgerowBanks.drawCalls} draw calls; 2 materials, 3 textures)`);
  ok(d1.antialias === null || typeof d1.antialias === 'boolean', 'diagnostics expose the WebGL context antialias flag (null under the fake renderer)');
  const range = S.SURROUND_MIST;
  for (const material of [...r1.materials, ...reachable(child('surround-hedgerow-trees')).materials]) {
    const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <fog_fragment>' };
    material.onBeforeCompile(shader);
    assert.equal(shader.vertexShader.includes('mix(bankStart, bankEnd, bankFraction)'), material.name === 'hedgebank-bank');
    assert.deepEqual(shader.uniforms.uSurroundMistRange.value.toArray(), [range.nearShare, range.hazeStartM, range.hazeEndM, 165]);
  }
  ok(d1.hedgerowBanks.groundContact.skirtDepthM === 0.12 && d1.hedgerowBanks.modules === d1.hedgerowBanks.lodCounts[0] &&
    d1.hedgerowBanks.drawCalls === 10, 'mounted: one tier, ten batches, 12 cm skirt and shared 165 m mist');
  const snapshot = () => [...r1.instanced].map(m => ({
    count: m.count, start: m.geometry.attributes.bankStart?.array.slice(0, m.count * 3),
    end: m.geometry.attributes.bankEnd?.array.slice(0, m.count * 3),
    transforms: m.instanceMatrix.array.slice(0, 16 * m.count), tints: m.instanceColor.array.slice(0, 3 * m.count),
  }));
  const countsAt = (zoom) => {
    d1.frameWorldPoint(40, 0, 20, { zoom, polarDeg: 40, azimuthDeg: 22 });
    return snapshot();
  };
  const wide = countsAt(0.65);
  const close = countsAt(4);
  const instances = list => list.reduce((n, m) => n + m.count, 0);
  ok(instances(close) > 0 && instances(close) < instances(wide), 'close camera culls off-screen bank instances');
  assert.deepEqual(countsAt(0.65), wide, 'zooming back restores every visible transform and tint in order');
  const inst1 = [...r1.instanced], shared1 = [...r1.geometries, ...r1.materials, ...r1.textures];
  [...inst1, ...shared1].forEach(watch);
  a.render(frameOf(standB, 2));
  await flush();
  const g2 = child('surround-hedgerow-banks');
  ok(g2 && g2 !== g1 && !lastScene.children.includes(g1) && inst1.every((m) => counts.get(m) === 1) && shared1.every((o) => counts.get(o) === 0),
    `stand switch: old bank group's ${inst1.length} instanced meshes disposed once; ${shared1.length} shared geometries / materials / textures kept`);
  const inst2 = [...reachable(g2).instanced];
  inst2.forEach(watch);
  a.destroy();
  a.destroy();
  ok(inst2.every((m) => counts.get(m) === 1) && shared1.every((o) => counts.get(o) === 1),
    `double destroy: all ${inst2.length} instanced meshes + ${shared1.length} shared kit resources disposed exactly once`);
  lastScene = null;
  a.mount(element(), { initialFrame: frameOf(standA, 3) });
  await flush();
  await drain();
  await firstDraw(() => lastScene);
  const g3 = child('surround-hedgerow-banks');
  const all3 = (() => { const r = reachable(g3); return [...r.instanced, ...r.geometries, ...r.materials, ...r.textures]; })();
  all3.forEach(watch);
  ok(Boolean(g3) && g3 !== g2 && all3.every((o) => counts.get(o) === 0), `remount: fresh bank group with ${all3.length} live GPU resources (cached images attach at once)`);
  a.destroy();
  ok(all3.every((o) => counts.get(o) === 1), 'remount -> destroy: every bank GPU resource released exactly once');
  io.restore();
}

{
  const failed = ['hedgebank'];
  const io = browserPacks(FakeRenderer, { fail: failed });
  globalThis.Image = class {
    constructor() { this.onload = null; this.onerror = null; this.width = 4; this.height = 4; }
    set src(s) { this._s = s; queueMicrotask(() => this.onload && this.onload()); }
    get src() { return this._s; }
    decode() { return Promise.resolve(); }
  };
  const A = await import(adapterUrl + '?case=hedgebank-fetch');
  const a = A.createView25dRenderer();
  lastScene = null;
  a.mount(element(), { initialFrame: frameOf(standA, 1) });
  await firstDraw(() => lastScene);
  const d = A.getActiveView25dDiagnostics();
  ok(d.hedgebank.state === 'unavailable' && /hedgebank.*503/.test(d.hedgebank.error) && d.hedgerowBanks.drawn === false &&
    !child('surround-hedgerow-banks') && Boolean(child('surround')) && d.hedgerowTrees.drawn === true && d.assets.ready === true && d.counts.living === 2,
    'binary pack failure: banks unavailable and absent; stand, surround and realistic hedgerow trees unaffected');
  failed.length = 0;
  const end = Date.now() + 5000;
  while (!a.getDiagnostics().hedgerowBanks.drawn && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 20));
  const recovered = a.getDiagnostics();
  ok(recovered.hedgebank.state === 'ready' && recovered.hedgerowBanks.drawn && recovered.assets.ready && recovered.counts.living === 2 &&
    io.requests.filter(name => name === 'hedgebank').length === 2, 'one retry restores the supplied hedgebank and keeps the stand');
  a.destroy();
  io.restore();
}

{
  globalThis.Image = class {
    constructor() { this.onload = null; this.onerror = null; this.width = 4; this.height = 4; }
    set src(s) {
      this._s = s;
      queueMicrotask(() => (bankUriLens.has(s.length) ? this.onerror && this.onerror(new Error('mock bank fail')) : this.onload && this.onload()));
    }
    get src() { return this._s; }
    decode() { return Promise.resolve(); }
  };
  const io = browserPacks(FakeRenderer, { images: true });
  const A = await import(adapterUrl + '?case=hedgebank-tex-fail');
  const a = A.createView25dRenderer();
  lastScene = null;
  a.mount(element(), { initialFrame: frameOf(standA, 1) });
  await firstDraw(() => lastScene);
  const d = A.getActiveView25dDiagnostics();
  ok(d.hedgebank.state === 'failed' && /hedgebank/.test(d.hedgebank.error || '') && d.hedgerowBanks.drawn === false && !child('surround-hedgerow-banks') &&
    d.hedgerowTrees.drawn === true && d.assets.ready === true && d.counts.living === 2,
    'bank texture failure: banks failed and absent; stand, surround and realistic hedgerow trees unaffected');
  a.destroy();
  io.restore();
}

hook.deregister();
console.log(`HEDGEROW-FOUNDATION PASS: ${passed} assertions`);
