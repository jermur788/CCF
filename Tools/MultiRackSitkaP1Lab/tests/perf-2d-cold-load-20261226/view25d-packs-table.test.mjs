// Whatever a model pack is doing (still being read, arrived, failed, recovered) and whatever the player does meanwhile, the
// stand on screen must be whole (2026-12-27). Runs the real adapter and scene builder on the fake renderer of view25d-host.mjs
// and looks at what every draw was given. One page per row: a stand, a pack and what happens to that pack; on each page the
// player goes through every action of view25d-frames.mjs, another woodland and back.
//   - a pack the stand does not need changes nothing at all: every draw equals the one of a page where every pack arrived first;
//   - a pack it does need keeps the stand covered (trees) or leaves out only its own things (deadwood, young trees) until it is
//     there, and no draw without a cover ever lacks a tree;
//   - the cover comes off only after a whole draw of the stand that is asked for;
//   - after a failure the stand-in models are drawn (Scots pine has none), and after a recovery everything is as if nothing happened.
// node view25d-packs-table.test.mjs [--only <text in the row name>] [--digest <file>]  (the digest compares two builds)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { missing, openPage, treesMissing, turns, until } from './view25d-host.mjs';
import { ACTIONS, standFrames } from './view25d-frames.mjs';

const args = process.argv.slice(2);
const opt = (name) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : null);

const BASE = ['sessile-oak', 'beech', 'hedgerow', 'hedgebank', 'ground', 'asset', 'pathroad'];
const VITAL = ['sessile-oak', 'beech', 'ground', 'asset']; // the page cannot show a woodland without these
const TREES = ['sitkaforms', 'pine', 'oakforms', 'beechforms'];
const ALL = [...BASE, ...TREES, 'deadwood', 'regen', 'sitka-spruce'];
const OWN = { deadwood: /stump|snag|log|brash-patch/, regen: /sapling|seedling|shelter|undergrowth/ };
// What must still be there, drawn from older or built-in models, when one of those two packs fails.
const KINDS = { deadwood: [/stump/, /snag/, /log/], regen: [/sapling/, /shelter/] };
// Birch and alder have no pack: they are drawn from built-in shapes.
const rows = [];
const add = (stand, packs, states, extra = {}) => { for (const pack of packs) for (const state of states) rows.push({ stand, pack, state, ...extra }); };
add('sitka', ['pine', 'sitka-spruce'], ['held', 'failed'], { idle: true });
add('broadleaf', ['pine', 'sitka-spruce', 'sitkaforms'], ['held', 'failed'], { idle: true });
add('everything', ['sitka-spruce'], ['held', 'failed'], { idle: true });
add('sitka', [...BASE, 'sitkaforms'], ['held', 'failed', 'recovered']);
add('everything', [...TREES, 'deadwood', 'regen'], ['held', 'failed', 'recovered']);
add('sitka', [...TREES.slice(1), 'deadwood', 'regen'], ['held', 'failed', 'recovered'], { then: 'everything' });
add('broadleaf', ['sitkaforms', 'pine'], ['held', 'failed', 'recovered'], { then: 'everything' });
const nameOf = (r) => `${r.stand}${r.then ? ' then ' + r.then : ''}, ${r.pack} ${r.idle ? 'not needed, ' : ''}${r.state}`;

// The same frames for every page of a stand, so that draws can be compared.
const stands = standFrames();
const scripts = Object.fromEntries(Object.keys(stands).map((id) => {
  let frame = stands[id];
  const steps = [['opened', frame]];
  for (const [name, change] of Object.entries(ACTIONS)) steps.push([name, frame = change(frame)]);
  const b = frame.visibleAreas.find((a) => a.areaId === 'MA-B');
  if (b) steps.push(['another rack', frame = { ...frame, sceneRevision: frame.sceneRevision + 0.5, areaId: 'MA-B', activeArea: b }]);
  steps.push(['another woodland', stands[id === 'everything' ? 'sitka' : 'everything']], ['back again', stands[id]]);
  return [id, steps];
}));

const whole = (draw, without) => treesMissing(draw.frame, draw, without).length === 0;
const shown = (page) => page.lastDraw() && !page.covered();

async function play(page, id, check, before = () => {}) {
  for (const [step, frame] of scripts[id]) {
    before(step);
    if (step === 'another rack') page.view.focusArea('MA-B', { redraw: false, keepCamera: true });
    if (page.frame !== frame) page.show(frame);
    await turns(1);
    await check(step, frame);
  }
}
const wanted = {};
async function reference(id) {
  if (wanted[id]) return wanted[id];
  const page = await openPage(stands.everything);
  try {
    await until(() => shown(page) && ALL.every((p) => page.requests.includes(p)), 'reference page of ' + id);
    await turns(20); // every pack has arrived and is in use
    const draws = {};
    await play(page, id, async (step) => {
      await until(() => shown(page), 'reference ' + step);
      draws[step] = page.lastDraw();
      assert.ok(whole(draws[step]), `reference ${id}, ${step}: every tree drawn`);
    });
    return (wanted[id] = draws);
  } finally { page.close(); }
}

const digest = {};
async function run(row) {
  const { stand, pack, state, idle, then } = row;
  const name = nameOf(row);
  const id = then || stand;
  const want = await reference(id);
  const realError = console.error;
  const logged = [];
  console.error = (...a) => logged.push(a.map(String).join(' '));
  const fail = state === 'held' ? [] : [pack];
  // After a deadwood or young-tree failure the idle Sitka stand-ins also stay on their way: they must not hide the stand-ins of others.
  const page = await openPage(stands[stand], { hold: state === 'held' ? [pack] : state === 'failed' && OWN[pack] ? ['sitka-spruce'] : [], fail });
  let draws = 0;
  const seen = (step) => { (digest[name] ??= {})[step] = createHash('md5').update(JSON.stringify([page.covered(), page.lastDraw()?.parts])).digest('hex').slice(0, 8); };
  // Deadwood and young trees may come a moment later when a step needs their pack for the first time. Nothing else may.
  const ownThings = (p) => Object.values(OWN).some((own) => own.test(p)) || p.startsWith('contact-shadow');
  const finished = async (step) => {
    await until(() => shown(page), `${name}: "${step}" shown`);
    for (let lacks; (lacks = missing(want[step], page.lastDraw())).length; await turns(1)) {
      assert.deepEqual(lacks.filter((p) => !ownThings(p)), [], `${name}: "${step}" lacks something`);
      if (page.idle()) break;
    }
    same(step);
  };
  const same = (step) => {
    const draw = page.lastDraw();
    assert.deepEqual(missing(want[step], draw), [], `${name}: "${step}" lacks something`);
    assert.deepEqual(missing(draw, want[step]), [], `${name}: "${step}" draws something else`);
  };
  try {
    if (then) {
      await until(() => shown(page), name + ': first stand shown');
      page.show(stands[then]);
      if (OWN[pack] && state === 'held') await until(() => missing(want.opened, page.lastDraw()).every((p) => OWN[pack].test(p) || p.startsWith('contact-shadow')), name + ': the rest arrives');
    }
    if (idle) {
      await until(() => shown(page) && page.requests.includes(pack), name + ': read in idle time');
      await turns(5);
      // Pending or failed, the pack is not needed, so every draw is already the finished one ...
      const before = page.draws().length;
      await play(page, id, async (step) => {
        if (step === 'another woodland') { // ... until a woodland needs it (the stand-ins are needed only if the forms failed)
          if (state === 'held' && pack !== 'sitka-spruce') { assert.ok(page.covered(), `${name}: covered while its trees are read`); page.release(pack); }
        }
        await finished(step);
        seen(step);
      }, (step) => { if (step === 'another woodland') fail.length = 0; });
      if (state === 'held' && pack === 'sitka-spruce') {
        page.release(pack);
        await turns(20);
        page.view.setCamera({ kind: 'sync' });
        same('back again');
      }
      assert.ok(page.draws().length > before, 'something was drawn');
    } else if (VITAL.includes(pack) && state !== 'held') {
      await until(() => logged.some((l) => l.startsWith('Woodland view unavailable')), name + ': says so');
      assert.equal(page.draws().length, 0, name + ': no half woodland is drawn');
      seen('refused');
    } else {
      const own = OWN[pack];
      const scenery = BASE.includes(pack);
      const noStandIn = pack === 'pine' ? 'scots-pine' : null;
      if (state === 'held') {
        // Everything the player does while the pack is on its way; then it arrives.
        await play(page, id, async (step, frame) => {
          if (step === 'another woodland') { page.release(pack); }
          else if (step !== 'back again') {
            const needed = own || frame.visibleAreas.some((a) => a.items.some((t) => t.status === 'Living' && ({ pine: 'scots-pine', oakforms: 'sessile-oak', beechforms: 'beech', sitkaforms: 'sitka-spruce' }[pack]) === t.speciesId));
            if (own && page.draws().length && !page.covered()) {
              const lacks = missing(want[step], page.lastDraw());
              assert.ok(lacks.every((p) => own.test(p) || p.startsWith('contact-shadow')), `${name}: "${step}" lacks only its own things: ${lacks.filter((p) => !own.test(p))}`);
            } else if (needed) assert.ok(page.covered(), `${name}: "${step}" is covered`);
            seen(step);
            return;
          }
          await finished(step);
          seen(step);
        });
      } else {
        await until(() => page.requests.includes(pack) || then, name + ': asked for');
        await until(() => logged.some((l) => l.startsWith('Woodland pack unavailable: ' + pack)) && shown(page), name + ': shown without it');
        assert.ok(whole(page.lastDraw(), noStandIn), `${name}: every tree has a stand-in`);
        if (state === 'recovered') {
          fail.length = 0;
          assert.ok(page.retryNow() > 0, name + ': tries again');
          await until(() => shown(page) && !missing(want.opened, page.lastDraw()).length, name + ': recovers by itself');
        }
        await play(page, id, async (step) => {
          page.retryNow(); // fails again
          await turns(1);
          if (state === 'recovered') await finished(step);
          else {
            await until(() => shown(page), `${name}: ${step}`);
            const lacks = missing(want[step], page.lastDraw()).filter((p) => /^mg-|^rack-|^ground|^floor/.test(p) && !scenery);
            assert.deepEqual(lacks, [], `${name}: "${step}" keeps its ground and marks`);
            const drawn = (kind) => page.lastDraw().parts.some((p) => kind.test(p));
            for (const kind of KINDS[pack] || []) if (want[step].parts.some((p) => kind.test(p))) await until(() => drawn(kind), `${name}: "${step}" draws a stand-in for ${kind}`);
          }
          seen(step);
        });
      }
    }
    // Every draw the player could see, and the draw under every cover that came off, held every tree.
    const without = state !== 'held' && pack === 'pine' ? 'scots-pine' : null;
    for (const draw of page.draws()) if (!draw.covered) { draws += 1; assert.ok(whole(draw, without), `${name}: a visible draw lacked a tree`); }
    for (const draw of page.reveals()) assert.ok(draw && whole(draw, without), `${name}: the cover came off without a whole draw`);
  } finally {
    console.error = realError;
    page.close();
  }
  const other = logged.filter((l) => !l.startsWith('Woodland pack unavailable: ' + pack) && !l.startsWith('Woodland view unavailable'));
  assert.deepEqual(other, [], name + ': nothing else is logged');
  console.log(`PASS ${name} (${draws} visible draws)`);
}

if (opt('part') || opt('only')) {
  const [part, parts] = (opt('part') || '0/1').split('/').map(Number);
  let failed = 0;
  for (const [i, row] of rows.entries()) {
    if (i % parts !== part || (opt('only') && !nameOf(row).includes(opt('only')))) continue;
    try { await run(row); } catch (e) { failed += 1; console.log(`FAIL ${nameOf(row)}: ${e.message.slice(0, 1500)}`); }
  }
  if (opt('digest')) writeFileSync(opt('digest') + (opt('part') ? '.' + part : ''), JSON.stringify(digest, null, 1));
  process.exit(failed ? 1 : 0);
}
// Each process takes a few rows (every page keeps its own copy of the models in memory), three processes at a time.
const PARTS = 9;
const queue = Array.from({ length: PARTS }, (_, i) => i), bad = [];
await Promise.all([0, 1, 2].map(async () => {
  for (let part; (part = queue.shift()) !== undefined;) {
    const code = await new Promise((done) => {
      spawn(process.execPath, [fileURLToPath(import.meta.url), '--part', part + '/' + PARTS, ...args], { stdio: 'inherit' }).on('exit', done);
    });
    if (code) bad.push(part);
  }
}));
assert.deepEqual(bad, [], 'every row passes');
console.log(`VIEW25D-PACKS-TABLE PASS: ${rows.length} rows, ${Object.keys(ACTIONS).length + 4} steps each`);
