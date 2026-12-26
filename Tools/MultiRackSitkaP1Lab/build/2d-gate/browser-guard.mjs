// Renderer check for browser-guard.sh: start Chromium, read its WebGL renderer and say whether it is hardware.
// It only reads browsers it starts itself, never the guarded command's own browser.
// Uses the debugging pipe, so it opens no port and needs no Playwright.
//   node browser-guard.mjs host <browser> <new profile folder>
//     Uses the test drivers' own graphics flags.
//   node browser-guard.mjs launch <path> <new profile folder> <marker name>
//     Starts a match for a browser the guarded command started, described by <path>.program, <path>.arguments and <path>.environment.
//     The marker is the variable browser-guard.sh tracks processes by. It is reset, so this browser counts as a check.
// Exit codes: 0 hardware, 2 software, 3 unknown or unreadable. browser-guard.sh sets the time limit.
import { spawn } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|swrast|\bsoftware\b|microsoft basic render/i;
// Words that name no graphics device. Browsers report strings such as "WebKit WebGL" when they hide the real one.
const NOT_A_DEVICE = /webkit|webgl|mozilla|angle|opengl|vulkan|generic|unknown|renderer|undefined|null|none|\bes\b/gi;

// Takes the unmasked and the plain renderer strings. Returns 'software', 'hardware' or 'unknown'.
export function classifyRenderer(...names) {
  const texts = names.filter((name) => typeof name === 'string');
  if (texts.some((text) => SOFTWARE.test(text))) return 'software';
  return texts.some((text) => /[a-z]/i.test(text.replace(NOT_A_DEVICE, ''))) ? 'hardware' : 'unknown';
}

const splitNul = (text) => text.split('\0').filter(Boolean);

// Reads a browser launch that browser-guard.sh recorded.
export function readLaunch(path, marker) {
  const read = (name) => readFileSync(`${path}.${name}`, 'utf8');
  const env = {};
  for (const entry of splitNul(read('environment'))) {
    const at = entry.indexOf('=');
    if (at > 0) env[entry.slice(0, at)] = entry.slice(at + 1);
  }
  env[marker] = 'probe';
  return {
    browser: read('program'),
    // A browser with a visible window is repeated far off screen, so it does not cover the command's own window.
    args: [...splitNul(read('arguments')), '--no-first-run', '--no-default-browser-check', '--window-size=640,360',
      '--window-position=-4000,-4000'],
    env,
  };
}

const READ_RENDERER = `(() => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return { unmasked: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL), plain: gl.getParameter(gl.RENDERER) };
})()`;

async function readRenderer({ browser, args, env }, profile) {
  const child = spawn(browser, [...args, '--remote-debugging-pipe', '--user-data-dir=' + profile],
    { env, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const pending = new Map();
  const ended = new Promise((_, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => reject(new Error(`the browser stopped early (exit ${code ?? signal})`)));
    child.stdio[3].on('error', reject);
    child.stdio[4].on('error', reject);
  });
  let buffer = '';
  child.stdio[4].setEncoding('utf8').on('data', (data) => {
    const messages = (buffer + data).split('\0');
    buffer = messages.pop();
    for (const message of messages) {
      const reply = JSON.parse(message);
      pending.get(reply.id)?.(reply);
    }
  });
  const send = (method, params, sessionId) => new Promise((resolve, reject) => {
    const id = pending.size + 1;
    pending.set(id, (reply) => (reply.error ? reject(new Error(`${method}: ${reply.error.message}`)) : resolve(reply.result)));
    child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
  const read = async () => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const { result } = await send('Runtime.evaluate', { expression: READ_RENDERER, returnByValue: true }, sessionId);
    return result.value;
  };
  try {
    return await Promise.race([read(), ended]);
  } finally {
    child.kill('SIGKILL'); // A throwaway profile, so there is nothing to save. The guard stops any helper processes.
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  let kind = 'unknown';
  try {
    const [mode, target, profile, marker] = process.argv.slice(2);
    let launch;
    if (mode === 'host') {
      const { chromiumLaunchArgs } = await import('../../tests/shared/chromium-boot.mjs');
      launch = { browser: target, args: chromiumLaunchArgs(640, 360), env: process.env };
    } else if (mode === 'launch') {
      launch = readLaunch(target, marker);
    } else {
      throw new Error(`unknown mode ${mode}`);
    }
    const renderer = await readRenderer(launch, profile);
    kind = classifyRenderer(renderer?.unmasked, renderer?.plain);
    console.error(`browser-guard: WebGL renderer of a browser started by the guard: ${renderer ? renderer.unmasked || renderer.plain || '(empty)' : '(no WebGL)'} [${kind}]`);
  } catch (error) {
    console.error(`browser-guard: renderer check failed: ${error.message}`);
  }
  process.exit({ hardware: 0, software: 2, unknown: 3 }[kind]);
}
