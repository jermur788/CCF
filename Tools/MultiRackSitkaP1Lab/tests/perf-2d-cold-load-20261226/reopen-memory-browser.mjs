// Real browser: opening and closing the 2.5D view again and again must not keep more memory than the old build (2026-12-27).
//   whole     15 times: open, wait until the woodland is shown, close
//   early     15 times: open and close again while it is still opening (after 0 to 350 ms, so also inside its two short pauses)
// After each group the page collects garbage and this script reads the JavaScript heap, live WebGL contexts, the WebGL objects
// made but never deleted by contexts that are still alive, the page's nodes and its event listeners.
// Usage: node reopen-memory-browser.mjs --build base=<sitkap1-ui.dll> --build new=<sitkap1-ui.dll> [--viewport 1280x720] [--out file.json]
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { withFreshServer } from '../shared/chromium-boot.mjs';
import { evalJs, launchBrowser, sleep, waitFor } from '../perf-p1p2-20261226/browser-kit.mjs';
import { seedStand } from './seed-stand.mjs';
import { BENCH_STANDS } from '../perf-p1p2-20261226/stands.mjs';
import { standFrames } from './view25d-frames.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
const [W, H] = opt('viewport', '1280x720').split('x').map(Number);
const builds = args.flatMap((a, i) => (a === '--build' ? [args[i + 1]] : [])).map((s) => [s.slice(0, s.indexOf('=')), resolve(s.slice(s.indexOf('=') + 1))]);

// Runs before the page's scripts: remembers every WebGL context weakly and how many of its objects are still undeleted.
function count() {
  globalThis.__contexts = [];
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const gl = get.call(this, kind, ...rest);
    if (gl && /webgl/.test(kind) && !gl.__live) { gl.__live = { n: 0 }; globalThis.__contexts.push(new WeakRef(gl)); }
    return gl;
  };
  const p = WebGL2RenderingContext.prototype;
  for (const thing of ['Buffer', 'Texture', 'Program', 'Framebuffer', 'Renderbuffer', 'VertexArray']) {
    const make = p['create' + thing], drop = p['delete' + thing];
    p['create' + thing] = function () { if (this.__live) this.__live.n++; return make.call(this); };
    p['delete' + thing] = function (o) { if (o && this.__live) this.__live.n--; return drop.call(this, o); };
  }
}

async function measure(dll) {
  return withFreshServer(async ({ baseUrl }) => {
    await seedStand(baseUrl, BENCH_STANDS[0].newWoodlandBody);
    const { send, on, close } = await launchBrowser(W, H);
    const errors = [];
    try {
      await send('Page.enable');
      await send('Runtime.enable');
      await send('HeapProfiler.enable');
      await send('Performance.enable');
      await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
      await seedTutorialOpeningNone({ send });
      on('Runtime.exceptionThrown', (ev) => errors.push(ev.exceptionDetails.exception?.description || ev.exceptionDetails.text));
      on('Runtime.consoleAPICalled', (ev) => { if (ev.type === 'error') errors.push(ev.args.map((a) => a.value ?? a.description).join(' ')); });
      await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${count})()` });
      await send('Page.navigate', { url: baseUrl + 'multi' });
      await waitFor(send, `Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && !document.querySelector('.view25d-veil')`, 'woodland shown');
      await sleep(6000); // the page's own idle reads are over
      // The stand the page test host uses, once with every species and once with Sitka only.
      await evalJs(send, `(async () => {
        const A = await import(new URL('multi/map/view25d/adapter.js', location.href));
        const frames = ${JSON.stringify([standFrames().everything, standFrames().sitka])};
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:600px;z-index:9';
        document.body.append(host);
        globalThis.__cycle = async (i, closeAfter) => {
          const view = A.createView25dRenderer();
          view.mount(host, { initialFrame: frames[i % 2] });
          const end = performance.now() + (closeAfter ?? 20000);
          const shown = () => host.querySelector('canvas') && !host.querySelector('.view25d-veil') && !document.querySelector('.view25d-veil');
          while (performance.now() < end && (closeAfter !== null || !shown())) await new Promise((r) => setTimeout(r, 10));
          const ok = Boolean(shown());
          if (closeAfter === null) await new Promise((r) => setTimeout(r, 120));
          view.destroy();
          return ok;
        };
        return true;
      })()`);
      const look = async () => {
        await sleep(1500);
        for (let i = 0; i < 4; i++) { await send('HeapProfiler.collectGarbage'); await sleep(150); }
        const { metrics } = await send('Performance.getMetrics');
        const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
        const gl = await evalJs(send, `(() => { const live = __contexts.map((r) => r.deref()).filter(Boolean); return { made: __contexts.length, live: live.length, objects: live.reduce((t, g) => t + g.__live.n, 0) }; })()`);
        return { heapMB: Number((m.JSHeapUsedSize / 1048576).toFixed(1)), nodes: m.Nodes, listeners: m.JSEventListeners, contexts: gl.live, glObjects: gl.objects, made: gl.made };
      };
      const rows = {};
      for (let i = 0; i < 3; i++) assert.ok(await evalJs(send, `__cycle(${i}, null)`), 'woodland shown on opening ' + i);
      rows['after 3'] = await look();
      for (let i = 0; i < 15; i++) assert.ok(await evalJs(send, `__cycle(${i}, null)`), 'woodland shown on reopening ' + i);
      rows['15 more, whole'] = await look();
      for (let i = 0; i < 15; i++) await evalJs(send, `__cycle(${i}, ${i * 25})`);
      rows['15 more, early'] = await look();
      assert.ok(await evalJs(send, `__cycle(0, null)`), 'opens normally afterwards');
      assert.deepEqual(errors, [], 'no page errors');
      return rows;
    } finally {
      await close();
    }
  }, { label: 'memory', dll });
}

const result = {};
for (const [label, dll] of builds) {
  result[label] = await measure(dll);
  for (const [when, row] of Object.entries(result[label])) console.log(`${label.padEnd(5)} ${when.padEnd(15)} ${JSON.stringify(row)}`);
}
if (opt('out')) writeFileSync(opt('out'), JSON.stringify(result, null, 1));
const grew = (rows) => rows['15 more, early'].heapMB - rows['after 3'].heapMB;
const last = (rows) => rows['15 more, early'];
if (result.base && result.new) {
  assert.ok(grew(result.new) <= grew(result.base) + 3, `heap growth over 30 openings: ${grew(result.new).toFixed(1)} MB, base ${grew(result.base).toFixed(1)} MB`);
  for (const key of ['nodes', 'listeners', 'contexts', 'glObjects']) assert.ok(last(result.new)[key] <= last(result.base)[key] * 1.05 + 2, `${key}: ${last(result.new)[key]}, base ${last(result.base)[key]}`);
}
console.log('REOPEN-MEMORY PASS');
