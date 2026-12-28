import assert from 'node:assert/strict';
import { checkImage, locationFor, readPreference, remember } from '../../src/Ui/multi/map/backdrop.js';
import { generateSyntheticWoodlandPng } from '../maplibre-adapter/synthetic-png.mjs';

const binding = { sourceId: 'session', geometryDigest: 'polygon' };
const bounds = { minXM: 0, minZM: 0, maxXM: 40, maxZM: 60 };
const geoAnchor = { lonDeg: -8, latDeg: 52, localOriginXM: 1, localOriginZM: 3, bearingDeg: 27, originKind: 'survey-point' };
const data = { geoAnchor, bounds, attribution: ' Test <credit> ' };
let passed = 0;
const check = (actual, expected) => { assert.deepEqual(actual, expected); passed++; };
const valid = locationFor(data, binding, bounds);
check(valid.attribution, 'Test <credit>');
check(valid.bridge.anchor.sourceId, binding.sourceId);
check(valid.bridge.anchor.geometryDigest, binding.geometryDigest);
check(valid.bridge.localToWgs84(1, 3).map((v) => v.toFixed(5)), ['-8.00000', '52.00000']);
for (const patch of [
  { geoAnchor: null }, { bounds: null }, { attribution: '' }, { attribution: '  ' }, { attribution: 12 },
  { attribution: '[C] test' }, { attribution: 'calibration disclaimer' }, { attribution: 'a'.repeat(121) }, { attribution: 'a\nb' },
  ...[{ latDeg: '52' }, { lonDeg: 181 }, { latDeg: 86 }, { originKind: 'centroid' }, { isCentroid: true },
    { lonDeg: 179.99999 }, { localOriginXM: undefined }, { localOriginZM: Infinity }, { bearingDeg: undefined },
    { heightM: 1e5 }, { bearingDeg: 361 }, { localOriginZM: 99999 }].map((p) => ({ geoAnchor: { ...geoAnchor, ...p } })),
  ...[{ maxZM: 0 }, { minXM: NaN }, { maxXM: 1e9 }, { minZM: 61, maxZM: 70 }, { minXM: 40, maxXM: 50 }]
    .map((p) => ({ bounds: { ...bounds, ...p } })),
]) {
  assert.throws(() => locationFor({ ...data, ...patch }, binding, bounds));
  passed++;
}

const header = (w, h) => {
  const bytes = generateSyntheticWoodlandPng(1, 1);
  bytes.writeUInt32BE(w, 16);
  bytes.writeUInt32BE(h, 20);
  return new Blob([bytes]);
};
for (const file of [null, new Blob(), new Blob(['not a PNG']), new Blob([new Uint8Array(24)]),
  { size: 25 * 1024 * 1024 }, header(0, 4), header(8193, 10), header(4097, 4096)]) {
  await assert.rejects(checkImage(file, 8192), /image|PNG/);
  passed++;
}
check(await checkImage(header(8192, 1024), 2048), { width: 2048, height: 256 });
check(await checkImage(header(256, 512), 4096), { width: 256, height: 512 });
await assert.rejects(checkImage(header(256, 512), 512), /display/);
passed++;
let saved;
const page = { sessionStorage: { getItem: () => saved, setItem: (_, s) => { saved = s; } } };
const clean = { style: 'clean', opacity: 65 };
for (saved of [undefined, 'bad', 'null', '{}', '[]', '{"style":"satellite","opacity":"1"}',
  '{"style":"other","opacity":1}', '{"style":"satellite","opacity":-1}', '{"style":"satellite","opacity":101}']) {
  check(readPreference(page), clean);
}
for (const opacity of [0, 1, 65, 100]) {
  remember(page, 'satellite', opacity);
  check(JSON.parse(saved), { style: 'satellite', opacity });
  check(readPreference(page), { style: 'satellite', opacity });
}
const blocked = { get sessionStorage() { throw new Error('blocked'); } };
remember(blocked, 'satellite', 100);
check(readPreference(blocked), clean);
console.log('PASS', passed, 'location, refusal, image, session and opacity checks');
