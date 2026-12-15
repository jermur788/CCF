// Build Release first. Pass an external evidence directory, then optional viewport sizes.
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromiumVersion, makeScratch, pause, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';
import { LESSONS } from '../../src/Ui/multi/tutorial/curriculum.js';

const [directory, ...sizes] = process.argv.slice(2);
assert.ok(directory, 'provide an external evidence directory');
const out = resolve(directory);
await mkdir(out, { recursive: true });
const palette = ['#d94848', '#e66c37', '#f09336', '#f2b84b', '#eed268'];
const store = e => `import('./multi/store.js').then(m => { const s = m.state; return ${e}; })`;
const diag = e => `import('./multi/map/view25d/adapter.js').then(m => { const d = m.getActiveView25dDiagnostics(); return ${e}; })`;
const camera = p => p.js(diag('(({ position, target, azimuthAngleDeg, polarAngleDeg, zoom, overhead }) => ({ position, target, azimuthAngleDeg, polarAngleDeg, zoom, overhead }))(d.camera)'));
const settled = p => p.wait(diag('!d.camera.snap.animating && (!d.cropInspection.active || (d.cropInspection.phase === "open" && !d.cropInspection.flying))'), 'camera settled', 45000);

async function key(p, name, shift = false) {
  const vk = name === ' ' ? 32 : name.toUpperCase().charCodeAt(0);
  const event = { key: name, modifiers: shift ? 8 : 0, code: name === ' ' ? 'Space' : (name === '1' ? 'Digit' : 'Key') + name.toUpperCase(),
    windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
  for (const type of ['rawKeyDown', 'keyUp']) await p.cdp.send('Input.dispatchKeyEvent', { ...event, type });
  await pause(120);
}

async function mouse(p, button, point, dx = 0, dy = 0) {
  const buttons = button === 'right' ? 2 : 4;
  const send = (type, x, y, held) => p.cdp.send('Input.dispatchMouseEvent', { type, x, y, button, buttons: held, clickCount: 1 });
  await send('mousePressed', point.x, point.y, buttons);
  if (dx || dy) await send('mouseMoved', point.x + dx, point.y + dy, buttons);
  await send('mouseReleased', point.x + dx, point.y + dy, 0);
}

async function layout(p) {
  assert.deepEqual(await p.js('[innerWidth, innerHeight, document.documentElement.scrollWidth, document.body.scrollWidth, scrollX]'),
    [p.width, p.height, p.width, p.width, 0]);
}

// Find a physical canvas point for a real tree, avoiding obscured crowns and floating controls.
async function treePoint(p, area, id = null) {
  const trees = await p.js(store(`m.areaView(${JSON.stringify(area)}).trees.filter(t => t.isLiving && (${JSON.stringify(id)} === null || t.treeId === ${JSON.stringify(id)}))`));
  const result = await p.js(diag(`(() => {
    const canvas = document.querySelector('#view25d-host canvas');
    for (const t of ${JSON.stringify(trees)}) {
      for (const fraction of [.8, .6, .95, .4]) {
        const c = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * fraction, t.zm);
        if (!c || document.elementFromPoint(c.clientX, c.clientY) !== canvas) continue;
        const x = Math.round(c.clientX), y = Math.round(c.clientY);
        if (d.hitTestClientPoint(x, y)?.treeId === t.treeId) return { x, y, id: t.treeId };
      }
    }
  })()`));
  assert.ok(result, 'pickable tree ' + (id || area));
  return result;
}

async function run(p, pass) {
  const shot = label => p.shot(join(out, p.tag + '-' + label + '.png'));
  const selected = () => p.js(store('m.treeIn(s.areaId, m.selectedId())'));
  const waitReport = () => p.wait(store('m.currentReport()?.topFive.length === 5 && !s.busy'), 'five ranked competitors');
  const centre = async cam => {
    const tree = await selected();
    assert.ok(Math.abs(cam.target[0] - tree.xm) < .01 && Math.abs(cam.target[2] + tree.zm) < .01, JSON.stringify([cam, tree.xm, tree.zm]));
  };
  await p.wait("document.getElementById('intro-screen').open");
  for (let i = 0; i < 3; i++) await p.click(`[data-intro-page="${i}"] [data-intro-next]`);
  await p.click('[data-intro-page="3"] [data-intro-begin]');
  await p.click('#start-controls');
  await p.wait(diag('Boolean(d?.mounted && d.camera)'), 'stand mounted', 90000);
  await key(p, 'e');
  await p.wait(store('s.activeRackId === m.allAreas()[1]?.areaId && !s.busy'), 'focus second rack before loading');
  await p.click('#menu-open');
  await p.click('#woodland-open');
  await p.click('[data-d1-preset="scenario-1-replica"]');
  await p.click('#demo1-create');
  await p.wait(store('m.isScenarioOneReplica() && !s.busy'), 'Scenario 1 replica', 60000);
  await pause(900);
  const racks = await p.js(store('m.allAreas().map(a => a.areaId)'));
  assert.equal(await selected(), null);
  const focus = async (index, kind) => {
    const area = racks[index];
    await p.wait(store(`s.activeRackId === ${JSON.stringify(area)} && s.areaId === s.activeRackId && !s.busy`), 'active rack ' + area);
    assert.equal(await p.js("document.querySelector('#active-rack').innerText"), 'Active Rack ' + (index + 1));
    assert.equal(await p.js(diag('d.standMarks().border')), 'rack-border:' + area);
    if (kind) {
      await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidate lists');
      const expected = await p.js(store(`s.candidates.${kind}.filter(c => c.areaId === s.activeRackId).map(c => c.treeId).sort()`));
      const drawn = await p.js(diag('d.management.candidates'));
      // The replica has Habitat candidates in Rack 1 only. Rack 2 must clear those rings.
      if (kind === 'crop' || index === 0) assert.ok(expected.length > 0, 'nonempty ' + kind + ' in ' + area);
      console.log(kind, area, expected.length, 'engine candidates');
      assert.deepEqual(drawn[kind].map(c => c.treeId).sort(), expected);
      assert.ok(drawn[kind].every(c => c.areaId === area));
      assert.equal(drawn[kind === 'crop' ? 'habitat' : 'crop'].length, 0);
    }
    await layout(p);
    pass((kind || 'Initial focus') + ' in Rack ' + (index + 1));
  };
  await focus(0);
  const fit = await camera(p);
  await key(p, 't');
  await settled(p);
  const full = await camera(p);
  assert.ok(full.overhead && full.polarAngleDeg < 1);
  assert.deepEqual(full.target, fit.target);
  const corners = await p.js(store('s.view.areas.flatMap(a => a.polygon)'));
  assert.ok(corners.length >= 8);
  assert.ok(await p.js(diag(`${JSON.stringify(corners)}.every(v => {
    const c = d.projectWorldToClient(v.xm, 0, v.zm);
    const r = document.querySelector('#view25d-host canvas').getBoundingClientRect();
    return c.clientX >= r.left && c.clientX <= r.right && c.clientY >= r.top && c.clientY <= r.bottom;
  })`)));
  pass('T without a selection fits every rack overhead');
  await shot('whole');
  await key(p, 'r');
  await p.click('#view25d-overhead');
  await settled(p);
  assert.deepEqual(await camera(p), full);
  pass('Overhead button also fits the stand without a selection');
  for (const kind of ['crop', 'habitat']) {
    await p.click('#overlays-toggle');
    await p.click('#cand-' + kind + '-toggle');
    await p.click('#overlays-close');
    await p.idle();
    await pause(300);
    await focus(0, kind);
    await key(p, 'e');
    await focus(1, kind);
    await key(p, 'q');
    await focus(0, kind);
    await key(p, 'r');
    const target = await treePoint(p, racks[1]);
    await p.press({ x: target.x, y: target.y });
    await focus(1, kind);
    assert.equal((await selected()).treeId, target.id);
    await shot(kind);
    await key(p, 'q');
    await focus(0, kind);
  }
  await waitReport();
  await key(p, 'c');
  await p.wait(store('m.itemOf(s.areaId, m.selectedId())?.isCrop && !s.busy'), 'marked crop');
  await waitReport();
  await p.click('#view25d-overhead');
  await settled(p);
  const top = await camera(p);
  await centre(top);
  assert.ok(top.overhead && top.polarAngleDeg < 1 && top.zoom > full.zoom);
  const height = await p.js(diag('d.camera.visibleHeightM'));
  assert.ok(height >= 16 && height <= 20, 'working height ' + height);
  pass('Overhead button centres the selected tree at a ' + height / 2 + ' m radius');
  const readPalette = async inspecting => {
    const marks = await p.js(diag('d.standMarks()'));
    const badges = await p.js(diag('d.management.competitorBadges'));
    assert.deepEqual(marks.badges, palette);
    assert.deepEqual(badges.map(b => marks.rankRings.find(r => r.treeId === b.treeId)?.colour), palette);
    const rows = await p.js(`[...document.querySelectorAll('.comp-row')].map(row => ['.rank','.comp-strength','.comp-bar-fill'].map(sel => {
      const style = getComputedStyle(row.querySelector(sel));
      return '#' + (sel === '.comp-bar-fill' ? style.backgroundColor : style.color).match(/[0-9]+/g).map(n => (+n).toString(16).padStart(2, '0')).join('');
    }))`);
    assert.deepEqual(rows, palette.map(c => [c,c,c]));
    if (inspecting) {
      const floor = Object.fromEntries(marks.floor);
      assert.deepEqual(palette.map((_, i) => floor['inspection-rim-competitor-' + (i + 1)]), palette);
      assert.equal(floor['inspection-rim-crop'], '#f5d57a');
      assert.deepEqual(await p.js(`[...document.querySelectorAll('#stand-inspection-ring-key li')].filter(n => n.innerText.startsWith('Rival')).map(n => n.querySelector('circle').getAttribute('stroke'))`), palette);
    }
    pass('Exact ranks 1–5 on ' + (inspecting ? 'inspection rings, badges, legend and panel' : 'overhead rings, badges and panel'));
  };
  await readPalette(false);
  await shot('ranks');
  for (const angle of ['overhead', 'orbited']) {
    if (angle === 'orbited') {
      await key(p, 'r');
      await mouse(p, 'right', { x: p.width * .42, y: p.height * .45 }, 82, -45);
      const orbited = await camera(p);
      assert.notEqual(orbited.polarAngleDeg, fit.polarAngleDeg);
      assert.notEqual(orbited.azimuthAngleDeg, fit.azimuthAngleDeg);
    }
    for (const control of ['I', 'Inspect', 'middle']) {
      const before = await camera(p);
      if (control === 'I') await key(p, 'i');
      else if (control === 'Inspect') await p.click('#crop-inspect-open');
      else await mouse(p, 'middle', await treePoint(p, racks[0], (await selected()).treeId));
      await p.wait(diag('d.cropInspection.active'), control + ' opened');
      await settled(p);
      const inside = await camera(p);
      assert.equal(inside.polarAngleDeg, before.polarAngleDeg);
      assert.equal(inside.azimuthAngleDeg, before.azimuthAngleDeg);
      await centre(inside);
      if (control === 'I') {
        await readPalette(true);
        await shot('inspect-' + angle);
      }
      await layout(p);
      if (control === 'middle') await mouse(p, 'middle', { x: p.width * .45, y: p.height / 2 });
      else if (control === 'Inspect') await p.click('#crop-inspect-close');
      else await key(p, 'i');
      await p.wait(diag('!d.cropInspection.active'), 'inspection closed');
      assert.deepEqual(await camera(p), before);
      await pause(500);
      assert.deepEqual(await camera(p), before);
      pass(control + ' preserves ' + angle + ' angles, retargets and restores the exact camera without bounce');
    }
  }
  await key(p, 'i');
  await p.wait(diag('d.cropInspection.phase === "open"'));
  await key(p, 'T', true);
  assert.equal(await p.js(diag('d.cropInspection.tagMode')), 'ranked');
  await key(p, 't');
  await settled(p);
  assert.equal(await p.js(diag('d.cropInspection.active')), false);
  await centre(await camera(p));
  assert.ok((await camera(p)).polarAngleDeg < 1);
  pass('Shift+T toggles tags and T centres the selected tree overhead from inspection');

  await p.click('#history-open');
  await p.wait("document.querySelector('[data-chart=qmd]')");
  const history = await p.js("document.querySelector('#history-detail-pane').outerHTML");
  assert.match(history, /Mean DBH/);
  assert.doesNotMatch(history, /quadratic mean dbh/i);
  assert.doesNotMatch(JSON.stringify(LESSONS), /quadratic mean dbh/i);
  assert.match(JSON.stringify(LESSONS), /Mean DBH/);
  await layout(p);
  await shot('history');
  await p.click('#history-close');
  await p.click('#encyclopedia-open');
  await p.click('[data-topic-id="average-dbh"]');
  await p.click('button[data-depth="technical"]');
  const article = await p.js("document.querySelector('#ency-article').innerText");
  assert.match(article, /Mean DBH/);
  assert.doesNotMatch(article, /quadratic mean dbh/i);
  await p.click('#ency-close');
  pass('Mean DBH in History, technical article and lessons');

  await key(p, '1');
  await key(p, ' ');
  await p.wait(store('s.view.pending.length === 1 && !s.busy'), 'real pending felling order');
  if (!(await p.js(store('m.pruneStatusOf(s.areaId, m.selectedId())?.eligible')))) {
    await key(p, 'r');
    // Choose a second crop tree for the pruning order. Only the server determines eligibility.
    const tree = await p.js(store(`m.areaView(s.areaId).trees.find(t => t.isLiving && t.dbhCm >= 13 && t.dbhCm <= 21 &&
      t.heightM >= 6.5 && t.timberQualityClass !== 'ClassC' && m.itemOf(s.areaId, t.treeId)?.status === 'Living' && t.treeId !== m.selectedId())`));
    assert.ok(tree, 'prune fixture tree');
    await p.js(diag(`d.frameWorldPoint(${tree.xm}, 0, ${tree.zm}, { polarDeg: 0.1, zoom: 3 })`));
    const { x, y } = await treePoint(p, racks[0], tree.treeId);
    await p.press({ x, y });
    await key(p, 'c');
  }
  await p.wait(store('m.pruneStatusOf(s.areaId, m.selectedId())?.eligible && !s.busy'), 'eligible tree');
  await p.click('#prune-add');
  await p.wait(store('m.pendingPrunes().length === 1 && !s.busy'), 'pending pruning order');
  await p.click('#workplan-open');
  await p.click('#approve');
  await p.wait(store('s.view.approved?.orders.length === 1 && m.approvedPrunes().length === 1 && !s.busy'), 'both orders approved');
  await p.wait("document.querySelector('[data-metric=basal][data-projection=current]')");
  const placement = await p.js(`(() => {
    const body = document.querySelector('#plan-sheet-body');
    const box = body.getBoundingClientRect();
    const execute = document.querySelector('#execute');
    const button = execute.getBoundingClientRect();
    const metric = body.querySelector('[data-metric=basal]').getBoundingClientRect();
    return { top: body.scrollTop, button: !execute.disabled && button.top >= 0 && button.bottom <= box.top + 1 && button.width > 0,
      basal: metric.top >= box.top && metric.bottom <= box.bottom && metric.height > 0, fits: body.scrollWidth <= body.clientWidth };
  })()`);
  assert.deepEqual(placement, { top: 0, button: true, basal: true, fits: true });
  const orders = '#approved-areas .plan-area details';
  assert.deepEqual(await p.js(`[...document.querySelectorAll('${orders}')].map(d => [d.open, d.querySelector('summary').innerText])`),
    [[false, 'Approved felling orders (1 tree)'], [false, 'Approved pruning orders (1 tree)']]);
  await shot('approved');
  assert.deepEqual(await p.js(diag('d.standMarks().badges')), palette, 'approval never turns a rank badge blue');
  assert.deepEqual(await p.js(diag("d.management.workRings.filter(r => r.state === 'approved').map(r => r.action).sort()")), ['fell', 'prune']);
  pass('Approved orders closed, basal area and Execute visible at the top');
  for (const row of ['[data-plan-row]', '.prune-orders li']) {
    const selector = orders + ':has(' + row + ')';
    await p.click(selector + ' > summary');
    assert.ok(await p.js(`document.querySelector('${selector}[open] ${row}')?.checkVisibility()`));
    await layout(p);
    pass('Expanded real approved order ' + row);
  }
  await shot('expanded');
  assert.deepEqual(p.problems(), []);
  pass('No console or page errors and no horizontal overflow');
}

console.log(chromiumVersion());
let failures = 0;
for (const size of sizes.length ? sizes : ['1920x1080', '1280x720']) {
  const [width, height] = size.split('x').map(Number);
  const scratch = await makeScratch();
  let passed = 0;
  const pass = label => console.log('PASS', size, ++passed, label);
  try {
    await withServer(scratch, size, async url => {
      assert.ok(!['33767', '43649', '46593'].includes(new URL(url).port));
      await withPage(scratch, width, height, size, url + '?unlock=builder', async p => {
        try { await run(p, pass); }
        catch (error) {
          await p.shot(join(out, size + '-failure.png'));
          console.error(p.problems());
          throw error;
        }
      }, out, { webgl: true });
    }, (ok, label, details) => { assert.ok(ok, JSON.stringify(details)); pass(label); });
  } catch (error) {
    failures++;
    console.error('FAIL', size, error);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
process.exitCode = failures ? 1 : 0;
