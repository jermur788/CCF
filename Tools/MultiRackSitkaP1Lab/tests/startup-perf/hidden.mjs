// Use real Chrome tabs over the debugging pipe. Playwright's focus emulation keeps background pages visible.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { prepare } from './stand.mjs';

await withFreshServer(async ({ baseUrl, url, scratch }) => {
  await prepare(baseUrl, false);
  const child = spawn(process.env.CHROME, [...chromiumLaunchArgs(1280, 720),
    '--remote-debugging-pipe', '--user-data-dir=' + scratch + '/profile'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const exit = once(child, 'exit');
  let id = 0, buffer = '';
  const pending = new Map();
  child.stdio[4].setEncoding('utf8').on('data', data => {
    const messages = (buffer + data).split('\0');
    buffer = messages.pop();
    for (const message of messages) {
      const reply = JSON.parse(message);
      pending.get(reply.id)?.(reply);
      pending.delete(reply.id);
    }
  });
  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      pending.set(++id, reply => reply.error ? reject(Error(reply.error.message)) : resolve(reply.result));
      child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const read = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)).result.value;
    await send('Target.createTarget', { url: 'about:blank' });
    await send('Page.navigate', { url }, sessionId);
    for (let i = 0; i < 150 && !await read('document.querySelector(".view25d-veil") !== null'); i++) await sleep(100);
    assert.equal(await read('document.hidden && !!document.querySelector(".view25d-veil")'), true);
    await sleep(32000);
    assert.equal(await read('document.hidden'), true);
    await send('Target.activateTarget', { targetId });
    for (let i = 0; i < 150 && await read('!!document.querySelector(".view25d-veil")'); i++) await sleep(100);
    const result = await read(`(async function () {
      const adapter = await import(new URL('multi/map/view25d/adapter.js', location.href));
      const d = adapter.getActiveView25dDiagnostics();
      const gl = document.querySelector('.view25d-canvas')?.getContext('webgl2');
      return { hidden: document.hidden, trees: d?.assets.treeLayer?.bySpecies['sitka-spruce'].drawnBatches, notice: !document.querySelector('#view25d-notice').hidden,
        veil: !!document.querySelector('.view25d-veil'), gpu: gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) };
    })()`);
    console.log('After 32 seconds hidden', result);
    assert.ok(!result.hidden && !result.notice && !result.veil && result.gpu && result.trees > 0);
  } finally {
    await send('Browser.close');
    await exit;
  }
});
