// Real browser: a model file the stand does not need must never change what is shown, whatever the player does while it is
// still being read, after it arrives or after it fails (2026-12-27). A Sitka stand leaves out Scots pine and the 19 MB
// stand-in Sitka models when it opens and reads them later, in idle time.
//   report    the reviewer's case: Overlays, Light Guide while the stand-in models are still being read, then None
//   walk      the same round of real clicks (marks, overlays, lenses, racks, overhead, cutting, the next year) on four pages:
//             both files arrive | the stand-ins are held back | pine is held back | both fail. All pictures must be the same.
// Usage: node idle-models-browser.mjs [--ui-dll <dll>] [--viewport 1920x1080] [--only report,arrive,hold-sitka,hold-pine,fail]
//        [--hashes <file.json>]   the hash of every picture, to compare the "arrive" round with another build
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from '../perf-p1p2-20261226/stands.mjs';
import { seedStand } from './seed-stand.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll'));
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);
const { findVisibleStandTree, withFreshServer } = await import('../shared/chromium-boot.mjs');
const { clickAt, evalJs, launchBrowser, sleep, waitFor } = await import('../perf-p1p2-20261226/browser-kit.mjs');
const say = (text) => console.log(`PASS [${W}x${H}] ${text}`);

// Runs before the page's scripts: hold[name] keeps that model file back until __release(name); fail[name] refuses every read.
function control({ hold, fail }) {
  globalThis.__reads = [];
  globalThis.__bare = [];
  const gates = Object.fromEntries(hold.map((name) => { let open; const gate = new Promise((r) => { open = r; }); return [name, { gate, open }]; }));
  globalThis.__release = (name) => gates[name].open();
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const name = /\/packs\/([^/]+)\.bin/.exec(String(url))?.[1];
    if (name) globalThis.__reads.push(name);
    if (fail.includes(name)) throw new TypeError('Failed to fetch');
    if (gates[name]) await gates[name].gate;
    return real(url, init);
  };
}
// Counts painted frames that showed the stand with a tree species missing.
const watch = `(async () => {
  const { getActiveView25dDiagnostics } = await import(new URL('multi/map/view25d/adapter.js', location.href));
  const look = () => {
    const hidden = document.querySelector('.view25d-veil') ? [] : (getActiveView25dDiagnostics()?.species || []).filter((s) => s.renderPath === 'hidden').map((s) => s.speciesId);
    if (hidden.length) globalThis.__bare.push(hidden.join());
    requestAnimationFrame(look);
  };
  look();
})()`;
const read = (send, x) => evalJs(send, `(async () => { const s = await import(new URL('multi/store.js', location.href));
  const d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics(); return (${x}); })()`);
const uncovered = `Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && !document.querySelector('.view25d-veil')`;

const openPage = ({ hold = [], fail = [] }, run) => withFreshServer(async ({ baseUrl }) => {
  await seedStand(baseUrl, BENCH_STANDS[0].newWoodlandBody);
  const { send, on, close } = await launchBrowser(W, H);
  const errors = [];
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone({ send });
    on('Runtime.exceptionThrown', (ev) => errors.push(ev.exceptionDetails.exception?.description || ev.exceptionDetails.text));
    on('Runtime.consoleAPICalled', (ev) => { if (ev.type === 'error') errors.push(ev.args.map((a) => a.value ?? a.description).join(' ')); });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${control})(${JSON.stringify({ hold, fail })})` });
    await send('Page.navigate', { url: baseUrl + 'multi' });
    await waitFor(send, uncovered, 'woodland shown');
    assert.match(await evalJs(send, `(() => { const gl = document.querySelector('#view25d-host canvas').getContext('webgl2');
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`), /UHD.*630/, 'real GPU');
    await evalJs(send, watch);
    await dismissIntroOpening({ send }, { appearMs: 400 }).catch(() => {});
    await closeStartMenuToWoodland({ send }, { timeoutMs: 10000 }).catch(() => {});
    const settled = async () => {
      for (const end = Date.now() + 30000; ; await sleep(50)) {
        if (await read(send, `!s.state.busy && !document.querySelector('.view25d-veil') && !s.state.treeHistory?.pending &&
          (!s.state.competitionTarget || s.currentReport()?.targetTreeId === s.state.competitionTarget.treeId)`)) break;
        assert.ok(Date.now() < end, 'page settled');
      }
      await sleep(250);
    };
    // Draws once more and reads the woodland in the same task.
    const picture = async () => {
      await settled();
      const url = await read(send, `(d.readCanvasPixels([]), document.querySelector('#view25d-host canvas').toDataURL())`);
      return createHash('sha256').update(url).digest('hex');
    };
    const click = async (selector) => {
      assert.ok(await evalJs(send, `(() => { const n = document.querySelector(${JSON.stringify(selector)}); if (!n || n.disabled) return false;
        n.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return true; })()`), 'could not click ' + selector);
      await sleep(30);
      await settled();
    };
    const started = (name) => waitFor(send, `__reads.includes('${name}')`, 'idle read of ' + name, 20000);
    const arrived = (name) => waitFor(send, `(async () => (await import(new URL('multi/map/view25d/packs.js', location.href))).hasPack('${name}'))()`, name + ' arrived', 20000);
    return await run({ send, errors, picture, click, started, arrived, settled });
  } finally {
    await close();
  }
}, { label: 'idle-models' });

const noBare = async (send, label) => assert.deepEqual([...new Set(await evalJs(send, '__bare'))], [], label + ': no painted frame lacked a species');

async function report() {
  await openPage({ hold: ['sitka-spruce'] }, async ({ send, errors, picture, click, started, arrived }) => {
    await started('sitka-spruce');
    const plain = await picture();
    await click('#overlays-toggle');
    await click('[data-overlay-choice="light"]');
    const during = await picture();
    const sitka = () => read(send, `d.species.find((s) => s.speciesId === 'sitka-spruce').renderPath`);
    const shown = await sitka();
    await evalJs(send, `__release('sitka-spruce')`);
    await arrived('sitka-spruce');
    await sleep(1500);
    const after = await picture();
    const shownAfter = await sitka();
    await click('[data-overlay-choice="off"]');
    const off = await picture();
    await click('[data-overlay-choice="light"]');
    const again = await picture();
    assert.deepEqual([shown, shownAfter], ['asset', 'asset'], 'Sitka drawn during the read and after it');
    await noBare(send, 'report');
    assert.ok(during === again && after === again && off === plain && during !== plain, 'Light Guide looks the same during the read, after it and when chosen again');
    assert.deepEqual(errors, []);
  });
  say('report: Light Guide keeps every tree while the stand-in models are read and afterwards');
}

// The round of clicks. Returns [name, hash] for every step.
const walk = (label, rules, first) => openPage(rules, async ({ send, errors, picture, click, started, arrived }) => {
  for (const name of first) await started(name);
  if (!first.length) for (const name of ['pine', 'sitka-spruce']) await arrived(name);
  const shots = [];
  const shot = async (name) => shots.push([name, await picture()]);
  const pick = async (lane, test) => {
    const t = await findVisibleStandTree({ send }, lane, test);
    assert.ok(t, 'a visible tree in ' + lane);
    await clickAt(send, t.x, t.y);
    await waitFor(send, `(async () => (await import(new URL('multi/store.js', location.href))).selectedId() === '${t.treeId}')()`, 'selected ' + t.treeId);
    return t;
  };
  const overlays = async (when) => {
    for (const id of ['light', 'undergrowth', 'seedlings', 'off']) {
      if (await evalJs(send, `document.querySelector('[data-overlay-choice="${id}"]').hidden`)) continue;
      await click(`[data-overlay-choice="${id}"]`);
      await shot(when + ' overlay ' + id);
    }
  };
  const free = (q) => 't.isLiving && !area.cropTreeIds.includes(t.treeId) && !area.habitatTreeIds.includes(t.treeId)' + (q ? ` && Math.hypot(t.xm - ${q.xm}, t.zm - ${q.zm}) > 9` : '');
  await shot('start');
  await click('#overlays-toggle');
  await overlays('plain');
  await click('#overlays-toggle');
  const a = await pick('MA-A', free());
  await shot('selected');
  await click('#crop-button');
  await shot('crop');
  await pick('MA-A', free(a));
  await click('#add-reference');
  await shot('fell');
  for (const lens of ['regeneration', 'harvesting', 'habitat', 'woodland']) {
    if (!(await evalJs(send, `(() => { const b = document.querySelector('[data-lens-btn="${lens}"]'); return Boolean(b) && !b.disabled && b.getClientRects().length > 0; })()`))) continue;
    await click(`[data-lens-btn="${lens}"]`);
    await shot('lens ' + lens);
  }
  await click('[data-minimap-lane="MA-B"]');
  await shot('rack b');
  await pick('MA-B', free());
  if (await evalJs(send, `!document.getElementById('habitat-button').hidden`)) await click('#habitat-button');
  await shot('habitat');
  await click('#view25d-crown-opacity');
  await shot('faded crowns');
  await click('#view25d-crown-opacity');
  await click('#workplan-open');
  await click('#approve');
  await click('#execute');
  await shot('worked');
  await click('#advance');
  await waitFor(send, `(async () => (await import(new URL('multi/store.js', location.href))).state.view.source.ecologicalYear > 0)()`, 'next year');
  await shot('next year');
  await click('#overlays-toggle');
  await overlays('next year');
  for (const name of rules.hold || []) {
    const before = shots.at(-1)[1];
    await evalJs(send, `__release('${name}')`);
    await arrived(name);
    await sleep(1000);
    assert.equal(await picture(), before, label + ': the picture stays the same when ' + name + ' arrives');
  }
  await noBare(send, label);
  const allowed = (rules.fail || []).map((name) => 'Woodland pack unavailable: ' + name);
  assert.deepEqual(errors.filter((e) => !allowed.some((start) => e.startsWith(start))), [], label + ': no page errors');
  say(`${label}: ${shots.length} pictures, no frame without its trees`);
  return shots;
});

const cases = {
  report,
  arrive: () => walk('both arrive', {}, []),
  'hold-sitka': () => walk('stand-ins held back', { hold: ['sitka-spruce'] }, ['sitka-spruce']),
  'hold-pine': () => walk('pine held back', { hold: ['pine'] }, ['pine']),
  fail: () => walk('both fail', { fail: ['pine', 'sitka-spruce'] }, ['pine', 'sitka-spruce']),
};
const wanted = opt('only') ? opt('only').split(',') : Object.keys(cases);
const queue = [...wanted];
const rounds = {}, failures = [];
await Promise.all([0, 1].map(async () => {
  for (let name; (name = queue.shift());) await cases[name]().then((r) => { rounds[name] = r; }, (e) => failures.push(new Error(name + ': ' + e.message, { cause: e })));
}));
if (opt('hashes') && rounds.arrive) writeFileSync(opt('hashes'), JSON.stringify(rounds.arrive, null, 1));
for (const name of ['hold-sitka', 'hold-pine', 'fail']) {
  if (!rounds[name] || !rounds.arrive) continue;
  const differ = rounds.arrive.filter(([, hash], i) => rounds[name][i][1] !== hash).map(([step]) => step);
  if (differ.length) failures.push(new Error(`${name}: pictures differ from the page whose files arrived: ${differ.join(', ')}`));
  else say(`${name}: all ${rounds.arrive.length} pictures equal the page whose files arrived`);
}
for (const e of failures) console.error('FAIL ' + e.message);
if (failures.length) process.exit(1);
console.log(`IDLE-MODELS PASS (${W}x${H})`);
