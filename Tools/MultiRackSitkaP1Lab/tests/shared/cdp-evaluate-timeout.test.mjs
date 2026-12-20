// Unit checks for tests/shared/cdp-evaluate-timeout.mjs (no browser): a never-settling evaluation fails at its own limit
// with a message naming the call, settled calls are untouched, and non-evaluate methods are never limited.
// Run: node tests/shared/cdp-evaluate-timeout.test.mjs
import assert from 'node:assert/strict';
import { boundedCdpCall, defaultEvaluateTimeoutMs } from './cdp-evaluate-timeout.mjs';

let passed = 0;
async function check(name, body) {
  await body();
  passed++;
  console.log('PASS', name);
}

await check('a hung Runtime.evaluate rejects at its own limit and names the expression', async () => {
  let dropped = false;
  const started = Date.now();
  await assert.rejects(
    boundedCdpCall('Runtime.evaluate', { expression: 'new Promise(() => {})' }, new Promise(() => {}),
      { timeoutMs: 150, onTimeout: () => { dropped = true; } }),
    /CDP evaluate timed out after 150 ms: Runtime\.evaluate `new Promise\(\(\) => \{\}\)`/);
  const took = Date.now() - started;
  assert.ok(took >= 140 && took < 2000, 'took ' + took + ' ms');
  assert.ok(dropped, 'the pending reply is dropped');
});

await check('callFunctionOn and awaitPromise are limited too', async () => {
  for (const method of ['Runtime.callFunctionOn', 'Runtime.awaitPromise']) {
    await assert.rejects(boundedCdpCall(method, { functionDeclaration: 'function () {}' }, new Promise(() => {}), { timeoutMs: 50 }),
      new RegExp('timed out after 50 ms: ' + method.replace('.', '\\.')));
  }
});

await check('a settled evaluation keeps its value and its rejection', async () => {
  assert.equal(await boundedCdpCall('Runtime.evaluate', {}, Promise.resolve(42), { timeoutMs: 50 }), 42);
  await assert.rejects(boundedCdpCall('Runtime.evaluate', {}, Promise.reject(new Error('page error')), { timeoutMs: 50 }), /page error/);
});

await check('other CDP methods are returned unchanged (never limited)', async () => {
  const reply = new Promise(() => {});
  assert.equal(boundedCdpCall('Input.dispatchMouseEvent', {}, reply, { timeoutMs: 1 }), reply);
});

await check('the default limit is 45 s unless CDP_EVALUATE_TIMEOUT_MS sets one', async () => {
  const saved = process.env.CDP_EVALUATE_TIMEOUT_MS;
  delete process.env.CDP_EVALUATE_TIMEOUT_MS;
  assert.equal(defaultEvaluateTimeoutMs(), 45000);
  process.env.CDP_EVALUATE_TIMEOUT_MS = '1234';
  assert.equal(defaultEvaluateTimeoutMs(), 1234);
  process.env.CDP_EVALUATE_TIMEOUT_MS = 'nonsense';
  assert.equal(defaultEvaluateTimeoutMs(), 45000);
  if (saved === undefined) delete process.env.CDP_EVALUATE_TIMEOUT_MS; else process.env.CDP_EVALUATE_TIMEOUT_MS = saved;
});

console.log(passed, 'cdp-evaluate-timeout checks passed');
