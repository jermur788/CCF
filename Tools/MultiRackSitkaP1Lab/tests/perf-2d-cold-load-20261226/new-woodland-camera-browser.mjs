// Real browser: Scenario 2 started while the first woodland is still opening must be framed like Scenario 2 (2026-12-27).
// Opens the two-rack Sitka stand with its display forms held back, starts Scenario 2, holds the reply with its racks, lets the
// Sitka forms in and hands the reply over exactly in the second pause of the first build (after its last shader request).
// The first camera shown must be the one Reset View gives, and the one of a page opened on Scenario 2.
// Usage: node new-woodland-camera-browser.mjs [--ui-dll <dll>] [--viewport 1920x1080]
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from '../perf-p1p2-20261226/stands.mjs';
import { seedStand } from './seed-stand.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll'));
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);
const { withFreshServer } = await import('../shared/chromium-boot.mjs');
const { evalJs, launchBrowser, waitFor } = await import('../perf-p1p2-20261226/browser-kit.mjs');

// Runs before the page's scripts. Only the adapter's zero-delay pauses are changed: the second one after the forms are released
// lets the held reply in and goes on once the page has taken Scenario 2.
function control() {
  if (sessionStorage.getItem('__plain')) return; // the comparison opening
  const c = globalThis.__late = { pauses: 0, released: false, holdRacks: false, held: false, started: false, inPause: false };
  let openForms, openReply;
  const forms = new Promise((r) => { openForms = r; });
  const reply = new Promise((r) => { openReply = r; });
  c.release = () => { c.released = true; openForms(); };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (/\/packs\/sitkaforms\.bin/.test(String(url))) await forms;
    const answer = await realFetch(url, init);
    if (!c.holdRacks || c.held || !/api\/multi\/stand\?.*lanes=/.test(String(url))) return answer;
    const text = await answer.text(); // the whole reply is here before it is held
    c.held = true;
    await reply;
    return new Response(text, { status: answer.status, headers: answer.headers });
  };
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...rest) => {
    if (!c.released || ms !== 0 || c.pauses >= 2 || !/view25d\/adapter\.js/.test(new Error().stack) || ++c.pauses !== 2) return realTimeout(fn, ms, ...rest);
    openReply();
    const goOn = () => {
      if (!c.started) return realTimeout(goOn, 0);
      c.inPause = true;
      return fn(...rest);
    };
    return realTimeout(goOn, 0);
  };
}
const uncovered = `Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && !document.querySelector('.view25d-veil')`;
const camera = (send) => evalJs(send, `(async () => {
  const { visibleHeightM, zoom, target, position } = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics().camera;
  return { visibleHeightM: Number(visibleHeightM.toFixed(2)), zoom, target, position };
})()`);

await withFreshServer(async ({ baseUrl }) => {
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
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${control})()` });
    await send('Page.navigate', { url: baseUrl + 'multi' });
    await waitFor(send, `Boolean(globalThis.__late && document.querySelector('.view25d-veil'))`, 'first woodland being prepared');
    await dismissIntroOpening({ send }, { appearMs: 400 }).catch(() => {});
    await evalJs(send, `(async () => {
      const { startScenarioTwo } = await import(new URL('multi/panels/extraction-rack.js', location.href));
      __late.holdRacks = true;
      startScenarioTwo(async () => true).then((ok) => { __late.started = ok; });
    })()`);
    await waitFor(send, '__late.held', 'Scenario 2 reply held');
    await evalJs(send, '__late.release()');
    await waitFor(send, `__late.inPause && ${uncovered}`, 'Scenario 2 shown', 30000);
    const first = await camera(send);
    await evalJs(send, `document.getElementById('zoom-fit').click()`);
    const reset = await camera(send);
    await evalJs(send, `sessionStorage.setItem('__plain', '1')`);
    await send('Page.reload');
    await waitFor(send, `!globalThis.__late && ${uncovered}`, 'Scenario 2 opened normally', 30000);
    const normal = await camera(send);
    console.log(JSON.stringify({ first, reset, normal }, null, 1));
    assert.ok(normal.visibleHeightM > 100, 'Scenario 2 is the wide view');
    assert.deepEqual(first, normal, 'the first camera shown is the one of a normal opening of Scenario 2');
    assert.deepEqual(reset, normal, 'Reset View changes nothing');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
}, { label: 'new-woodland-camera' });
console.log(`NEW-WOODLAND-CAMERA PASS (${W}x${H})`);
