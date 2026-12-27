// Real browser: species that were not in the opening stand must appear correctly, whatever their model files do (2026-12-26).
// Every case opens a two-rack Sitka stand on a fresh page, then starts Scenario 2 (Scots pine, oak, beech and Sitka) in that
// same page, the way the Starting Menu does:
//   normal          first frame shown = the finished woodland, to the pixel; the idle read-ahead never redraws it
//   slow            every new model file takes 2 s: the stand stays covered until all of its trees can be drawn
//   failed          the first read of every new model file fails: the page recovers by itself and says nothing false
//   sitkaforms      the Sitka display forms fail while the page opens: the stand-in models are drawn, then the forms
// The Scenario 2 picture of the slow and failed cases must be identical to the normal one.
// Usage: node late-species-browser.mjs [--ui-dll <dll>] [--viewport 1920x1080]
//        [--only normal,slow,failed,sitkaforms] [--out <dir for the pictures>]
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from '../perf-p1p2-20261226/stands.mjs';
import { seedStand } from './seed-stand.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll'));
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);
const { withFreshServer } = await import('../shared/chromium-boot.mjs');
const { evalJs, launchBrowser, sleep, waitFor, waitIdle } = await import('../perf-p1p2-20261226/browser-kit.mjs');

// Runs before the page's scripts. __packs[name] = { slow: ms } or { fail: true } applies to the next read of that model file.
// __first is the first woodland frame, read straight after it was drawn; __bare counts painted frames that showed a stand with
// a hidden tree species.
function control(packs) {
  globalThis.__packs = packs;
  globalThis.__reads = [];
  globalThis.__used = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const name = /\/packs\/([^/]+)\.bin/.exec(String(url))?.[1];
    if (name) globalThis.__reads.push(name);
    const rule = name && globalThis.__packs[name];
    if (rule) {
      delete globalThis.__packs[name];
      globalThis.__used.push(name);
      if (rule.fail) throw new TypeError('Failed to fetch');
      await new Promise((r) => setTimeout(r, rule.slow));
    }
    return real(url, init);
  };
  const fence = WebGL2RenderingContext.prototype.fenceSync;
  WebGL2RenderingContext.prototype.fenceSync = function (...a) {
    globalThis.__first ??= this.canvas.toDataURL();
    return fence.apply(this, a);
  };
}
const watch = `(async () => {
  const { getActiveView25dDiagnostics } = await import(new URL('multi/map/view25d/adapter.js', location.href));
  globalThis.__bare = [];
  const look = () => {
    if (!document.querySelector('.view25d-veil')) {
      const hidden = (getActiveView25dDiagnostics()?.species || []).filter((s) => s.renderPath === 'hidden').map((s) => s.speciesId);
      if (hidden.length) globalThis.__bare.push(hidden.join());
    }
    requestAnimationFrame(look);
  };
  look();
})()`;
const view = (send, body) => evalJs(send, `(async () => {
  const d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics();
  ${body}
})()`);
const uncovered = `Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && !document.querySelector('.view25d-veil')`;
const species = (send) => view(send, 'return Object.fromEntries(d.species.map((s) => [s.speciesId, [s.renderPath, d.assets.livingDrawSource[s.speciesId]].join(" ")]));');
// Draws once more and reads the picture in the same task. The camera is set first, so all cases look the same way.
const picture = (send, aim = true) => view(send, `
  ${aim ? 'd.frameWorldPoint(30, 0, 30, { polarDeg: 42, azimuthDeg: 22, zoom: 1.4 });' : ''}
  d.readCanvasPixels([]);
  return document.querySelector('#view25d-host canvas').toDataURL();`);
const drawnAs = { 'sitka-spruce': 'asset forms', 'scots-pine': 'asset pine', 'sessile-oak': 'asset forms', beech: 'asset forms' };
const wholeStand = `(async () => {
  const d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics();
  const want = ${JSON.stringify(drawnAs)};
  return ${uncovered} && ['scots-pine', 'sessile-oak', 'beech', 'sitka-spruce'].every((id) =>
    d.species.some((s) => s.speciesId === id && s.renderPath + ' ' + d.assets.livingDrawSource[id] === want[id]));
})()`;

const openPage = (packs, run) => withFreshServer(async ({ baseUrl }) => {
  await seedStand(baseUrl, BENCH_STANDS[0].newWoodlandBody);
  const { send, on, close } = await launchBrowser(W, H);
  const errors = [];
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone({ send });
    on('Runtime.exceptionThrown', (ev) => errors.push(ev.exceptionDetails.exception?.description || ev.exceptionDetails.text));
    on('Runtime.consoleAPICalled', (ev) => { if (ev.type === 'error') errors.push(ev.args.map((a) => a.value ?? a.description).join(' ')); });
    on('Log.entryAdded', ({ entry }) => { if (entry.level === 'error') errors.push(entry.text + ' ' + (entry.url || '')); });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${control})(${JSON.stringify(packs)})` });
    await send('Page.navigate', { url: baseUrl + 'multi' });
    await waitFor(send, uncovered, 'woodland shown');
    assert.match(await evalJs(send, `(() => { const gl = document.querySelector('#view25d-host canvas').getContext('webgl2');
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`), /UHD.*630/, 'real GPU');
    await evalJs(send, watch);
    await dismissIntroOpening({ send }, { appearMs: 400 }).catch(() => {});
    await closeStartMenuToWoodland({ send }, { timeoutMs: 10000 }).catch(() => {});
    const startScenarioTwo = () => evalJs(send, `(async () => (await import(new URL('multi/panels/extraction-rack.js', location.href))).startScenarioTwo(async () => true))()`);
    return await run({ send, errors, startScenarioTwo });
  } finally {
    await close();
  }
}, { label: 'late-species' });
const noBareFrame = async (send, label) => assert.deepEqual(await evalJs(send, '__bare'), [], label + ': no painted frame lacked a species');
// Pictures are long data: URLs, so a failure must not print them.
const same = (a, b, label) => assert.ok(a === b, label);
const say = (text) => console.log(`PASS [${W}x${H}] ${text}`);


const late = ['pine', 'oakforms', 'beechforms'];
const lateCase = (label, rule) => openPage(Object.fromEntries(late.map((name) => [name, rule])), async ({ send, errors, startScenarioTwo }) => {
  assert.equal(await startScenarioTwo(), true);
  let before = '';
  if (label === 'slow') {
    assert.equal(await evalJs(send, uncovered), false, 'the stand is covered while its trees are being read');
  } else {
    await waitFor(send, uncovered + ' && __used.length === 3', 'stand shown without the failed models', 15000);
    before = '; before the retry ' + JSON.stringify(await species(send));
  }
  await waitFor(send, wholeStand, label + ': Scenario 2 with every species', 30000);
  await waitIdle(send);
  assert.deepEqual((await evalJs(send, '__used')).sort(), [...late].sort(), label + ': the rule reached every new model file');
  if (label === 'slow') {
    await noBareFrame(send, label);
    assert.deepEqual(errors, []);
  } else assert.ok(errors.length === 3 && errors.every((e) => e.startsWith('Woodland pack unavailable: ')), 'only the three failed reads are logged: ' + errors.join(' | '));
  say(`${label}: every species drawn with its own models${before}`);
  return { mixed: await picture(send) };
});

const cases = {
  normal: () => openPage({}, async ({ send, errors, startScenarioTwo }) => {
    const reads = await evalJs(send, '__reads');
    assert.ok(!reads.includes('pine') && !reads.includes('sitka-spruce'), 'models the opening stand does not draw are not read: ' + reads);
    const draws = await view(send, 'return d.renderCount;');
    await waitFor(send, `['pine', 'sitka-spruce'].every((n) => __reads.includes(n))`, 'idle read-ahead', 20000);
    await sleep(1500);
    assert.equal(await view(send, 'return d.renderCount;'), draws, 'the idle read-ahead does not redraw the stand');
    assert.ok(await evalJs(send, `__first.length > 100000`), 'the first frame was read');
    same(await picture(send, false), await evalJs(send, '__first'), 'the first frame shown is the finished woodland');
    say('first frame is complete and identical later; idle read-ahead redraws nothing');
    const sitka = await picture(send);
    assert.equal(await startScenarioTwo(), true);
    await waitFor(send, wholeStand, 'Scenario 2 with every species');
    await waitIdle(send);
    await noBareFrame(send, 'normal');
    assert.deepEqual(errors, []);
    say('normal: ' + JSON.stringify(await species(send)));
    return { sitka, mixed: await picture(send) };
  }),
  slow: () => lateCase('slow', { slow: 2000 }),
  failed: () => lateCase('failed', { fail: true }),
  sitkaforms: () => openPage({ sitkaforms: { fail: true } }, async ({ send, errors }) => {
    assert.equal((await species(send))['sitka-spruce'], 'asset trees', 'opened with the stand-in Sitka models');
    await waitFor(send, `(async () => (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics().assets.livingDrawSource['sitka-spruce'] === 'forms')()`, 'display forms after the retry', 20000);
    await sleep(300);
    await noBareFrame(send, 'sitkaforms');
    assert.ok(errors.length === 1 && errors[0].startsWith('Woodland pack unavailable: sitkaforms'), 'one logged failure: ' + errors.join(' | '));
    say('sitkaforms failed while opening: stand-in models first, then the display forms');
    return { sitka: await picture(send) };
  }),
};

// Two pages at a time, each with its own server.
const wanted = opt('only') ? opt('only').split(',') : Object.keys(cases);
const pictures = {};
const queue = [...wanted];
const errors = [];
await Promise.all([0, 1].map(async () => {
  for (let name; (name = queue.shift());) await cases[name]().then((r) => { pictures[name] = r; }, (e) => errors.push(new Error(name + ': ' + e.message, { cause: e })));
}));
if (opt('out')) for (const [name, set] of Object.entries(pictures)) for (const [stand, url] of Object.entries(set)) {
  writeFileSync(join(opt('out'), `${name}-${stand}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
if (errors.length) throw errors[0];
if (wanted.length === Object.keys(cases).length) {
  same(pictures.slow.mixed, pictures.normal.mixed, 'slow: the finished picture is the normal one');
  same(pictures.failed.mixed, pictures.normal.mixed, 'failed: the finished picture is the normal one');
  // Forms that arrive later are drawn in another order, which flips a few pixels where two surfaces meet. The page did the
  // same before this work (base 6e384710b gives this very picture: 7 pixels, at most 14 of 255 steps).
  const { send, close } = await launchBrowser(W, H);
  const [count, steps] = await evalJs(send, `(async (urls) => {
    const [a, b] = await Promise.all(urls.map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
      c.drawImage(image, 0, 0);
      return c.getImageData(0, 0, image.width, image.height).data;
    }));
    let count = 0, steps = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
      if (d) { count++; steps = Math.max(steps, d); }
    }
    return [count, steps];
  })(${JSON.stringify([pictures.sitkaforms.sitka, pictures.normal.sitka])})`).finally(close);
  assert.ok(count <= 20 && steps <= 16, `sitkaforms: the recovered picture is the normal one (${count} pixels differ, by up to ${steps})`);
  say(`slow and failed pictures identical to normal; the recovered Sitka picture differs in ${count} pixels by up to ${steps} of 255 steps`);
}
console.log(`LATE-SPECIES PASS (${W}x${H})`);
