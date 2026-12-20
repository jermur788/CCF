// The two dedicated builder drivers own their CDP clients. This check lifts each driver's own send/evaluate code out of its
// file, connects it to a socket that never answers and proves an evaluation rejects at its limit and leaves no pending
// entry. Before the fix both evaluations were still pending (forever) and kept their pending entry.
// Usage: node tests/shared/cdp-builder-drivers-bounded.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const helper = pathToFileURL(lab + 'tests/shared/cdp-evaluate-timeout.mjs').href;
const silent = { send() {} };
const LIMIT_MS = 30;
const settle = (call) => Promise.race([call.then(() => 'settled', (e) => e.message),
  new Promise((done) => setTimeout(() => done('still pending'), 250))]);
const load = (source) => import('data:text/javascript,' + encodeURIComponent(source));
function slice(text, from, to) {
  const a = text.indexOf(from), b = text.indexOf(to, a);
  assert(a >= 0 && b > a, 'source markers moved: ' + from);
  return text.slice(a, b);
}
let passed = 0;

{
  const file = readFileSync(lab + 'tests/custom-woodland-ui/drive-custom.mjs', 'utf8');
  const code = slice(file, 'class Cdp {', 'async function freePort') + slice(file, 'async function evaluate(cdp', 'async function waitFor(cdp');
  const m = await load(`import { boundedCdpCall } from '${helper}';\n${code}\nexport { Cdp, evaluate };`);
  const cdp = new m.Cdp(silent);
  const outcome = await settle(m.evaluate(cdp, '1', { timeoutMs: LIMIT_MS }));
  assert.match(outcome, /CDP evaluate timed out after 30 ms: Runtime\.evaluate/);
  assert.equal(cdp.pending.size, 0);
  passed++; console.log('PASS custom-woodland-ui/drive-custom.mjs: a lost evaluate reply rejects at its limit; no pending entry left');
}
{
  const file = readFileSync(lab + 'tests/woodland-builder-parity-unlock/browser-check.mjs', 'utf8');
  const code = slice(file, '  const send = ', '  const waitFor = ');
  const m = await load(`import { boundedCdpCall } from '${helper}';\nexport function make(ws) { let seq = 0; const pending = new Map();\n${code}\nreturn { evaluate, pending }; }`);
  const page = m.make(silent);
  const outcome = await settle(page.evaluate('1', { timeoutMs: LIMIT_MS }));
  assert.match(outcome, /CDP evaluate timed out after 30 ms: Runtime\.evaluate/);
  assert.equal(page.pending.size, 0);
  passed++; console.log('PASS woodland-builder-parity-unlock/browser-check.mjs: a lost evaluate reply rejects at its limit; no pending entry left');
}
console.log(passed + ' builder-driver CDP bound checks passed');
