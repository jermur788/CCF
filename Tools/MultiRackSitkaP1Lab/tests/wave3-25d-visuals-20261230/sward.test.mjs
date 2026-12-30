// The grass round the stand (surround.js): the small grass picture has no seam, does not tint or darken the painted map on
// average, is the same every time, and the pasture colours stay muted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { paintSward, SURROUND_SWARD, SURROUND_PALETTE, createSurroundAssets } from '../../src/Ui/multi/map/view25d/surround.js';

const n = SURROUND_SWARD.size, data = paintSward();
const at = (x, y, channel) => data[(((y + n) % n) * n + ((x + n) % n)) * 4 + channel];
// Mean step between two neighbouring rows (or columns).
const step = (i, channel, down) => { let sum = 0; for (let j = 0; j < n; j++) sum += Math.abs(down ? at(j, i, channel) - at(j, i - 1, channel) : at(i, j, channel) - at(i - 1, j, channel)); return sum / n; };

test('the edges join as smoothly as any two rows inside the picture', () => {
  for (const channel of [0, 1, 2]) for (const down of [true, false]) {
    const inside = Array.from({ length: n - 1 }, (_, i) => step(i + 1, channel, down));
    assert.ok(step(0, channel, down) <= Math.max(...inside), `channel ${channel} ${down ? 'rows' : 'columns'}: seam ${step(0, channel, down)}`);
  }
});

test('light and patch channels average one half, so distant grass keeps the painted colour', () => {
  for (const channel of [0, 1]) {
    let sum = 0;
    for (let i = channel; i < data.length; i += 4) sum += data[i];
    assert.ok(Math.abs(sum / (n * n) / 255 - 0.5) < 0.005);
  }
});

test('the picture is the same every time', () => assert.deepEqual(paintSward(), data));

test('the two layers never line up again within the countryside', () => {
  // Same picture at two sizes, one turned 34 degrees: the size ratio is not close to a small whole-number fraction.
  const ratio = SURROUND_SWARD.broadTileM / SURROUND_SWARD.tileM;
  for (let q = 1; q <= 4; q++) assert.ok(Math.abs(ratio * q - Math.round(ratio * q)) > 0.05, `ratio ${ratio} x ${q}`);
});

test('pasture is muted, never neon: green leads by a little and saturation stays under 50%', () => {
  for (const key of ['pasture0', 'pasture1', 'pasture2', 'pasture3', 'edge', 'verge', 'laneMid', 'lush', 'damp']) {
    const c = SURROUND_PALETTE[key], r = c >> 16, g = (c >> 8) & 255, b = c & 255;
    assert.ok(g >= r && g > b && g < 150, key);
    assert.ok((g - Math.min(r, b)) / g < 0.5, key + ' saturation');
  }
});

test('the picture is owned by the shared assets and freed once', () => {
  const assets = createSurroundAssets(), [sward] = assets.resources().textures;
  let freed = 0;
  sward.addEventListener('dispose', () => freed++);
  assets.dispose(); assets.dispose();
  assert.equal(sward.name, 'surround-sward');
  assert.equal(freed, 1);
});
