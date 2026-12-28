import { chunk, taggedPng } from './png.mjs';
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
  return new Blob([bytes.subarray(0, 8), chunk('IHDR', bytes.subarray(16, 29)), bytes.subarray(33)]);
};
for (const file of [null, new Blob(), new Blob(['not a PNG']), new Blob([new Uint8Array(24)]),
  { size: 25 * 1024 * 1024 }, header(0, 4), header(8193, 10), header(4097, 4096)]) {
  await assert.rejects(checkImage(file, 8192), /image|PNG/);
  passed++;
}
const png = generateSyntheticWoodlandPng(42, 17);
for (const kind of ['eXIf', 'zTXt', 'tEXt', 'iTXt']) {
  const { source } = await checkImage(new Blob([taggedPng(png, kind)]), 4096);
  check(Buffer.from(await source.arrayBuffer()), png);
}
const badCrc = Buffer.from(png);
badCrc[32] ^= 1;
const beforeData = png.subarray(0, 33), dataEnd = png.subarray(33);
for (const parts of [
  [badCrc], [png.subarray(0, -1)], [png.subarray(0, -12)], [png, chunk('IEND')],
  [beforeData, chunk('IEND')], [beforeData, chunk('IDAT'), chunk('IEND')],
  [beforeData, png.subarray(8, 33), dataEnd], [beforeData, chunk('ABCD'), dataEnd],
  [beforeData, Buffer.from('ffffffff65584966', 'hex'), dataEnd],
  [beforeData, chunk('IDAT'), chunk('tEXt'), dataEnd],
  [beforeData, Buffer.concat(Array(8192).fill(chunk('tEXt'))), dataEnd],
]) {
  await assert.rejects(checkImage(new Blob(parts), 4096), /image/);
  passed++;
}
async function dimensions(file, limit = 4096) {
  const { width, height } = await checkImage(file, limit);
  return { width, height };
}
check(await dimensions(header(8192, 1024), 2048), { width: 2048, height: 256 });
check(await dimensions(header(256, 512), 4096), { width: 256, height: 512 });
await assert.rejects(checkImage(header(256, 512), 512), /display/);
passed++;
// Handwritten header-only fixtures exercise the preflight independently of the browser decoder.
const start = Buffer.from([255, 216]);
const app = Buffer.from([255, 225, 0, 6, 255, 192, 255, 218]); // marker-looking bytes inside metadata
const scan = Buffer.from([255, 218, 0, 8, 1, 1, 0, 0, 63, 0, 1, 255, 217]);
function frame(w = 600, h = 300, kind = 0xc0) {
  const bytes = Buffer.from([255, kind, 0, 11, 8, 0, 0, 0, 0, 1, 1, 17, 0]);
  bytes.writeUInt16BE(w, 7);
  bytes.writeUInt16BE(h, 5);
  return bytes;
}
const jpeg = (...segments) => new File([start, ...segments], 'map.jpeg', { type: 'image/jpeg' });
check(await dimensions(jpeg(app, frame(), scan)), { width: 600, height: 300 });
check(await dimensions(jpeg(frame(8192, 2048, 0xc2), app, scan), 2048), { width: 2048, height: 512 });
const filtered = await checkImage(jpeg(app, frame(), app, scan), 4096);
check(Buffer.from(await filtered.source.arrayBuffer()), Buffer.concat([start, frame(), scan]));
const renamed = new File([generateSyntheticWoodlandPng(30, 20)], 'image.jpg', { type: 'image/jpeg' });
check((await checkImage(renamed, 4096)).source.type, 'image/png');
check(await dimensions(renamed), { width: 30, height: 20 });
for (const file of [
  jpeg(), jpeg(app, scan), jpeg(frame()), jpeg(frame().subarray(0, 10)), jpeg(frame(), scan.subarray(0, 5)),
  jpeg(frame(), frame(), scan), jpeg(frame(0), scan), jpeg(frame(8193), scan), jpeg(frame(4097, 4096), scan),
  jpeg(frame(200, 300, 0xc3), scan), jpeg(Buffer.from([255, 225, 0, 0]), frame(), scan),
  jpeg(Buffer.from([255, 225, 0, 1]), frame(), scan), jpeg(Buffer.from([255, 225, 255, 255]), frame(), scan),
  jpeg(Buffer.alloc(1024 * 1024, 255), frame(), scan), jpeg(...Array(512).fill(app), frame(), scan),
  jpeg(Buffer.from([255, 217]), frame(), scan), jpeg(Buffer.from([255, 192, 0, 8, 8, 0, 1, 0, 1, 3]), scan),
]) {
  await assert.rejects(checkImage(file, 8192), /image/);
  passed++;
}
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
