#!/usr/bin/env node
/**
 * Strict-CSP, offline, headless-Chromium (CDP) matrix B01-B32 for the MapLibre Display Adapter.
 *
 * - Loopback static server (server.mjs) sends the exact strict CSP + Referrer-Policy on every response.
 * - Chromium uses SwiftShader WebGL (no --disable-gpu), --host-resolver-rules that fail every
 *   hostname except 127.0.0.1, and a dead proxy so even IP-literal outbound requests fail loudly.
 * - Dedicated workers are auto-attached (paused until their session is set up) and tracked per CDP
 *   session/target id, so worker console errors, requests and each worker's own script response
 *   are audited too; audit setup failures fail the run.
 *
 * Usage: node drive-maplibre-cdp.mjs --out <evidence-dir>
 * Exit 0 only if all 32 cases pass and the audit has zero console errors, CSP violations,
 * failed requests, non-loopback requests and audit setup failures. Exit 2 when WebGL2 is unavailable (NOT TESTED).
 *
 * B08, B20 and B24 are evaluated after every other case (B27-B32 run before them), so their header and audit checks
 * cover the whole run (results are reported in case-id order). B24 pairs every browser request with its
 * own server receipt by the server's own write outcome (reconcileAttempts, repair cycle 7): a completed
 * write must pair with its own browser response; a cancellation may claim only its own server-observed
 * aborted write. In-run withholding self-tests cover three real same-URL scenarios (mixed duplicate;
 * concurrent and sequential with request A paused before the server by CDP Fetch). A self-test whose own
 * request A was deliberately withheld is reported SKIPPED with a counted reason and does not fail the run;
 * any other self-test or audit setup gap still fails B24. B32 checks the integration staging contract.
 * Delta-review repair 1: a request that received response headers is paired with exactly the receipt
 * named by its own X-CCF-Receipt-Seq response header (never "the earliest completed write"), and two more
 * real same-URL scenarios cancel request A AFTER its 200 headers and first body chunk (B sent after A's
 * cancellation, and B answered while A is still open).
 * Delta-review repair 2 (AC-3): a request canceled after its headers on its OWN completed write (the server
 * had finished the write before the browser abandoned it) is a failure gap (canceledOnCompletedWrite), not a
 * counted exception. An in-run replay of each post-header trace with only A's receipt changed to a completed
 * 200 must be flagged by that gap, naming A's receipt, and must fail the whole-run accounting.
 * Delta-review repair 3 (AC-3): a worker startup request is announced in the page session but can be
 * canceled in the worker's own session; Network.loadingFailed now resolves it exactly like
 * Network.responseReceived (own session first, then the page record for a worker session), so that
 * cancellation reaches the same canceledOnCompletedWrite gap.
 *
 * Importing this file (test-b24-attempts.mjs, test-split-session-cancel.mjs) does not run the matrix;
 * only `node drive-maplibre-cdp.mjs` does.
 */

import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { RECEIPT_SEQ_HEADER, REFERRER_POLICY, STRICT_CSP_HEADER, startHarnessServer } from './server.mjs';
import { decodePngRgba, meanRgbInBox } from './synthetic-png.mjs';
import { LAB_ROOT as STAGING_LAB, MANIFEST_PATH as STAGING_MANIFEST, runStaging } from './verify-staging.mjs';
import { simulatePart2 } from './simulate-part2.mjs';

const argv = process.argv.slice(2);
const outIndex = argv.indexOf('--out');
const evidenceDir = outIndex >= 0 ? argv[outIndex + 1] : join(tmpdir(), 'ccf-maplibre-evidence');
const CHROMIUM = process.env.CHROMIUM || '/usr/bin/chromium';
const W = 1280;
const H = 720;
const BG = [21, 37, 26]; // #15251a
const IMG = [196, 168, 92]; // synthetic imagery margin colour
const WORKER_PATH = '/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl-worker.mjs';
const LOADER_PATH = '/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl-loader.mjs';
const MODULE_PATH = '/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl.mjs';
const EXPECTED_CASES = 32;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function record(id, ok, detail) {
  results.push({ id, status: ok ? 'PASS' : 'FAIL', detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${detail}`);
}

// ---- CDP plumbing ---------------------------------------------------------------------------

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = [];
  }

  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((ok, fail) => {
      ws.addEventListener('open', ok, { once: true });
      ws.addEventListener('error', () => fail(new Error('CDP websocket failed')), { once: true });
    });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && cdp.pending.has(msg.id)) {
        const { ok, fail } = cdp.pending.get(msg.id);
        cdp.pending.delete(msg.id);
        if (msg.error) fail(new Error(msg.error.message));
        else ok(msg.result);
      } else if (msg.method) {
        for (const fn of cdp.listeners) fn(msg);
      }
    });
    return cdp;
  }

  send(method, params = {}, sessionId = undefined) {
    const id = ++this.nextId;
    return new Promise((ok, fail) => {
      this.pending.set(id, { ok, fail });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }

  close() { try { this.ws.close(); } catch { /* closed */ } }
}

function freePort() {
  return new Promise((ok, fail) => {
    const s = net.createServer();
    s.once('error', fail);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
  });
}

async function launchChromium() {
  const port = await freePort();
  const profile = mkdtempSync(join(tmpdir(), 'ccf-maplibre-cdp-'));
  const child = spawn(CHROMIUM, [
    '--headless=new',
    '--use-gl=angle',
    '--use-angle=' + (process.env.CCF_ANGLE || 'swiftshader'),
    '--enable-unsafe-swiftshader',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-default-apps',
    '--no-pings',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${W},${H}`,
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--proxy-server=http://127.0.0.1:9',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdio: 'ignore', detached: true });
  if (process.env.CCF_CHROMIUM_PIDFILE) writeFileSync(process.env.CCF_CHROMIUM_PIDFILE, String(child.pid));

  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await sleep(100);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* not up yet */ }
  }
  const stop = async () => {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { /* gone */ }
    for (let i = 0; i < 30 && child.exitCode === null && child.signalCode === null; i++) await sleep(100);
    try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ }
    rmSync(profile, { recursive: true, force: true });
  };
  if (!target) { await stop(); throw new Error('Chromium exposed no CDP page target'); }
  return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), stop };
}

/** Responses whose CSP or Referrer-Policy is not exactly the strict pair. */
export function headerMismatches(responses) {
  return responses.filter((r) => r.csp !== STRICT_CSP_HEADER || r.referrer !== REFERRER_POLICY);
}

// ---- audit: everything the page and its workers report --------------------------------------

/**
 * Collects console errors, CSP violations, requests and responses from the page and from every
 * auto-attached worker. Each worker is tracked by its own CDP session id and target id (never by
 * script URL), so one worker's script response can never stand in for another's. Anything that
 * would make the audit blind is recorded in setupFailures, which fails the run:
 *   - an attached target without a session id or target id, or of an unexpected type;
 *   - a worker that was not paused for the debugger (its script response could be missed);
 *   - Runtime/Log/Network.enable or runIfWaitingForDebugger failing for a worker session;
 *   - network events from a session that was never attached;
 *   - an http(s) request that never got a response or a loading failure (a skipped response);
 *     a worker's script request is announced in the page session and answered in the worker's
 *     own session under the same requestId, so it only counts as answered there. A loading failure
 *     (including a cancellation) reported in the worker's session is attributed the same way.
 * Exported for the offline split-session test (test-split-session-cancel.mjs); it only needs a cdp
 * object with a `listeners` array and an async `send(method, params, sessionId)`.
 */
export function createAudit(cdp) {
  const audit = {
    consoleErrors: [],
    cspViolations: [],
    failedRequests: [],
    nonLoopbackRequests: [],
    setupFailures: [],
    setupTasks: [],
    httpRequests: 0,
    responses: [], // every browser-reported http(s) response, page and worker sessions, whole run
    workers: [], // one record per attached worker target (see attachedToTarget below)
    requests: new Map(), // "<session>|<requestId>" -> { url, wallTimeMs, responded, responseStatus, receiptSeq, fromCache, failed, canceled, endWallMs }
    orphanResponses: [], // http(s) responses whose request was never announced (B24 fails on any)
  };
  const servedFromCache = new Set(); // "<session>|<requestId>" reported by Network.requestServedFromCache
  const workerBySession = new Map(); // CDP sessionId -> worker record
  const isCsp = (t) => /Content[- ]Security[- ]Policy|Refused to/i.test(t);
  const sessionKey = (msg) => {
    if (!msg.sessionId) return 'page';
    if (workerBySession.has(msg.sessionId)) return msg.sessionId;
    audit.setupFailures.push(`${msg.method} from a session that was never attached (${msg.sessionId})`);
    return null;
  };
  // The request record a response or loading failure belongs to. A worker's script request is
  // announced in the page session but answered, and possibly canceled, in the worker's own session
  // under the same requestId. So look in the event's own session first; only an attached worker
  // session (never the page) may fall back to the page-session record with that requestId.
  // Network.responseReceived and Network.loadingFailed both use this, so the two cannot drift
  // (delta-review repair 3, AC-3).
  const requestFor = (key, requestId) => {
    if (!key) return null;
    return audit.requests.get(key + '|' + requestId) || (key !== 'page' ? audit.requests.get('page|' + requestId) : null) || null;
  };
  cdp.listeners.push((msg) => {
    const p = msg.params || {};
    switch (msg.method) {
      case 'Target.attachedToTarget': {
        const info = p.targetInfo || {};
        if (!p.sessionId || !info.targetId) {
          audit.setupFailures.push('attached target without a session id or target id: ' + JSON.stringify(info));
          break;
        }
        const worker = { sessionId: p.sessionId, targetId: info.targetId, url: info.url, type: info.type, at: Date.now(),
          setup: 'pending', ownUrlResponses: [], otherResponses: [] };
        workerBySession.set(p.sessionId, worker);
        audit.workers.push(worker);
        if (info.type !== 'worker') audit.setupFailures.push(`unexpected auto-attached target type "${info.type}" (${info.url})`);
        if (p.waitingForDebugger !== true) audit.setupFailures.push(`worker ${info.targetId} was not paused for the debugger; its script response could be missed`);
        // Enable the domains in order and only then let the worker run, so its own script response is reported.
        audit.setupTasks.push((async () => {
          for (const method of ['Runtime.enable', 'Log.enable', 'Network.enable', 'Runtime.runIfWaitingForDebugger']) {
            try {
              await cdp.send(method, {}, p.sessionId);
            } catch (err) {
              worker.setup = 'failed';
              audit.setupFailures.push(`${method} failed for worker ${info.targetId} (${info.url}): ${err && err.message ? err.message : err}`);
            }
          }
          if (worker.setup === 'pending') worker.setup = 'ok';
        })());
        break;
      }
      case 'Runtime.exceptionThrown':
        audit.consoleErrors.push('exception: ' + (p.exceptionDetails?.exception?.description || p.exceptionDetails?.text));
        break;
      case 'Runtime.consoleAPICalled':
        if (p.type === 'error' || p.type === 'assert') {
          const text = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
          (isCsp(text) ? audit.cspViolations : audit.consoleErrors).push(text);
        }
        break;
      case 'Log.entryAdded':
        if (p.entry?.level === 'error') {
          const text = `${p.entry.source}: ${p.entry.text} ${p.entry.url || ''}`;
          (isCsp(text) ? audit.cspViolations : audit.consoleErrors).push(text);
        }
        break;
      case 'Network.requestWillBeSent': {
        const key = sessionKey(msg);
        const url = p.request?.url || '';
        if (/^https?:/.test(url)) {
          audit.httpRequests++;
          if (new URL(url).hostname !== '127.0.0.1') audit.nonLoopbackRequests.push(url);
          if (key) audit.requests.set(key + '|' + p.requestId, { url, session: key, requestId: p.requestId, wallTimeMs: (p.wallTime || 0) * 1000, sentMonoSec: p.timestamp,
            responded: false, responseStatus: null, receiptSeq: null, fromCache: false, failed: false, canceled: false, endWallMs: null });
        } else if (!/^(data|blob|about):/.test(url)) {
          audit.nonLoopbackRequests.push(url);
        }
        break;
      }
      case 'Network.requestServedFromCache': {
        const key = sessionKey(msg);
        if (key) servedFromCache.add(key + '|' + p.requestId);
        break;
      }
      case 'Network.responseReceived': {
        const key = sessionKey(msg);
        const r = p.response || {};
        const headers = Object.fromEntries(Object.entries(r.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
        if (/^https?:/.test(r.url || '')) {
          const worker = key && key !== 'page' ? workerBySession.get(key) : null;
          const entry = {
            url: r.url,
            path: new URL(r.url).pathname,
            status: r.status,
            session: worker ? 'worker:' + worker.targetId : key === 'page' ? 'page' : 'unattached:' + msg.sessionId,
            sessionId: msg.sessionId || null,
            resourceType: p.type || null, // CDP Network.ResourceType: 'Script' for a worker's startup script, 'Fetch' for fetch()
            requestId: p.requestId,
            // Served without a server round trip (B24 exact-URL accounting excludes these; no-store makes them rare).
            fromCache: Boolean(r.fromDiskCache || r.fromPrefetchCache || r.fromServiceWorker || r.fromEarlyHints || (key && servedFromCache.has(key + '|' + p.requestId))),
            csp: headers['content-security-policy'],
            referrer: headers['referrer-policy'],
          };
          audit.responses.push(entry);
          // Every response for the worker's own URL is kept here, whatever its resource type;
          // workerCoverageFailures() decides which of them is startup evidence (type Script only).
          if (worker) (r.url === worker.url ? worker.ownUrlResponses : worker.otherResponses).push(entry);
          // A worker's script request is announced in the page session and answered in the
          // worker's own session under the same requestId (requestFor).
          const req = requestFor(key, p.requestId);
          // The server names the receipt that produced this response (server.mjs); B24 pairs on it.
          const seqHeader = headers[RECEIPT_SEQ_HEADER];
          const receiptSeq = typeof seqHeader === 'string' && /^[1-9][0-9]*$/.test(seqHeader) ? Number(seqHeader) : null;
          if (req) { req.responded = true; req.answeredIn = entry.session; req.responseStatus = r.status; req.receiptSeq = receiptSeq; req.fromCache = entry.fromCache; }
          else audit.orphanResponses.push({ url: r.url, status: r.status, session: entry.session, requestId: p.requestId });
        }
        if (r.status >= 400) audit.failedRequests.push(`HTTP ${r.status} ${r.url}`);
        break;
      }
      case 'Network.loadingFailed': {
        const key = sessionKey(msg);
        // Same lookup as responseReceived: a worker's startup script can be canceled in the worker's
        // own session while its only request record is in the page session.
        const req = requestFor(key, p.requestId);
        if (req) {
          req.failed = true;
          req.canceled = Boolean(p.canceled);
          // Wall-clock end of the attempt, only when the failure came from the request's own session
          // (the same monotonic clock as its start). A split-session failure leaves endWallMs null.
          if (req.session === key && typeof req.sentMonoSec === 'number' && typeof p.timestamp === 'number') req.endWallMs = req.wallTimeMs + (p.timestamp - req.sentMonoSec) * 1000;
        }
        if (!p.canceled) audit.failedRequests.push(`LOAD_FAILED ${p.errorText} (${p.type || 'unknown'})`);
        break;
      }
      default:
        break;
    }
  });
  return audit;
}

/**
 * Per-worker-target coverage: every attached worker must have finished its CDP setup and have
 * reported, in its own session, its own startup script response: CDP resource type 'Script', URL
 * equal to the target URL, HTTP 200, exact CSP and Referrer-Policy. An ordinary fetch() of the
 * same URL from the same worker (resource type 'Fetch') is NOT startup evidence and never counts.
 * Returns the workers that fail, with the reason.
 */
export function workerCoverageFailures(workers) {
  const failures = [];
  const sessions = new Set();
  const targets = new Set();
  for (const w of workers) {
    if (sessions.has(w.sessionId)) failures.push({ targetId: w.targetId, reason: 'duplicate session id' });
    if (targets.has(w.targetId)) failures.push({ targetId: w.targetId, reason: 'duplicate target id' });
    sessions.add(w.sessionId);
    targets.add(w.targetId);
    if (w.setup !== 'ok') failures.push({ targetId: w.targetId, reason: 'setup ' + w.setup });
    const own = w.ownUrlResponses.filter((r) => r.resourceType === 'Script' && r.session === 'worker:' + w.targetId && r.sessionId === w.sessionId && r.url === w.url);
    if (own.length === 0) failures.push({ targetId: w.targetId, reason: 'no Script-type startup response in its own session' });
    else if (own.some((r) => r.status !== 200 || r.csp !== STRICT_CSP_HEADER || r.referrer !== REFERRER_POLICY)) {
      failures.push({ targetId: w.targetId, reason: 'script response status/headers not exact' });
    }
  }
  return failures;
}

/** Exact request target (path + query) of an absolute or origin-relative URL; the fragment is ignored. */
export function exactKey(url) {
  try {
    const u = new URL(url, 'http://127.0.0.1');
    return u.pathname + u.search;
  } catch {
    return '<malformed>';
  }
}

/**
 * B24 per-attempt response accounting (repair cycle 7, receipt identity from delta-review repair 1).
 * Every browser network request (page and worker sessions; cache hits excluded) is paired with ITS OWN
 * server receipt, using the server's own WRITE OUTCOME for each receipt (server.mjs): 'completed' (the
 * response 'finish' event fired before any close), 'aborted' (the connection closed before the write
 * could finish; server-observed abort evidence) or 'pending'. Browser cancellation time is never used
 * as an allowance.
 *   1. A request that received response headers (responded, including one canceled AFTER its headers)
 *      is paired with exactly the receipt its own response named in X-CCF-Receipt-Seq (receiptSeq). It
 *      fails as "browser response without its own server write" when that id is missing, is not a receipt
 *      of the same exact target (path + query), is already claimed, is still pending, has a different
 *      status, or was received before the request was sent (RECEIPT_LEAD_MS covers Date.now() truncation).
 *      It never chooses among same-URL receipts, so a request canceled after its headers can never take
 *      another request's completed write. Its own write may be aborted (body cut; allowed, counted) or
 *      completed (the server had handed the whole body to the socket before the browser canceled). The
 *      completed case is still paired, so its receipt is not also reported missing, but it FAILS as
 *      canceledOnCompletedWrite (delta-review repair 2, AC-3: a real run that hits that race fails loudly).
 *   2. A request canceled BEFORE any response headers has no receipt id. It takes the earliest unpaired
 *      receipt of its target, received no earlier than it was sent, whose write was ABORTED, and nothing
 *      else: such a cancellation can never claim a completed write. With none, it is counted as canceled
 *      before the server saw it (allowed; it claims no receipt).
 *   3. Every COMPLETED write left unpaired fails: "completed server write without its own browser
 *      response event" (seq, status and outcome named). An ABORTED write left unpaired is allowed and
 *      counted (abortedUnmatched): the server saw that request and could not complete it. A PENDING
 *      receipt fails.
 *   The node-side 404 receipts (the driver's last requests) are the only receipts with no browser side.
 *   `pairs` lists every pairing (session, requestId -> receipt seq) so callers can check attribution.
 */
export const RECEIPT_LEAD_MS = 5;
export const receiptOutcome = (r) => (r.outcome === 'completed' || r.outcome === 'aborted' ? r.outcome : 'pending');
export function reconcileAttempts({ receipts, nodeSide, browserRequests }) {
  const byKey = new Map();
  const at = (key) => {
    if (!byKey.has(key)) byKey.set(key, { key, receipts: [], browser: [], cached: 0 });
    return byKey.get(key);
  };
  const nodeLeft = new Map();
  for (const r of nodeSide) nodeLeft.set(exactKey(r.url), (nodeLeft.get(exactKey(r.url)) || 0) + 1);
  // The node-side requests are the driver's last ones, so they are the LAST receipts of their target.
  for (const r of [...receipts].sort((a, b) => b.seq - a.seq)) {
    const key = exactKey(r.url);
    if (nodeLeft.get(key) > 0) { nodeLeft.set(key, nodeLeft.get(key) - 1); continue; }
    at(key).receipts.push(r);
  }
  for (const q of browserRequests) {
    if (q.responded && q.fromCache) { at(exactKey(q.url)).cached++; continue; }
    at(exactKey(q.url)).browser.push(q);
  }
  const serverWithoutBrowser = []; // completed writes with no browser response event of their own (failure)
  const browserWithoutServer = []; // browser responses with no completed/aborted write of their own (failure)
  const pendingReceipts = []; // neither completed nor aborted at reconciliation (failure)
  const abortedUnmatched = []; // server-observed aborted writes with no browser request (allowed, counted)
  const canceledOnCompletedWrite = []; // canceled after headers on its OWN completed write (failure, AC-3)
  const pairs = []; // every pairing: { key, session, requestId, seq, outcome, browser }
  const tally = [];
  const gaps = []; // receipt time - browser send time for paired responded requests (diagnostic)
  const describe = (r) => ({ seq: r.seq, status: r.responseStatus, outcome: receiptOutcome(r), abortKind: r.abortKind || null });
  for (const t of byKey.values()) {
    t.receipts.sort((a, b) => a.seq - b.seq);
    t.browser.sort((a, b) => a.wallTimeMs - b.wallTimeMs);
    const own = new Map(t.receipts.map((r) => [r.seq, r]));
    const paired = new Set();
    let respondedOnAborted = 0;
    let canceledAfterHeaders = 0;
    let canceledAfterHeadersOnAborted = 0;
    let canceledAfterHeadersOnCompleted = 0;
    let canceledOnAborted = 0;
    let canceledBeforeServer = 0;
    const pair = (q, r, browser) => {
      paired.add(r);
      pairs.push({ key: t.key, session: q.session, requestId: q.requestId, seq: r.seq, outcome: receiptOutcome(r), browser });
    };
    for (const q of t.browser.filter((x) => x.responded)) {
      if (q.canceled) canceledAfterHeaders++;
      const seq = q.receiptSeq;
      const r = Number.isInteger(seq) ? own.get(seq) : undefined;
      let reason = null;
      if (!Number.isInteger(seq)) reason = 'its response named no server receipt';
      else if (!r) reason = `its response named receipt #${seq}, which is not a receipt of this exact target`;
      else if (paired.has(r)) reason = `its response named receipt #${seq}, already paired with another browser request`;
      else if (receiptOutcome(r) === 'pending') reason = `its own receipt #${seq} is still pending`;
      else if (r.responseStatus !== q.responseStatus) reason = `its own receipt #${seq} wrote status ${r.responseStatus}`;
      else if (r.receivedAt < q.wallTimeMs - RECEIPT_LEAD_MS) reason = `its own receipt #${seq} was received before the request was sent`;
      if (reason) {
        browserWithoutServer.push({ key: t.key, requestId: q.requestId, status: q.responseStatus, receiptSeq: Number.isInteger(seq) ? seq : null,
          canceledAfterHeaders: q.canceled, reason });
        continue;
      }
      pair(q, r, q.canceled ? 'canceled-after-headers' : 'responded');
      gaps.push(r.receivedAt - q.wallTimeMs);
      if (q.canceled) {
        if (receiptOutcome(r) === 'aborted') canceledAfterHeadersOnAborted++;
        else {
          canceledAfterHeadersOnCompleted++;
          canceledOnCompletedWrite.push({ key: t.key, session: q.session, requestId: q.requestId, ...describe(r),
            reason: 'canceled after response headers on its own COMPLETED server write (the browser abandoned a write the server had finished)' });
        }
      } else if (receiptOutcome(r) === 'aborted') {
        respondedOnAborted++;
      }
    }
    for (const q of t.browser.filter((x) => !x.responded)) {
      if (!q.canceled) { browserWithoutServer.push({ key: t.key, requestId: q.requestId, reason: 'failed (not canceled)' }); continue; }
      const r = t.receipts.find((x) => !paired.has(x) && x.receivedAt >= q.wallTimeMs - RECEIPT_LEAD_MS && receiptOutcome(x) === 'aborted'); // never a completed write
      if (r) { pair(q, r, 'canceled-before-headers'); canceledOnAborted++; } else canceledBeforeServer++;
    }
    for (const r of t.receipts) {
      if (paired.has(r)) continue;
      const outcome = receiptOutcome(r);
      if (outcome === 'aborted') abortedUnmatched.push({ key: t.key, ...describe(r) });
      else if (outcome === 'pending') pendingReceipts.push({ key: t.key, ...describe(r) });
      else serverWithoutBrowser.push({ key: t.key, ...describe(r), reason: 'completed server write without its own browser response event' });
    }
    tally.push({ key: t.key, receipts: t.receipts.length,
      completed: t.receipts.filter((r) => receiptOutcome(r) === 'completed').length, aborted: t.receipts.filter((r) => receiptOutcome(r) === 'aborted').length,
      browser: t.browser.length, responded: t.browser.filter((q) => q.responded).length, canceled: t.browser.filter((q) => q.canceled && !q.responded).length,
      respondedOnAborted, canceledAfterHeaders, canceledAfterHeadersOnAborted, canceledAfterHeadersOnCompleted, canceledOnAborted, canceledBeforeServer, cached: t.cached });
  }
  const pairGapMs = gaps.length ? { min: Math.min(...gaps), max: Math.max(...gaps) } : null;
  return { tally, pairs, serverWithoutBrowser, browserWithoutServer, pendingReceipts, abortedUnmatched, canceledOnCompletedWrite, pairGapMs };
}

// ---- main -----------------------------------------------------------------------------------

async function main() {
  mkdirSync(evidenceDir, { recursive: true });
  const srv = await startHarnessServer();
  let browser = null;
  const finish = async (code) => {
    if (browser) { browser.cdp.close(); await browser.stop(); browser = null; }
    await srv.close();
    process.exit(code);
  };
  process.on('SIGINT', () => finish(130));
  process.on('SIGTERM', () => finish(143));

  try {
    browser = await launchChromium();
    const { cdp } = browser;
    const audit = createAudit(cdp);
    // Workers start paused until their session has Network enabled (see createAudit), so the
    // worker script's own response, and any worker-internal request, is reported and header-checked.
    await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
    for (const domain of ['Page', 'Runtime', 'Network', 'Log']) await cdp.send(`${domain}.enable`);
    const setViewport = (width, height) => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await setViewport(W, H);

    const evaluate = async (expression) => {
      const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) throw new Error('page exception: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
      return res.result.value;
    };
    const waitFor = async (expr, label, timeoutMs = 20000) => {
      const end = Date.now() + timeoutMs;
      while (Date.now() < end) {
        if (await evaluate(`Boolean(${expr})`).catch(() => false)) return true;
        await sleep(80);
      }
      throw new Error('timed out waiting for ' + label);
    };
    const frames = () => evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
    const idle = async () => { await evaluate('window.__CCF_HARNESS__.actions().whenIdle()'); await frames(); };
    const screenshot = async (name) => {
      await frames();
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(data, 'base64');
      if (name) writeFileSync(join(evidenceDir, name), buf);
      return decodePngRgba(buf);
    };
    const near = (rgb, want, tol) => rgb.every((v, i) => Math.abs(v - want[i]) <= tol);
    const fmt = (rgb) => '(' + rgb.map((v) => v.toFixed(1)).join(',') + ')';
    const vendorRequests = (fromIndex = 0) => srv.requestLog.slice(fromIndex).filter((r) => r.pathname.includes('/maplibre/vendor/'));
    const freshPage = async () => {
      const mark = { log: srv.requestLog.length, workers: audit.workers.length };
      await cdp.send('Page.navigate', { url: `${srv.baseUrl}/harness.html` });
      await waitFor('window.__CCF_HARNESS__ && window.__CCF_HARNESS__.ready', 'harness ready');
      await frames();
      return mark;
    };
    const statusExpr = `(() => {
      const root = document.querySelector('.ccf-ml-root');
      const notice = document.querySelector('.ccf-ml-notice');
      const attr = document.querySelector('.ccf-ml-attribution');
      const h = window.__CCF_HARNESS__;
      const d = h.debug();
      return {
        style: root.getAttribute('data-map-style'),
        fallback: root.getAttribute('data-fallback'),
        notice: notice.textContent,
        noticeVisible: !notice.hidden,
        attrVisible: !attr.hidden,
        attrText: attr.textContent,
        hasMap: d.hasMap,
        mapLoaded: d.mapLoaded,
        selectionKept: Boolean(document.querySelector('[data-layer-index="8"] .ccf-selection[data-selection-id="MA-C-T02"]')),
        modals: h.modalCalls().length + h.openDialogs(),
        crowns: document.querySelectorAll('[data-layer-index="6"] .ccf-crown').length,
      };
    })()`;
    const status = () => evaluate(statusExpr);
    const SELECT = `window.__CCF_HARNESS__.adapter().setSelection({ kind: 'tree', areaId: 'MA-C', id: 'MA-C-T02' })`;
    const COPY = {
      noLocation: 'No map location set. Showing Clean Woodland.',
      imagery: 'Imagery unavailable. Showing the Stand Map.',
      display: 'Map display unavailable. Showing Clean Woodland.',
    };
    const marginPixel = async () => evaluate('window.__CCF_HARNESS__.actions().project(-12, 40)');
    const sampleAt = (img, p) => meanRgbInBox(img, { x: p.x - 2, y: p.y - 2, w: 5, h: 5 });

    // WebGL2 must work before the matrix means anything.
    const webgl = await evaluate(`(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return { ok: false };
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return { ok: true, version: gl.getParameter(gl.VERSION), renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
    })()`);
    if (!webgl.ok) {
      console.log('NOT TESTED: WebGL2 is unavailable in this headless Chromium; B01-B32 not run.');
      await finish(2);
      return;
    }
    console.log('WEBGL2_READY ' + JSON.stringify(webgl));
    const browserVersion = (await cdp.send('Browser.getVersion')).product;

    // ===== Fresh session ========================================================================
    const session1 = await freshPage();

    // B01 five-method contract
    const b01 = await evaluate(`(() => {
      const h = window.__CCF_HARNESS__;
      const a = h.adapter();
      const keys = Object.keys(a).sort();
      // Report a changed live contract as a failed B01 and still exercise B02-B32.
      let asserted = false, contractError = '';
      try { asserted = h.assertMapRenderer(a) === a; } catch (error) { contractError = error.message; }
      return {
        asserted, contractError,
        keys,
        names: Object.getOwnPropertyNames(a).sort(),
        expected: [...h.MAP_RENDERER_METHODS].sort(),
        frozen: Object.isFrozen(a),
        plainAdapterKeys: Reflect.ownKeys(h.newAdapter()).map(String).sort(),
        debugSymbols: Object.getOwnPropertySymbols(a).map((sym) => sym.description).sort(),
        debugSymbolsEnumerable: Object.getOwnPropertySymbols(a).some((sym) => Object.getOwnPropertyDescriptor(a, sym).enumerable),
      };
    })()`);
    record('B01', b01.asserted && JSON.stringify(b01.keys) === JSON.stringify(b01.expected) && JSON.stringify(b01.names) === JSON.stringify(b01.expected)
      && JSON.stringify(b01.plainAdapterKeys) === JSON.stringify(b01.expected) && b01.frozen
      && JSON.stringify(b01.debugSymbols) === '["ccf.maplibre.debug","ccf.maplibre.debug.actions"]' && !b01.debugSymbolsEnumerable,
      `assertMapRenderer ${b01.asserted ? "passes" : "fails: " + b01.contractError}; production adapter Reflect.ownKeys=[${b01.plainAdapterKeys}] (exactly five string-keyed methods, no symbols); debug-enabled adapter: string-keyed own properties=[${b01.names}] plus opt-in non-enumerable symbols [${b01.debugSymbols}]; frozen=${b01.frozen}`);

    // B02 frame immutability
    const b02 = await evaluate(`(() => {
      const h = window.__CCF_HARNESS__;
      const unmutated = JSON.stringify(h.firstFrame()) === h.firstFrameJson();
      const f = h.debug().frame;
      const deepFrozen = (o) => !o || typeof o !== 'object' || (Object.isFrozen(o) && Object.values(o).every(deepFrozen));
      const distinct = f !== h.firstFrame() && f.areas[0] !== h.firstFrame().areas[0];
      const frozenInput = h.createFixtureFrame();
      const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
      freeze(frozenInput);
      let frozenInputOk = true;
      try { h.adapter().render(frozenInput); } catch { frozenInputOk = false; }
      const radiusCopied = h.debug().frame.areas[2].trees[2].radiusM === 3.8;
      return { unmutated, deepFrozen: deepFrozen(f), distinct, frozenInputOk, radiusCopied };
    })()`);
    record('B02', b02.unmutated && b02.deepFrozen && b02.distinct && b02.frozenInputOk && b02.radiusCopied,
      `callerFrameUnmutated=${b02.unmutated}, normalisedFrameDeepFrozen=${b02.deepFrozen}, copiedNotAliased=${b02.distinct}, frozenInputAccepted=${b02.frozenInputOk}, radiusCopiedVerbatim=${b02.radiusCopied}`);

    // B03 fresh session = Clean Woodland, zero MapLibre
    const s03 = await status();
    const img03 = await screenshot('b03-clean-woodland-default.png');
    const bg03 = sampleAt(img03, { x: 40, y: 360 });
    const layer1Bg = await evaluate(`getComputedStyle(document.querySelector('[data-layer-index="1"]')).backgroundColor`);
    const vendor03 = vendorRequests(session1.log).length;
    const workers03 = audit.workers.length - session1.workers;
    record('B03', s03.style === 'clean-woodland' && s03.fallback === 'none' && !s03.noticeVisible && !s03.hasMap && near(bg03, BG, 1)
      && layer1Bg === 'rgb(21, 37, 26)' && vendor03 === 0 && workers03 === 0 && s03.crowns === 20,
      `style=${s03.style}, notice hidden=${!s03.noticeVisible}, canvas pixel=${fmt(bg03)} (want #15251a), layer1=${layer1Bg}, vendorRequests=${vendor03}, workers=${workers03}, crowns=${s03.crowns}`);

    // B04 no validated location -> Clean Woodland, still zero MapLibre
    await evaluate(SELECT);
    const badAnchors = {
      'missing anchor': 'geoAnchor: null',
      'centroid origin': "geoAnchor: { ...base, originKind: 'centroid' }",
      'digest mismatch': "geoAnchor: { ...base, geometryDigest: 'sha256:other' }",
      'frame without source identity': 'sourceId: null',
      'latitude out of range': 'geoAnchor: { ...base, latDeg: 91 }',
      'non-finite bearing': 'geoAnchor: { ...base, bearingDeg: NaN }',
    };
    const b04 = [];
    for (const [label, override] of Object.entries(badAnchors)) {
      await evaluate(`(() => { const h = window.__CCF_HARNESS__; const base = h.createFixtureFrame().geoAnchor; h.render({ mapStyle: 'satellite', ${override} }); })()`);
      await frames();
      const s = await status();
      b04.push({ label, ok: s.style === 'clean-woodland' && s.fallback === 'no-location' && s.notice === COPY.noLocation && s.noticeVisible
        && !s.attrVisible && s.selectionKept && s.modals === 0 && !s.hasMap });
    }
    const vendor04 = vendorRequests(session1.log).length;
    record('B04', b04.every((c) => c.ok) && vendor04 === 0 && audit.workers.length === session1.workers,
      `${b04.filter((c) => c.ok).length}/${b04.length} invalid anchors -> "${COPY.noLocation}" with selection kept, 0 modals [${b04.map((c) => c.label + ':' + (c.ok ? 'ok' : 'FAIL')).join('; ')}]; vendorRequests=${vendor04}`);

    // B05 idempotent lifecycle
    const b05 = await evaluate(`(() => {
      const h = window.__CCF_HARNESS__;
      const host = document.getElementById('map-host');
      const raw = h.newAdapter();
      let preMountSafe = true;
      try { raw.render(h.createFixtureFrame()); raw.setSelection(null); raw.focusArea('MA-A'); raw.destroy(); } catch { preMountSafe = false; }
      const preMountTouchedDom = host.querySelectorAll('.ccf-ml-root').length;
      const a = h.adapter();
      a.mount(host, { onPointer: () => {} });
      const afterDoubleMount = host.querySelectorAll('.ccf-ml-root').length;
      a.destroy();
      const afterDestroy = host.querySelectorAll('.ccf-ml-root').length;
      let postDestroySafe = true;
      try { a.destroy(); a.render(h.createFixtureFrame()); a.setSelection(null); a.focusArea('MA-A'); } catch { postDestroySafe = false; }
      const afterPostDestroyCalls = host.querySelectorAll('.ccf-ml-root').length;
      h.create();
      h.render();
      return { preMountSafe, preMountTouchedDom, afterDoubleMount, afterDestroy, postDestroySafe, afterPostDestroyCalls, remounted: host.querySelectorAll('.ccf-ml-root').length };
    })()`);
    record('B05', b05.preMountSafe && b05.preMountTouchedDom === 1 && b05.afterDoubleMount === 1 && b05.afterDestroy === 0 && b05.postDestroySafe
      && b05.afterPostDestroyCalls === 0 && b05.remounted === 1,
      `callsBeforeMount safe=${b05.preMountSafe}; roots after double mount=${b05.afterDoubleMount}, after destroy=${b05.afterDestroy}; second destroy + calls after destroy safe=${b05.postDestroySafe} (roots=${b05.afterPostDestroyCalls}); remount roots=${b05.remounted}`);

    // B06 generation guard
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create('delayed-loader'); h.render({ mapStyle: 'satellite' }); h.render({ mapStyle: 'clean-woodland' }); window.__CCF_RELEASE_LOADER__(); })()`);
    await sleep(1500);
    const b06a = await evaluate(`({ s: document.querySelector('.ccf-ml-root').getAttribute('data-map-style'), hasMap: window.__CCF_HARNESS__.debug().hasMap,
      constructed: window.__CCF_HARNESS__.diagnostics().filter((d) => d.kind === 'map-constructed').length })`);
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render({ mapStyle: 'satellite', frameKey: 'key-A' }); h.render({ mapStyle: 'satellite', frameKey: 'key-B' }); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'satellite map load (B06)');
    await idle();
    const b06b = await evaluate(`({ key: document.querySelector('.ccf-ml-root').getAttribute('data-frame-key'), frameKey: window.__CCF_HARNESS__.debug().frame.frameKey,
      constructed: window.__CCF_HARNESS__.diagnostics().filter((d) => d.kind === 'map-constructed').length })`);
    record('B06', b06a.s === 'clean-woodland' && !b06a.hasMap && b06a.constructed === 0 && b06b.key === 'key-B' && b06b.frameKey === 'key-B' && b06b.constructed === 1,
      `stale delayed module load ignored (style=${b06a.s}, map=${b06a.hasMap}, constructed=${b06a.constructed}); back-to-back satellite frames -> shown frameKey=${b06b.key}, maps constructed=${b06b.constructed}`);

    // B07 lazy module (external loader script, repair cycle 7) + same-origin module worker under strict CSP
    const expectedWorker = srv.baseUrl + WORKER_PATH;
    const ok200 = (suffix) => srv.requestLog.some((r) => r.pathname.endsWith(suffix) && r.status === 200);
    const workerUrls = audit.workers.map((w) => w.url);
    const b07 = await evaluate(`(() => { const h = window.__CCF_HARNESS__; const k = h.diagnostics().map((d) => d.kind);
      const scripts = [...document.querySelectorAll('script')].map((el) => ({ type: el.type, src: el.src, inline: !el.src && el.textContent.trim() !== '', loader: el.hasAttribute('data-ccf-maplibre-loader') }));
      return { workerUrl: h.debug().workerUrl, setBeforeMap: k.indexOf('worker-url-set') >= 0 && k.indexOf('worker-url-set') < k.indexOf('map-constructed'), pageCsp: h.cspViolations().length, scripts }; })()`);
    // In this session (B06 ran first) the loader and the module must each have been fetched once, from the
    // same origin, the loader first; the page holds exactly one loader <script type="module"> and no inline script.
    const firstReceipt = (path) => srv.receiptLog.slice().filter((r) => r.pathname === path)[0];
    const loaderR07 = firstReceipt(LOADER_PATH);
    const moduleR07 = firstReceipt(MODULE_PATH);
    const loaderEls07 = b07.scripts.filter((x) => x.loader);
    const loaderOk07 = Boolean(loaderR07 && moduleR07) && loaderR07.seq < moduleR07.seq && receiptOutcome(loaderR07) === 'completed' && receiptOutcome(moduleR07) === 'completed'
      && srv.receiptLog.filter((r) => r.pathname === LOADER_PATH).length === 1 && srv.receiptLog.filter((r) => r.pathname === MODULE_PATH).length === 1
      && loaderEls07.length === 1 && loaderEls07[0].type === 'module' && loaderEls07[0].src === srv.baseUrl + LOADER_PATH && b07.scripts.every((x) => !x.inline && !/^(blob|data):/.test(x.src));
    record('B07', ok200('/maplibre-gl-loader.mjs') && ok200('/maplibre-gl.mjs') && ok200('/maplibre-gl-worker.mjs') && ok200('/maplibre-gl.css') && loaderOk07 && workerUrls.length > 0
      && workerUrls.every((u) => u === expectedWorker) && b07.workerUrl === expectedWorker && b07.setBeforeMap && b07.pageCsp === 0
      && audit.cspViolations.length === 0 && audit.consoleErrors.length === 0,
      `loader/module/worker/css 200 after switch; loader script then module (receipts #${loaderR07 ? loaderR07.seq : '?'} then #${moduleR07 ? moduleR07.seq : '?'}, each fetched once, same origin) via ${loaderEls07.length} external <script type="${loaderEls07[0] ? loaderEls07[0].type : '?'}"> (${loaderEls07[0] ? loaderEls07[0].src.replace(srv.baseUrl, '') : 'none'}); page scripts=${b07.scripts.length}, inline/blob/data=${b07.scripts.filter((x) => x.inline || /^(blob|data):/.test(x.src)).length}; worker targets=${workerUrls.length} all at ${WORKER_PATH} (no blob/data); getWorkerUrl matches; setWorkerUrl before new Map=${b07.setBeforeMap}; CSP violations=${audit.cspViolations.length + b07.pageCsp}; console errors=${audit.consoleErrors.length}`);

    // B08 is evaluated at the very end of the run (after B31) so it covers every response.

    // B09 inline-only MapLibre style
    await waitFor('window.__CCF_HARNESS__.debug().imageryLoaded', 'imagery loaded (B09)');
    const b09 = await evaluate(`(() => {
      const st = window.__CCF_HARNESS__.debug().style;
      const sources = Object.entries(st.sources || {});
      return {
        glyphs: st.glyphs ?? null, sprite: st.sprite ?? null,
        sources: sources.map(([id, s]) => ({ id, type: s.type, url: s.url, tiles: s.tiles, inline: typeof s.data === 'object' })),
        layers: st.layers.map((l) => l.id + ':' + l.type),
        bg: st.layers[0].paint['background-color'],
        extentFill: st.layers[1].paint['fill-color'],
      };
    })()`);
    const imageSrc = b09.sources.find((x) => x.id === 'ccf-local-imagery');
    const extentSrc = b09.sources.find((x) => x.id === 'ccf-woodland-extent');
    const srcOk = b09.sources.length === 2 && b09.sources.every((x) => !x.tiles)
      && imageSrc && imageSrc.type === 'image' && imageSrc.url.startsWith(srv.baseUrl + '/')
      && extentSrc && extentSrc.type === 'geojson' && extentSrc.url === undefined && extentSrc.inline;
    record('B09', b09.glyphs === null && b09.sprite === null && srcOk && JSON.stringify(b09.layers) === JSON.stringify(['ccf-woodland-canvas:background', 'ccf-woodland-extent:fill', 'ccf-georeferenced-imagery:raster'])
      && String(b09.extentFill).toLowerCase() === '#15251a' && String(b09.bg).toLowerCase() === '#15251a',
      `glyphs=${b09.glyphs}, sprite=${b09.sprite}, sources=${JSON.stringify(b09.sources.map((s) => s.type + ' ' + (s.url ? s.url.replace(srv.baseUrl, '') : 'inline data')))}, layers=[${b09.layers}], background=${b09.bg}, extent fill=${b09.extentFill} (Layer 1, worker-tiled)`);

    // B10 layer order
    const b10 = await evaluate(`(() => {
      const h = window.__CCF_HARNESS__;
      const nodes = Array.from(document.querySelectorAll('.ccf-ml-root [data-layer-index]'));
      const ids = nodes.map((n) => n.getAttribute('data-layer-id'));
      const idx = nodes.map((n) => Number(n.getAttribute('data-layer-index')));
      const slots = Array.from(document.querySelectorAll('[data-layer-index="3"] [data-reserved-slot]'));
      const world = document.querySelector('.ccf-ml-world');
      const z = (sel) => Number(getComputedStyle(document.querySelector(sel)).zIndex);
      return {
        ids, order: h.verifyLayerStackOrder(ids).ok && JSON.stringify(idx) === '[1,2,3,4,5,6,7,8]',
        descriptors: h.LAYER_STACK.map((l) => l.index + ':' + l.id).join(','),
        slots: slots.map((s) => s.getAttribute('data-reserved-slot') + '=' + s.getAttribute('data-implemented') + '/' + s.childNodes.length),
        topIsMarks: world.lastElementChild.getAttribute('data-layer-index') === '8',
        overlayAbove: z('.ccf-ml-overlay') > z('.ccf-ml-canvas'),
      };
    })()`);
    const slotsOk = JSON.stringify(b10.slots) === JSON.stringify(['drone-lidar=false/0', 'hillshade-contours=false/0', 'streams-rivers=false/0', 'roads-bridges-paths=false/0']);
    record('B10', b10.order && slotsOk && b10.topIsMarks && b10.overlayAbove && JSON.stringify(b09.layers.map((l) => l.split(':')[1])) === '["background","fill","raster"]',
      `DOM bottom->top [${b10.ids.join(' > ')}] matches descriptors; reserved slots ${b10.slots.join(', ')}; MapLibre canvas order background<extent fill (Layer 1)<raster (Layer 2); overlay above canvas=${b10.overlayAbove}; marks topmost=${b10.topIsMarks}`);

    // B11 crowns are true radiusM (satellite, 1280x720)
    const m11 = await evaluate('window.__CCF_HARNESS__.measureSatelliteCrowns()');
    record('B11', m11.count === 20 && m11.rAttrMatches && m11.maxErrM <= 0.002 && m11.maxCentrePx < 0.5,
      `${m11.count} crowns, r attribute == radiusM metres: ${m11.rAttrMatches}; rendered rim -> MapLibre unproject -> local metres: max radius error ${(m11.maxErrM * 1000).toFixed(4)} mm (<= 2 mm); centre vs map.project max ${m11.maxCentrePx.toFixed(4)} px; MA-C-T03 (3.8 m) = ${m11.radiusPx['MA-C-T03'].toFixed(2)} px`);

    // B12 re-measure after a viewport resize, both styles
    await setViewport(800, 500);
    await waitFor(`document.querySelector('.ccf-ml-stage').clientWidth === 800`, 'stage resized');
    await evaluate(`window.__CCF_HARNESS__.adapter().focusArea(null)`);
    await idle();
    const m12 = await evaluate('window.__CCF_HARNESS__.measureSatelliteCrowns()');
    const ratio12 = m12.radiusPx['MA-C-T03'] / m11.radiusPx['MA-C-T03'];
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'clean-woodland' })`);
    await frames();
    const cwSmall = await evaluate('window.__CCF_HARNESS__.measureCleanWoodlandCrowns()');
    await setViewport(W, H);
    await waitFor(`document.querySelector('.ccf-ml-stage').clientWidth === ${W}`, 'stage restored');
    await frames();
    const cwLarge = await evaluate('window.__CCF_HARNESS__.measureCleanWoodlandCrowns()');
    const cwRatio = cwSmall.radiusPx['MA-C-T03'] / cwLarge.radiusPx['MA-C-T03'];
    record('B12', m12.count === 20 && m12.maxErrM <= 0.002 && m12.maxCentrePx < 0.5 && Math.abs(ratio12 - 1) > 0.2
      && cwSmall.isotropic && cwLarge.isotropic && cwSmall.rAttrMatches && cwSmall.maxErrM <= 0.002 && cwLarge.maxErrM <= 0.002 && Math.abs(cwRatio - 1) > 0.2,
      `satellite 800x500: max error ${(m12.maxErrM * 1000).toFixed(4)} mm, MA-C-T03 ${m11.radiusPx['MA-C-T03'].toFixed(2)} -> ${m12.radiusPx['MA-C-T03'].toFixed(2)} px (x${ratio12.toFixed(3)}); clean woodland uniform scale, max error ${(Math.max(cwSmall.maxErrM, cwLarge.maxErrM) * 1000).toFixed(4)} mm, ${cwLarge.radiusPx['MA-C-T03'].toFixed(2)} px @1280x720 -> ${cwSmall.radiusPx['MA-C-T03'].toFixed(2)} px @800x500 (x${cwRatio.toFixed(3)})`);

    // B13 overlay stays aligned through zoom + pan
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite' })`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'satellite reload (B13)');
    await evaluate(`(() => { const a = window.__CCF_HARNESS__.actions(); a.zoomBy(0.8); a.panBy(120, -60); })()`);
    await idle();
    const m13 = await evaluate('window.__CCF_HARNESS__.measureSatelliteCrowns()');
    record('B13', m13.count === 20 && m13.maxCentrePx < 0.5 && m13.maxErrM <= 0.002,
      `after zoom +0.8 and pan (120,-60) px: centre error max ${m13.maxCentrePx.toFixed(4)} px (< 0.5), radius error max ${(m13.maxErrM * 1000).toFixed(4)} mm`);

    // B14 imagery at the default 65%, with attribution
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.render({ mapStyle: 'satellite', imageryOpacity: undefined }); h.adapter().focusArea(null); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().imageryLoaded', 'imagery loaded (B14)');
    await idle();
    const s14 = await status();
    const st14 = await evaluate(`({ paint: window.__CCF_HARNESS__.debug().rasterOpacity, frameOpacity: window.__CCF_HARNESS__.debug().frame.imageryOpacity,
      visible: document.querySelector('[data-layer-index="2"]').getAttribute('data-imagery-visible') })`);
    const px = await marginPixel();
    const img65 = sampleAt(await screenshot('b14-imagery-65.png'), px);
    const want65 = IMG.map((v, i) => 0.65 * v + 0.35 * BG[i]);
    record('B14', st14.paint === 0.65 && st14.frameOpacity === 0.65 && st14.visible === 'true' && s14.attrVisible
      && s14.attrText === 'Synthetic local test imagery (not a real photograph)' && near(img65, want65, 4),
      `default raster-opacity=${st14.paint}; imagery pixel ${fmt(img65)} vs 65% blend ${fmt(want65)} (+-4); attribution visible "${s14.attrText}"`);

    // B15 imagery at 0% and 100%; only Layer 2 changes
    const overlayOpacity = `[1,4,5,6,7,8].map((i) => getComputedStyle(document.querySelector('[data-layer-index="' + i + '"]')).opacity).concat(getComputedStyle(document.querySelector('.ccf-ml-overlay')).opacity)`;
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite', imageryOpacity: 0 })`);
    await idle();
    const s0 = await status();
    const p0 = await evaluate(`window.__CCF_HARNESS__.debug().rasterOpacity`);
    const o0 = await evaluate(overlayOpacity);
    const img0 = sampleAt(await screenshot('b15-imagery-0.png'), px);
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite', imageryOpacity: 1 })`);
    await idle();
    const s100 = await status();
    const p100 = await evaluate(`window.__CCF_HARNESS__.debug().rasterOpacity`);
    const o100 = await evaluate(overlayOpacity);
    const img100 = sampleAt(await screenshot('b15-imagery-100.png'), px);
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite', imageryOpacity: 0.65 })`);
    await idle();
    const overlaysFull = [...o0, ...o100].every((o) => o === '1');
    record('B15', p0 === 0 && p100 === 1 && near(img0, BG, 3) && near(img100, IMG, 3) && !s0.attrVisible && s100.attrVisible && overlaysFull && s0.crowns === 20 && s100.crowns === 20,
      `0%: paint=${p0}, pixel ${fmt(img0)} (= canvas #15251a), attribution hidden=${!s0.attrVisible}; 100%: paint=${p100}, pixel ${fmt(img100)} (= imagery), attribution visible=${s100.attrVisible}; layers 1,4-8 + overlay opacity stay 1=${overlaysFull}`);

    // B16 valid location, imagery unavailable -> dark MapLibre canvas
    await evaluate(SELECT);
    const b16 = [];
    for (const [label, override] of [['no imagery configured', 'imagery: null'],
      ['imagery URL returns a non-image', "imagery: { url: '/fixtures/not-an-image.png', attribution: 'Synthetic local test imagery (not a real photograph)', boundsLocal: { minXM: -24, minZM: -24, maxXM: 104, maxZM: 104 } }"]]) {
      await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite', ${override} })`);
      await waitFor(`document.querySelector('.ccf-ml-root').getAttribute('data-fallback') === 'imagery-unavailable'`, 'imagery fallback ' + label);
      await idle();
      const s = await status();
      const layers = await evaluate(`window.__CCF_HARNESS__.debug().style.layers.map((l) => l.id)`);
      const pix = sampleAt(await screenshot(`b16-imagery-unavailable-${b16.length + 1}.png`), await marginPixel());
      b16.push({ label, ok: s.style === 'satellite' && s.hasMap && s.notice === COPY.imagery && s.noticeVisible && !s.attrVisible && s.selectionKept
        && s.modals === 0 && s.crowns === 20 && near(pix, BG, 3) && JSON.stringify(layers) === '["ccf-woodland-canvas","ccf-woodland-extent"]', pix });
    }
    record('B16', b16.every((c) => c.ok),
      `${b16.filter((c) => c.ok).length}/2 -> "${COPY.imagery}" on the dark MapLibre canvas (pixels ${b16.map((c) => fmt(c.pix)).join(', ')}), no raster layer, attribution hidden, selection kept, 0 modals [${b16.map((c) => c.label + ':' + (c.ok ? 'ok' : 'FAIL')).join('; ')}]`);

    // B17 WebGL / module / worker / context failure -> Clean Woodland
    const b17 = [];
    const checkDisplay = async (label, extra = true) => {
      const s = await status();
      b17.push({ label, ok: extra && s.style === 'clean-woodland' && s.fallback === 'display-unavailable' && s.notice === COPY.display && s.noticeVisible
        && !s.attrVisible && s.selectionKept && s.modals === 0 && !s.hasMap });
    };
    let mark = await freshPage();
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create('no-webgl'); h.render(); ${SELECT}; h.render({ mapStyle: 'satellite' }); })()`);
    await frames();
    await checkDisplay('WebGL unavailable (no vendor request)', vendorRequests(mark.log).length === 0);
    // No imagery here (repair cycle 7): an imagery probe started in the same task would be aborted mid-flight by
    // the display failure, leaving a completed server write with no browser response (B24 rightly fails that).
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create('module-fail'); h.render(); ${SELECT}; h.render({ mapStyle: 'satellite', imagery: null }); })()`);
    await waitFor(`document.querySelector('.ccf-ml-root').getAttribute('data-fallback') === 'display-unavailable'`, 'module failure fallback');
    await checkDisplay('module import failure');
    mark = await freshPage();
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create('worker-silent'); h.render(); ${SELECT}; h.render({ mapStyle: 'satellite' }); })()`);
    await waitFor(`document.querySelector('.ccf-ml-root').getAttribute('data-fallback') === 'display-unavailable'`, 'worker failure fallback', 10000);
    const silentWorkerSeen = audit.workers.slice(mark.workers).some((w) => w.url.endsWith('/harness/fixtures/silent-worker.mjs'));
    await checkDisplay('worker never responds (load watchdog)', silentWorkerSeen);
    await freshPage();
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render({ mapStyle: 'satellite' }); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'satellite load before context loss');
    await evaluate(SELECT);
    const lost = await evaluate('window.__CCF_HARNESS__.actions().loseContext()');
    await waitFor(`document.querySelector('.ccf-ml-root').getAttribute('data-fallback') === 'display-unavailable'`, 'context loss fallback');
    await checkDisplay('WebGL context lost on a live map', lost);
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite' })`);
    await frames();
    await checkDisplay('later satellite frame stays on Clean Woodland (no retry loop)');
    record('B17', b17.every((c) => c.ok),
      `${b17.filter((c) => c.ok).length}/${b17.length} -> "${COPY.display}", selection kept, 0 modals [${b17.map((c) => c.label + ':' + (c.ok ? 'ok' : 'FAIL')).join('; ')}]`);

    // B18 pointer payload
    const centreOf = (selector) => evaluate(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    const click = async (p) => {
      const base = { x: p.x, y: p.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'none', pointerType: 'mouse' });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
      await sleep(120);
    };
    const targets = ['circle.ccf-crown[data-tree-id="MA-C-T02"]', '[data-juvenile-id="MA-C-PJ01"] .ccf-juvenile-core', 'circle.ccf-crown[data-tree-id="MA-E-T01"]'];
    const clickTargets = async () => {
      await evaluate('window.__CCF_HARNESS__.clearPointerEvents()');
      for (const t of targets) await click(await centreOf(t));
      return evaluate('window.__CCF_HARNESS__.pointerEvents()');
    };
    const payloadOk = (events) => Array.isArray(events) && events.length === 3
      && events.every((e) => Object.keys(e).join(',') === 'areaId,u,v,juvenileId,frameKey' && e.frameKey === 'fixture-80x80-5lane-y0')
      && events[0].areaId === 'MA-C' && events[0].juvenileId === null && Math.hypot(events[0].u - 8.2, events[0].v - 36) < 0.25
      && events[1].areaId === 'MA-C' && events[1].juvenileId === 'MA-C-PJ01' && events[1].u === 5.5 && events[1].v === 44
      && events[2].areaId === 'MA-E' && events[2].juvenileId === null && Math.hypot(events[2].u - 4.5, events[2].v - 18) < 0.25;
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render({ mapStyle: 'satellite' }); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'satellite load (B18)');
    await idle();
    const satEvents = await clickTargets();
    await evaluate('window.__CCF_HARNESS__.clearPointerEvents()');
    const before = await evaluate('window.__CCF_HARNESS__.actions().unproject(640, 360)');
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 700, y: 400, button: 'left', clickCount: 1 });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700 + i * 8, y: 400, button: 'left', buttons: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 764, y: 400, button: 'left', clickCount: 1 });
    await idle();
    const after = await evaluate('window.__CCF_HARNESS__.actions().unproject(640, 360)');
    const dragEvents = (await evaluate('window.__CCF_HARNESS__.pointerEvents()')).length;
    const panned = Math.hypot(after.xM - before.xM, after.zM - before.zM) > 1;
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'clean-woodland' })`);
    await frames();
    const cwEvents = await clickTargets();
    record('B18', payloadOk(satEvents) && payloadOk(cwEvents) && dragEvents === 0 && panned,
      `satellite ${JSON.stringify(satEvents.map((e) => [e.areaId, +e.u.toFixed(3), +e.v.toFixed(3), e.juvenileId]))}; clean woodland ${JSON.stringify(cwEvents.map((e) => [e.areaId, +e.u.toFixed(3), +e.v.toFixed(3), e.juvenileId]))}; keys exactly {areaId,u,v,juvenileId,frameKey}; 64 px drag panned the map=${panned} and emitted ${dragEvents} callbacks`);

    // B19 layer content, accessible marks, focusArea without data change
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.render({ mapStyle: 'satellite', overlay: 'soil-moisture' }); ${SELECT}; })()`);
    await idle();
    const b19 = await evaluate(`(() => {
      const q = (s) => document.querySelectorAll(s);
      const L = (i, s) => q('[data-layer-index="' + i + '"] ' + s).length;
      const cell = document.querySelector('[data-layer-index="4"] .ccf-cell-moisture[data-area-id="MA-C"][data-cell="0:0"]');
      const pts = cell.getAttribute('points').split(' ').map((p) => p.split(',').map(Number));
      const span = (k) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));
      const l8 = document.querySelector('[data-layer-index="8"]');
      const sel = l8.lastElementChild;
      const dash = (s) => getComputedStyle(document.querySelector(s)).strokeDasharray;
      return {
        lanes: L(4, '.ccf-lane'), dry: L(4, '[data-moisture-class="DryFreeDraining"]'), moist: L(4, '[data-moisture-class="FreshMoistMineral"]'),
        cellSize: [span(0), span(1)], deadwood: L(5, '.ccf-deadwood'), crowns: L(6, '.ccf-crown'),
        statuses: [...new Set(Array.from(q('[data-layer-index="6"] .ccf-tree')).map((n) => n.getAttribute('data-status')))].sort(),
        juveniles: L(7, '.ccf-juvenile'), shelters: L(7, '.ccf-juvenile-shelter'),
        crop: L(8, '.ccf-mark-crop-ring') === 1 && L(8, '[data-mark-badge="C"] text') === 1,
        pendingDashed: dash('.ccf-mark-pending-ring') !== 'none', approvedSolid: dash('.ccf-mark-approved-ring') === 'none',
        ranks: Array.from(l8.querySelectorAll('.ccf-rank-badge text')).map((t) => t.textContent),
        selTop: sel.classList.contains('ccf-selection') && sel.getAttribute('data-selection-id') === 'MA-C-T02',
        selShape: Boolean(sel.querySelector('.ccf-selection-frame')) && sel.querySelector('.ccf-selection-tag-text').textContent === 'SEL' && sel.getAttribute('aria-label') === 'Selected tree MA-C-T02',
        rankAria: l8.querySelector('.ccf-rank-badge').getAttribute('aria-label'),
      };
    })()`);
    const frameBefore = await evaluate('JSON.stringify(window.__CCF_HARNESS__.debug().frame)');
    await evaluate(`window.__CCF_HARNESS__.adapter().focusArea('MA-A')`);
    await idle();
    const centreA = await evaluate('window.__CCF_HARNESS__.actions().unproject(640, 360)');
    await evaluate(`window.__CCF_HARNESS__.adapter().focusArea('MA-E')`);
    await idle();
    const centreE = await evaluate('window.__CCF_HARNESS__.actions().unproject(640, 360)');
    const focusSel = (await status()).selectionKept;
    const frameAfter = await evaluate('JSON.stringify(window.__CCF_HARNESS__.debug().frame)');
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'clean-woodland', overlay: 'soil-moisture' })`);
    await evaluate(`window.__CCF_HARNESS__.adapter().focusArea('MA-A')`);
    const cwA = await evaluate('window.__CCF_HARNESS__.debug().matrix.e');
    await evaluate(`window.__CCF_HARNESS__.adapter().focusArea('MA-E')`);
    const cwE = await evaluate('window.__CCF_HARNESS__.debug().matrix.e');
    await evaluate(`window.__CCF_HARNESS__.adapter().focusArea(null)`);
    const b19ok = b19.lanes === 5 && b19.dry === 576 && b19.moist === 544 && Math.abs(b19.cellSize[0] - 2.5) < 1e-9 && Math.abs(b19.cellSize[1] - 2.5) < 1e-9
      && b19.deadwood === 5 && b19.crowns === 20 && JSON.stringify(b19.statuses) === '["ApprovedFell","Felled","Living","NaturalDead","PendingFell"]'
      && b19.juveniles === 5 && b19.shelters === 1 && b19.crop && b19.pendingDashed && b19.approvedSolid && JSON.stringify(b19.ranks) === '["1","2"]'
      && b19.selTop && b19.selShape && Math.abs(centreA.xM - 8) < 0.5 && Math.abs(centreE.xM - 72) < 0.5 && focusSel && frameBefore === frameAfter && cwE < cwA;
    record('B19', b19ok,
      `L4 lanes=${b19.lanes}, moisture cells dry=${b19.dry}/moist=${b19.moist}, cell ${b19.cellSize.map((v) => v.toFixed(2)).join(' x ')} m; L5 deadwood=${b19.deadwood}; L6 crowns=${b19.crowns} [${b19.statuses}]; L7 juveniles=${b19.juveniles} (shelter ${b19.shelters}); L8 crop ring+C=${b19.crop}, pending dashed=${b19.pendingDashed}/approved solid=${b19.approvedSolid}, ranks=${b19.ranks}, selection on top with frame+SEL+aria=${b19.selTop && b19.selShape}; focusArea centres x=${centreA.xM.toFixed(2)} (MA-A) -> ${centreE.xM.toFixed(2)} (MA-E), frame unchanged=${frameBefore === frameAfter}, selection kept=${focusSel}`);

    // B20 part 1: session-only style and Guardrail 7 (the whole-run audit is recorded at the end)
    const b20 = await evaluate(`(() => {
      const h = window.__CCF_HARNESS__;
      const text = document.body.innerText + ' ' + Array.from(document.querySelectorAll('[aria-label]')).map((n) => n.getAttribute('aria-label')).join(' ');
      return { writes: h.storageWrites().length, local: localStorage.length, session: sessionStorage.length, cookie: document.cookie,
        guardrail: !/\\[(?:C|E)\\]|calibration disclaimer|not empirically validated/i.test(text), pageCsp: h.cspViolations().length };
    })()`);
    const reloadMark = await freshPage();
    await sleep(400);
    const reloadStyle = await evaluate(`document.querySelector('.ccf-ml-root').getAttribute('data-map-style')`);
    const reloadVendor = vendorRequests(reloadMark.log).length;
    const reloadWorkers = audit.workers.length - reloadMark.workers;

    const rootAttr = (name) => evaluate(`document.querySelector('.ccf-ml-root').getAttribute('${name}')`);
    const constructed = () => evaluate('window.__CCF_HARNESS__.constructedCount()');
    const diagKinds = () => evaluate('window.__CCF_HARNESS__.diagnostics()');
    const sanity = () => evaluate('window.__CCF_HARNESS__.crownScreenSanity()');

    // ===== Repair cycle 1 regression cases ======================================================

    // B21 antimeridian and high latitude: one longitude branch, or a defined fallback before MapLibre
    const b21 = [];
    const anchorCases = [
      { label: 'east crossing (anchor 179.9996 E)', patch: { lonDeg: 179.9996, bearingDeg: 0 }, expect: 'CROSSES_ANTIMERIDIAN' },
      { label: 'west crossing (anchor 179.9996 W, stand west of origin)', patch: { lonDeg: -179.9996, bearingDeg: 0, localOriginXM: 80 }, expect: 'CROSSES_ANTIMERIDIAN' },
      { label: 'Mercator latitude limit (anchor 85.0508 N)', patch: { latDeg: 85.0508, bearingDeg: 0 }, expect: 'OUTSIDE_MERCATOR_LATITUDE' },
      { label: 'near antimeridian, east side (179.99 E)', patch: { lonDeg: 179.99, bearingDeg: 0 }, expect: 'satellite' },
      { label: 'near antimeridian, west side (179.99 W)', patch: { lonDeg: -179.99, bearingDeg: 0, localOriginXM: 80 }, expect: 'satellite' },
      { label: 'high latitude (84.9 N, bearing 12.5)', patch: { latDeg: 84.9 }, expect: 'satellite' },
    ];
    for (const c of anchorCases) {
      await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render(); ${SELECT};
        const base = h.createFixtureFrame().geoAnchor; h.render({ mapStyle: 'satellite', geoAnchor: { ...base, ...${JSON.stringify(c.patch)} } }); })()`);
      if (c.expect === 'satellite') {
        await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'satellite ' + c.label);
        await idle();
        const m = await evaluate('window.__CCF_HARNESS__.measureSatelliteCrowns()');
        const s = await status();
        const san = await sanity();
        b21.push({ label: c.label, ok: s.style === 'satellite' && s.hasMap && m.count === 20 && m.maxErrM <= 0.002 && m.maxCentrePx < 0.5 && san.sane,
          detail: `satellite, radius err ${(m.maxErrM * 1000).toFixed(4)} mm, centre ${m.maxCentrePx.toFixed(4)} px, ${san.pxPerM.toFixed(3)} px/m, ratio spread ${san.ratioSpread.toFixed(5)}` });
      } else {
        await frames();
        const s = await status();
        const san = await sanity();
        const d = await diagKinds();
        const footprintDiag = d.find((x) => x.kind === 'footprint-unsupported');
        const n = await constructed();
        const failed = (await evaluate('window.__CCF_HARNESS__.debug().displayFailed'));
        b21.push({ label: c.label,
          ok: s.style === 'clean-woodland' && s.fallback === 'display-unavailable' && s.notice === COPY.display && s.noticeVisible && !s.hasMap && n === 0
            && footprintDiag && footprintDiag.code === c.expect && !failed && s.selectionKept && s.modals === 0 && s.crowns === 20 && san.sane,
          detail: `${s.style}/${s.fallback} code=${footprintDiag ? footprintDiag.code : 'none'}, maps=${n}, sticky=${failed}, ${san.pxPerM.toFixed(3)} px/m, spread ${Number(san.ratioSpread).toFixed(5)}, finite=${san.finite}, onStage=${san.onStage}` });
      }
    }
    // The footprint fallback is per frame, not sticky: a supported frame on the same adapter uses Satellite.
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); const base = h.createFixtureFrame().geoAnchor;
      h.render({ mapStyle: 'satellite', geoAnchor: { ...base, lonDeg: 179.9996, bearingDeg: 0 } }); h.render({ mapStyle: 'satellite' }); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'satellite after unsupported footprint');
    const b21Recover = (await status()).style === 'satellite';
    record('B21', b21.every((c) => c.ok) && b21Recover,
      `${b21.filter((c) => c.ok).length}/${b21.length} [${b21.map((c) => c.label + ': ' + (c.ok ? 'ok' : 'FAIL') + ' (' + c.detail + ')').join('; ')}]; supported frame after an unsupported one -> satellite=${b21Recover}`);

    // B22 an in-flight imagery probe can never undo the display fallback; a stuck start is bounded
    const heldImagery = `imagery: { url: '/fixtures/held-imagery.png', attribution: 'Synthetic local test imagery (not a real photograph)', boundsLocal: { minXM: -24, minZM: -24, maxXM: 104, maxZM: 104 } }`;
    const waitHeld = async (n, label) => {
      const end = Date.now() + 10000;
      while (srv.heldCount() < n) { if (Date.now() > end) throw new Error('timed out waiting for held imagery ' + label); await sleep(40); }
    };
    // (a) live map, new imagery request held, WebGL context lost, then the request is released
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render({ mapStyle: 'satellite' }); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady && window.__CCF_HARNESS__.debug().imageryLoaded', 'satellite + imagery (B22a)');
    await evaluate(SELECT);
    const mapsA = await constructed();
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite', ${heldImagery} })`);
    await waitHeld(1, 'B22a');
    const pendingA = await evaluate('window.__CCF_HARNESS__.debug().pendingProbes');
    const lostA = await evaluate('window.__CCF_HARNESS__.actions().loseContext()');
    await waitFor(`document.querySelector('.ccf-ml-root').getAttribute('data-fallback') === 'display-unavailable'`, 'context loss with pending imagery');
    const pendingAfterLoss = await evaluate('window.__CCF_HARNESS__.debug().pendingProbes');
    const releasedA = srv.releaseHeld();
    await sleep(1500);
    await frames();
    const sA = await status();
    const mapsAfterA = await constructed();
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite' })`);
    await sleep(600);
    const sA2 = await status();
    const okA = lostA && pendingA === 1 && pendingAfterLoss === 0 && releasedA >= 1 && sA.style === 'clean-woodland' && sA.fallback === 'display-unavailable'
      && sA.notice === COPY.display && sA.noticeVisible && !sA.hasMap && mapsAfterA === mapsA && sA.selectionKept && sA.crowns === 20
      && sA2.style === 'clean-woodland' && sA2.noticeVisible && !sA2.hasMap && (await constructed()) === mapsA;
    // (b) startup with the imagery held: Satellite comes up without it and the imagery notice appears in time
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create('default', { imageryTimeoutMs: 1500, loadTimeoutMs: 8000 }); h.render(); })()`);
    const t0 = Date.now();
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite', ${heldImagery} })`);
    await waitHeld(1, 'B22b');
    await waitFor(`document.querySelector('.ccf-ml-root').getAttribute('data-fallback') === 'imagery-unavailable'`, 'imagery timeout notice', 8000);
    const noticeMs = Date.now() - t0;
    await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'map ready with imagery held');
    const releasedB = srv.releaseHeld();
    await sleep(1200);
    await idle();
    const sB = await status();
    const layersB = await evaluate(`window.__CCF_HARNESS__.debug().style.layers.map((l) => l.id)`);
    const okB = releasedB >= 1 && noticeMs < 8000 && sB.style === 'satellite' && sB.fallback === 'imagery-unavailable' && sB.notice === COPY.imagery && sB.noticeVisible
      && !sB.attrVisible && sB.hasMap && JSON.stringify(layersB) === '["ccf-woodland-canvas","ccf-woodland-extent"]' && (await constructed()) === 1;
    // (c) module import that never finishes: the watchdog ends it, and a late import changes nothing
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create('delayed-loader', { loadTimeoutMs: 2000 }); h.render(); ${SELECT}; h.render({ mapStyle: 'satellite' }); })()`);
    const t1 = Date.now();
    await waitFor(`document.querySelector('.ccf-ml-root').getAttribute('data-fallback') === 'display-unavailable'`, 'watchdog on stuck module import', 6000);
    const watchdogMs = Date.now() - t1;
    await evaluate('window.__CCF_RELEASE_LOADER__()');
    await sleep(1200);
    const sC = await status();
    const okC = watchdogMs >= 1500 && sC.style === 'clean-woodland' && sC.notice === COPY.display && sC.noticeVisible && !sC.hasMap && (await constructed()) === 0 && sC.selectionKept;
    record('B22', okA && okB && okC,
      `(a) held imagery probe + WebGL loss: pending probes ${pendingA} -> ${pendingAfterLoss} (aborted), released ${releasedA}; after release style=${sA.style}, notice "${sA.notice}", map=${sA.hasMap}, maps constructed ${mapsA} -> ${mapsAfterA}; later satellite frame stays Clean Woodland=${sA2.style === 'clean-woodland'} [${okA ? 'ok' : 'FAIL'}]; `
      + `(b) startup with imagery held: imagery notice after ${noticeMs} ms (< 8000 watchdog), map ready, after release still ${sB.style}/${sB.fallback}, layers [${layersB}] [${okB ? 'ok' : 'FAIL'}]; `
      + `(c) stuck module import -> display fallback after ${watchdogMs} ms, late import ignored (maps=0, style=${sC.style}) [${okC ? 'ok' : 'FAIL'}]`);

    // B23 caller objects are never frozen/mutated; a frame with no drawable areas clears the overlay
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render(); })()`);
    const b23a = await evaluate(`(() => {
      const h = window.__CCF_HARNESS__;
      const raw = h.createFixtureFrame({ mapStyle: 'satellite' });
      raw.geoAnchor.provenance = { sourceCrs: 'EPSG:2157', steps: [{ tool: 'synthetic-test', at: '2026-11-28' }] };
      raw.extra = { nested: { list: [1, 2, 3] } };
      const before = JSON.stringify(raw);
      h.adapter().render(raw);
      const frozenInCaller = h.frozenObjectsIn(raw).length;
      let mutable = true;
      try { raw.geoAnchor.provenance.steps.push({ tool: 'later' }); raw.geoAnchor.provenance.steps.pop(); raw.geoAnchor.note = 'x'; delete raw.geoAnchor.note; } catch { mutable = false; }
      const f = h.debug().frame;
      const bad = h.createFixtureFrame({ mapStyle: 'satellite' });
      bad.geoAnchor.lonDeg = { value: -6.7 };
      h.adapter().render(bad);
      const badFrozen = h.frozenObjectsIn(bad).length;
      const badFallback = document.querySelector('.ccf-ml-root').getAttribute('data-fallback');
      h.adapter().render(raw);
      return { unchanged: JSON.stringify(raw) === before, frozenInCaller, mutable, adapterAnchorFrozen: Object.isFrozen(f.geoAnchor),
        adapterHasProvenance: Object.prototype.hasOwnProperty.call(f.geoAnchor, 'provenance'), distinct: f.geoAnchor !== raw.geoAnchor,
        badFrozen, badFallback };
    })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'satellite with provenance-bearing anchor');
    await idle();
    await evaluate(SELECT);
    await idle();
    const oldCrown = await centreOf('circle.ccf-crown[data-tree-id="MA-C-T02"]');
    const emptyState = async () => evaluate(`(() => {
      const d = window.__CCF_HARNESS__.debug();
      const groups = [4, 5, 6, 7, 8].map((i) => document.querySelector('[data-layer-index="' + i + '"]').childElementCount);
      return { groups, selection: document.querySelectorAll('.ccf-selection').length, matrix: d.matrix,
        transform: document.querySelector('.ccf-ml-world').getAttribute('transform'),
        reservedSlots: document.querySelectorAll('[data-layer-index="3"] [data-reserved-slot]').length };
    })()`);
    const emptyCases = [];
    for (const [label, style] of [['satellite frame with areas: []', 'satellite'], ['clean-woodland frame with areas: []', 'clean-woodland']]) {
      await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: '${style}', areas: [], frameKey: 'empty-${style}' })`);
      await frames();
      const st = await status();
      const es = await emptyState();
      await evaluate('window.__CCF_HARNESS__.clearPointerEvents()');
      await click(oldCrown);
      const events = await evaluate('window.__CCF_HARNESS__.pointerEvents()');
      emptyCases.push({ label, ok: st.crowns === 0 && es.groups.every((n) => n === 0) && es.selection === 0 && es.matrix === null && es.transform === null
        && es.reservedSlots === 4 && events.length === 0 && st.style === 'clean-woodland' && !st.hasMap && (await rootAttr('data-frame-key')) === 'empty-' + style,
        detail: `crowns=${st.crowns}, layer 4-8 children=[${es.groups}], selection marks=${es.selection}, matrix=${es.matrix}, clicks emitted=${events.length}` });
    }
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'clean-woodland', frameKey: 'refilled' })`);
    await frames();
    await evaluate('window.__CCF_HARNESS__.clearPointerEvents()');
    await click(await centreOf('circle.ccf-crown[data-tree-id="MA-C-T02"]'));
    const refill = await evaluate('window.__CCF_HARNESS__.pointerEvents()');
    const refillOk = (await status()).crowns === 20 && refill.length === 1 && refill[0].frameKey === 'refilled' && refill[0].areaId === 'MA-C' && (await status()).selectionKept;
    const b23aOk = b23a.unchanged && b23a.frozenInCaller === 0 && b23a.mutable && b23a.adapterAnchorFrozen && !b23a.adapterHasProvenance && b23a.distinct
      && b23a.badFrozen === 0 && b23a.badFallback === 'no-location';
    record('B23', b23aOk && emptyCases.every((c) => c.ok) && refillOk,
      `caller frame with nested anchor provenance: unchanged=${b23a.unchanged}, frozen caller objects=${b23a.frozenInCaller}, still mutable=${b23a.mutable}, adapter anchor copy frozen=${b23a.adapterAnchorFrozen} without provenance=${!b23a.adapterHasProvenance}; non-primitive lonDeg -> ${b23a.badFallback}, frozen caller objects=${b23a.badFrozen}; `
      + `${emptyCases.map((c) => c.label + ': ' + (c.ok ? 'ok' : 'FAIL') + ' (' + c.detail + ')').join('; ')}; populated frame afterwards: 20 crowns, click -> frameKey ${refill[0] ? refill[0].frameKey : 'none'} [${refillOk ? 'ok' : 'FAIL'}]`);

    // B25 attribution only while the imagery intersects the visible viewport
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render({ mapStyle: 'satellite',
      imagery: { url: '/fixtures/synthetic-imagery.png', attribution: 'Synthetic local test imagery (not a real photograph)', boundsLocal: { minXM: 2000, minZM: 2000, maxXM: 2128, maxZM: 2128 } } }); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady && window.__CCF_HARNESS__.debug().imageryLoaded', 'offscreen imagery loaded (B25)');
    await idle();
    const off = await status();
    const offVisible = await evaluate(`document.querySelector('[data-layer-index="2"]').getAttribute('data-imagery-visible')`);
    const offPaint = await evaluate('window.__CCF_HARNESS__.debug().rasterOpacity');
    await evaluate('window.__CCF_HARNESS__.actions().zoomBy(-6)');
    await idle();
    await waitFor(`!document.querySelector('.ccf-ml-attribution').hidden`, 'attribution once imagery is in view', 8000).catch(() => {});
    const inView = await status();
    await evaluate('window.__CCF_HARNESS__.actions().zoomBy(6)');
    await idle();
    const offAgain = await status();
    record('B25', !off.attrVisible && offVisible === 'false' && offPaint === 0.65 && inView.attrVisible && inView.attrText === 'Synthetic local test imagery (not a real photograph)' && !offAgain.attrVisible
      && off.fallback === 'none',
      `imagery loaded ~2 km outside the view (paint ${offPaint}): attribution hidden=${!off.attrVisible}, data-imagery-visible=${offVisible}; zoomed out until it is on screen: attribution visible=${inView.attrVisible}; zoomed back: hidden=${!offAgain.attrVisible}`);

    // B26 focus on a hidden lane keeps the view; destroy + mount on the same instance starts clean
    const crownPos = () => centreOf('circle.ccf-crown[data-tree-id="MA-C-T02"]');
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render({ mapStyle: 'clean-woodland', visibleAreaIds: ['MA-C'] }); })()`);
    await frames();
    const cw0 = await crownPos();
    await evaluate(`window.__CCF_HARNESS__.adapter().focusArea('MA-A')`);
    await frames();
    const cw1 = await crownPos();
    const cwFocus = await evaluate('window.__CCF_HARNESS__.debug().focusedAreaId');
    // Satellite half on a NEW adapter (repair cycle 2): it must not inherit the clean-woodland
    // focus state, so a satellite-only regression is caught on its own.
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render({ mapStyle: 'satellite', visibleAreaIds: ['MA-C'] }); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady', 'satellite single lane (B26)');
    await idle();
    const sat0 = await crownPos();
    const satFocusBefore = await evaluate('window.__CCF_HARNESS__.debug().focusedAreaId');
    await evaluate(`window.__CCF_HARNESS__.adapter().focusArea('MA-A')`);
    await idle();
    const sat1 = await crownPos();
    const satFocus = await evaluate('window.__CCF_HARNESS__.debug().focusedAreaId');
    const cwShift = Math.hypot(cw1.x - cw0.x, cw1.y - cw0.y);
    const satShift = Math.hypot(sat1.x - sat0.x, sat1.y - sat0.y);
    const cwHiddenOk = cwShift < 0.5 && cwFocus === null && Math.abs(cw0.x - W / 2) < 120;
    const satHiddenOk = satShift < 0.5 && satFocusBefore === null && satFocus === null;
    const hiddenOk = cwHiddenOk && satHiddenOk;
    // same-instance remount
    await evaluate(`(() => { const h = window.__CCF_HARNESS__; h.create(); h.render({ mapStyle: 'satellite' }); })()`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady && window.__CCF_HARNESS__.debug().imageryLoaded', 'satellite before remount');
    await idle();
    const beforeRemount = await status();
    await evaluate('window.__CCF_HARNESS__.remountSame()');
    await frames();
    const remounted = await evaluate(`(() => {
      const root = document.querySelectorAll('.ccf-ml-root');
      const d = window.__CCF_HARNESS__.debug();
      return { roots: root.length, style: root[0].getAttribute('data-map-style'), fallback: root[0].getAttribute('data-fallback'), frameKey: root[0].getAttribute('data-frame-key'),
        noticeHidden: document.querySelector('.ccf-ml-notice').hidden, attrHidden: document.querySelector('.ccf-ml-attribution').hidden,
        imageryVisible: document.querySelector('[data-layer-index="2"]').getAttribute('data-imagery-visible'),
        crowns: document.querySelectorAll('.ccf-crown').length, canvases: document.querySelectorAll('.ccf-ml-canvas canvas').length,
        hasMap: d.hasMap, activeStyle: d.activeStyle, mapReady: d.mapReady, imageryLoaded: d.imageryLoaded, watchdog: d.watchdogArmed };
    })()`);
    await evaluate(`window.__CCF_HARNESS__.render({ mapStyle: 'satellite' })`);
    await waitFor('window.__CCF_HARNESS__.debug().mapReady && window.__CCF_HARNESS__.debug().imageryLoaded', 'satellite after same-instance remount');
    await idle();
    const afterRemount = await status();
    const mRemount = await evaluate('window.__CCF_HARNESS__.measureSatelliteCrowns()');
    const remountOk = beforeRemount.style === 'satellite' && remounted.roots === 1 && remounted.style === 'clean-woodland' && remounted.fallback === 'none' && remounted.frameKey === ''
      && remounted.noticeHidden && remounted.attrHidden && remounted.imageryVisible === 'false' && remounted.crowns === 0 && remounted.canvases === 0 && !remounted.hasMap
      && remounted.activeStyle === 'clean-woodland' && !remounted.mapReady && !remounted.imageryLoaded && !remounted.watchdog
      && afterRemount.style === 'satellite' && afterRemount.attrVisible && afterRemount.crowns === 20 && mRemount.maxCentrePx < 0.5 && mRemount.maxErrM <= 0.002 && (await constructed()) === 2;
    record('B26', hiddenOk && remountOk,
      `focusArea on a hidden lane: clean woodland crown moved ${cwShift.toFixed(3)} px (x=${cw0.x.toFixed(1)}), focus=${cwFocus} [${cwHiddenOk ? 'ok' : 'FAIL'}]; satellite on a fresh adapter (focus before=${satFocusBefore}): crown moved ${satShift.toFixed(3)} px, focus=${satFocus} [${satHiddenOk ? 'ok' : 'FAIL'}]; `
      + `same-instance destroy+mount after Satellite: style=${remounted.style}, fallback=${remounted.fallback}, notice hidden=${remounted.noticeHidden}, attribution hidden=${remounted.attrHidden}, crowns=${remounted.crowns}, map canvases=${remounted.canvases}; next satellite frame rebuilt (maps constructed=2, centre ${mRemount.maxCentrePx.toFixed(4)} px, attribution visible=${afterRemount.attrVisible}) [${remountOk ? 'ok' : 'FAIL'}]`);

    // ===== Repair cycle 2 regression cases ======================================================
    const HX = 'window.__CCF_HARNESS__';
    const softWait = (expr, label, timeoutMs) => waitFor(expr, label, timeoutMs).then(() => true, () => false);
    const fallbackIs = (code) => `document.querySelector('.ccf-ml-root').getAttribute('data-fallback') === '${code}'`;
    const SYNTH_ATTR = 'Synthetic local test imagery (not a real photograph)';

    // B27 the whole imagery probe settles at its deadline, even when the decode stalls after the bytes arrived
    await freshPage();
    const deadline27 = 2200;
    const B27_RENDER_SANITY_MS = deadline27 + 8000; // sanity only; the deadline itself is asserted from the probe start
    const url27 = '/fixtures/synthetic-imagery.png?b27-stalled-decode';
    await evaluate(`(() => { const h = ${HX}; h.create('default', { imageryTimeoutMs: ${deadline27}, loadTimeoutMs: 9000 }); h.render(); ${SELECT}; h.holdDecodes(true); })()`);
    const log27 = srv.requestLog.length;
    const t27 = Date.now();
    // In-page clock: the time from render() to the moment data-fallback flips, observed synchronously.
    // The probe's own settlement is read from its 'imagery-probe-failed' diagnostic (time + reason):
    // it must settle from its deadline timer ('timeout') while the decode is still held, and the
    // notice must follow in the same task. Render-relative time includes WebGL/map start-up, which
    // concurrent load can stretch by seconds (repair cycle 3: 1,244 ms start-up gave a false failure),
    // so the deadline is asserted only relative to the probe's own start; the render-relative bound
    // is a generous sanity limit.
    await evaluate(`(() => {
      const root = document.querySelector('.ccf-ml-root');
      const t = window.__CCF_B27__ = { t0: performance.now(), noticeMs: null };
      new MutationObserver((list, obs) => {
        if (root.getAttribute('data-fallback') === 'imagery-unavailable') { t.noticeMs = performance.now() - t.t0; obs.disconnect(); }
      }).observe(root, { attributes: true, attributeFilter: ['data-fallback'] });
      ${HX}.render({ mapStyle: 'satellite', imagery: { url: '${url27}', attribution: '${SYNTH_ATTR}', boundsLocal: { minXM: -24, minZM: -24, maxXM: 104, maxZM: 104 } } });
    })()`);
    const held27 = await softWait(`${HX}.heldDecodeCount() >= 1`, 'decode held (B27)', 5000);
    const heldMs = Date.now() - t27;
    const bytes27 = srv.requestLog.slice(log27).filter((r) => r.pathname === '/fixtures/synthetic-imagery.png' && r.status === 200).length;
    const notice27 = await softWait(fallbackIs('imagery-unavailable'), 'imagery notice at the probe deadline (B27)', deadline27 + 6000);
    const noticeMs27 = Date.now() - t27;
    const atNotice = await evaluate(`(() => { const d = ${HX}.debug(); return { pending: d.pendingProbes, decodesStillHeld: ${HX}.heldDecodeCount(), pageNoticeMs: window.__CCF_B27__.noticeMs,
      started: ${HX}.diagnostics().filter((x) => x.kind === 'imagery-probe-started').map((x) => x.at - window.__CCF_B27__.t0),
      probe: ${HX}.diagnostics().filter((x) => x.kind === 'imagery-probe-failed').map((x) => ({ reason: x.reason, ms: x.at - window.__CCF_B27__.t0 })) }; })()`);
    const probe27 = atNotice.probe.length === 1 ? atNotice.probe[0] : { reason: 'none', ms: NaN };
    const probeLife27 = atNotice.started.length === 1 ? probe27.ms - atNotice.started[0] : NaN;
    const ready27 = await softWait(`${HX}.debug().mapReady`, 'map ready with decode held (B27)', 9000);
    await idle();
    const s27 = await status();
    const d27 = await evaluate(`(() => { const d = ${HX}.debug(); return { watchdog: d.watchdogArmed, imageryLoaded: d.imageryLoaded, layers: d.style ? d.style.layers.map((l) => l.id) : null, zoom: d.zoom }; })()`);
    // the map stays usable: it zooms and the overlay follows MapLibre exactly
    await evaluate(`${HX}.actions().zoomBy(0.5)`);
    await idle();
    const zoom27 = await evaluate(`${HX}.debug().zoom`);
    const m27 = await evaluate(`${HX}.measureSatelliteCrowns()`);
    // releasing the decode later changes nothing and cannot resurrect imagery
    const released27 = await evaluate(`${HX}.releaseDecodes()`);
    await sleep(1500);
    await idle();
    const s27b = await status();
    const d27b = await evaluate(`(() => { const d = ${HX}.debug(); return { imageryLoaded: d.imageryLoaded, layers: d.style.layers.map((l) => l.id), pending: d.pendingProbes,
      lateBitmaps: ${HX}.lateBitmapSizes(), visible: document.querySelector('[data-layer-index="2"]').getAttribute('data-imagery-visible') }; })()`);
    // the timed-out answer is cached per URL: the same imagery later is not fetched or decoded again
    const log27b = srv.requestLog.length;
    const heldBefore = await evaluate(`${HX}.heldDecodeCount()`);
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imageryOpacity: 0.9, imagery: { url: '${url27}', attribution: '${SYNTH_ATTR}', boundsLocal: { minXM: -24, minZM: -24, maxXM: 104, maxZM: 104 } } })`);
    await sleep(600);
    await idle();
    const s27c = await status();
    const refetched27 = srv.requestLog.slice(log27b).filter((r) => r.pathname === '/fixtures/synthetic-imagery.png').length;
    const heldAfter = await evaluate(`${HX}.heldDecodeCount()`);
    const maps27 = await constructed();
    await evaluate(`${HX}.holdDecodes(false)`);
    const ok27 = held27 && bytes27 === 1 && notice27 && atNotice.pageNoticeMs !== null && atNotice.probe.length === 1 && probe27.reason === 'timeout' && probeLife27 >= deadline27 - 5 && probeLife27 <= deadline27 + 150
      && atNotice.pageNoticeMs >= probe27.ms && atNotice.pageNoticeMs - probe27.ms <= 20 && atNotice.pageNoticeMs <= B27_RENDER_SANITY_MS && atNotice.pending === 0 && atNotice.decodesStillHeld >= 1
      && ready27 && s27.style === 'satellite' && s27.hasMap && s27.notice === COPY.imagery && s27.noticeVisible && !s27.attrVisible && s27.selectionKept && s27.crowns === 20 && s27.modals === 0
      && !d27.watchdog && !d27.imageryLoaded && JSON.stringify(d27.layers) === '["ccf-woodland-canvas","ccf-woodland-extent"]'
      && Math.abs(zoom27 - d27.zoom - 0.5) < 1e-6 && m27.count === 20 && m27.maxCentrePx < 0.5 && m27.maxErrM <= 0.002
      && released27 >= 1 && s27b.style === 'satellite' && s27b.fallback === 'imagery-unavailable' && s27b.notice === COPY.imagery && !s27b.attrVisible
      && !d27b.imageryLoaded && d27b.visible === 'false' && JSON.stringify(d27b.layers) === '["ccf-woodland-canvas","ccf-woodland-extent"]' && d27b.pending === 0
      && d27b.lateBitmaps.length === released27 && d27b.lateBitmaps.every(([w, h]) => w === 0 && h === 0)
      && s27c.fallback === 'imagery-unavailable' && s27c.notice === COPY.imagery && refetched27 === 0 && heldAfter === heldBefore && maps27 === 1;
    record('B27', ok27,
      `decode held after the image bytes arrived (server 200s=${bytes27}, held at ${heldMs} ms); imagery notice "${s27.notice}" ${atNotice.pageNoticeMs === null ? 'never' : atNotice.pageNoticeMs.toFixed(1) + ' ms'} after render() by the page clock; the probe started at ${atNotice.started.length === 1 ? atNotice.started[0].toFixed(1) : 'n/a'} ms and settled with reason "${probe27.reason}" ${Number(probeLife27).toFixed(1)} ms later (deadline ${deadline27} ms; must be 'timeout' within [deadline - 5, deadline + 150] of its start (5 ms clock tolerance); notice <= 20 ms after it; render-relative sanity limit ${B27_RENDER_SANITY_MS} ms; driver wall clock ${noticeMs27} ms) with the decode still held (${atNotice.decodesStillHeld}) and pending probes=${atNotice.pending}; `
      + `map ready, watchdog off=${!d27.watchdog}, no raster layer, selection kept; still usable: zoom +0.5 -> ${(zoom27 - d27.zoom).toFixed(3)}, crowns ${m27.count}, centre err ${m27.maxCentrePx.toFixed(4)} px; `
      + `released ${released27} decode(s) later: still ${s27b.style}/${s27b.fallback}, imageryLoaded=${d27b.imageryLoaded}, late bitmaps closed=${JSON.stringify(d27b.lateBitmaps)}; same URL again: refetches=${refetched27}, new decodes=${heldAfter - heldBefore}, notice kept=${s27c.fallback === 'imagery-unavailable'}, maps constructed=${maps27}`);

    // B28 a frame that hides the focused lane re-frames the visible woodland, in both styles
    const posOf = (id) => centreOf(`circle.ccf-crown[data-tree-id="${id}"]`);
    const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    await evaluate(`(() => { const h = ${HX}; h.create(); h.render({ mapStyle: 'satellite' }); })()`);
    const ready28 = await softWait(`${HX}.debug().mapReady`, 'satellite (B28)', 20000);
    await idle();
    await evaluate(`${HX}.adapter().focusArea('MA-A')`);
    await idle();
    const satFocused = await posOf('MA-E-T01');
    await evaluate(`${HX}.render({ mapStyle: 'satellite', visibleAreaIds: ['MA-E'] })`);
    await idle();
    const satAuto = await posOf('MA-E-T01');
    const satAutoState = await evaluate(`({ focus: ${HX}.debug().focusedAreaId, zoom: ${HX}.debug().zoom, maps: ${HX}.constructedCount() })`);
    const satAutoSanity = await sanity();
    await evaluate(`${HX}.adapter().focusArea(null)`);
    await idle();
    const satRef = await posOf('MA-E-T01');
    const satRefZoom = await evaluate(`${HX}.debug().zoom`);
    const satOk28 = ready28 && satAutoState.focus === null && dist(satAuto, satRef) < 0.5 && Math.abs(satAutoState.zoom - satRefZoom) < 1e-6
      && dist(satFocused, satRef) > 50 && satAutoSanity.onStage && satAutoState.maps === 1;
    await evaluate(`(() => { const h = ${HX}; h.create(); h.render({ mapStyle: 'clean-woodland' }); h.adapter().focusArea('MA-A'); })()`);
    await frames();
    const cwFocused = await posOf('MA-E-T01');
    await evaluate(`${HX}.render({ mapStyle: 'clean-woodland', visibleAreaIds: ['MA-E'] })`);
    await frames();
    const cwAuto = await posOf('MA-E-T01');
    const cwAutoState = await evaluate(`({ focus: ${HX}.debug().focusedAreaId, m: ${HX}.debug().matrix })`);
    await evaluate(`${HX}.adapter().focusArea(null)`);
    await frames();
    const cwRef = await posOf('MA-E-T01');
    const cwRefM = await evaluate(`${HX}.debug().matrix`);
    const cwOk28 = cwAutoState.focus === null && dist(cwAuto, cwRef) < 0.5 && JSON.stringify(cwAutoState.m) === JSON.stringify(cwRefM) && dist(cwFocused, cwRef) > 50;
    record('B28', satOk28 && cwOk28,
      `satellite: focused MA-A -> MA-E-T01 at x=${satFocused.x.toFixed(1)}; frame showing only MA-E -> x=${satAuto.x.toFixed(1)}, focus cleared=${satAutoState.focus === null}; focusArea(null) reference x=${satRef.x.toFixed(1)} (diff ${dist(satAuto, satRef).toFixed(3)} px, zoom diff ${Math.abs(satAutoState.zoom - satRefZoom).toExponential(1)}), on stage=${satAutoSanity.onStage} [${satOk28 ? 'ok' : 'FAIL'}]; `
      + `clean woodland: focused x=${cwFocused.x.toFixed(1)} -> hidden-focus frame x=${cwAuto.x.toFixed(1)} vs reference x=${cwRef.x.toFixed(1)} (diff ${dist(cwAuto, cwRef).toFixed(3)} px, same matrix=${JSON.stringify(cwAutoState.m) === JSON.stringify(cwRefM)}) [${cwOk28 ? 'ok' : 'FAIL'}]`);

    // B29 ineligible imagery is dropped before the footprint preflight; the supported stand still renders
    const anchor29 = { lonDeg: 179.99, bearingDeg: 0 }; // stand fits the one branch (B21); imagery reaching 2 km east does not
    const crossing = '{ minXM: -24, minZM: -24, maxXM: 2000, maxZM: 104 }';
    const b29 = [];
    const cases29 = [
      { label: 'remote imagery URL with antimeridian-crossing bounds', imagery: `{ url: 'https://imagery.example.invalid/tile.png', attribution: '${SYNTH_ATTR}', boundsLocal: ${crossing} }`, reason: /another origin/ },
      { label: 'same-origin imagery whose own bounds cross the antimeridian', imagery: `{ url: '/fixtures/b29-crossing-imagery.png', attribution: '${SYNTH_ATTR}', boundsLocal: ${crossing} }`, reason: /Imagery footprint unsupported/, code: 'CROSSES_ANTIMERIDIAN' },
      { label: 'same stand without an imagery descriptor (control)', imagery: 'null', reason: /No imagery source configured/ },
    ];
    const log29 = srv.requestLog.length;
    for (const c of cases29) {
      await evaluate(`(() => { const h = ${HX}; h.create(); h.render(); ${SELECT}; const base = h.createFixtureFrame().geoAnchor;
        h.render({ mapStyle: 'satellite', geoAnchor: { ...base, ...${JSON.stringify(anchor29)} }, imagery: ${c.imagery} }); })()`);
      const ready = await softWait(`${HX}.debug().mapReady && ${fallbackIs('imagery-unavailable')}`, 'satellite + imagery fallback ' + c.label, 20000);
      await idle();
      const st = await status();
      const d = await diagKinds();
      const notUsed = d.find((x) => x.kind === 'imagery-not-used');
      const layers = await evaluate(`${HX}.debug().style ? ${HX}.debug().style.layers.map((l) => l.id) : null`);
      const m = ready ? await evaluate(`${HX}.measureSatelliteCrowns()`) : { count: 0, maxCentrePx: NaN, maxErrM: NaN };
      const ok = ready && st.style === 'satellite' && st.hasMap && st.fallback === 'imagery-unavailable' && st.notice === COPY.imagery && st.noticeVisible && !st.attrVisible
        && st.selectionKept && st.modals === 0 && !d.some((x) => x.kind === 'footprint-unsupported') && notUsed && c.reason.test(notUsed.reason || '') && (!c.code || notUsed.code === c.code)
        && JSON.stringify(layers) === '["ccf-woodland-canvas","ccf-woodland-extent"]' && m.count === 20 && m.maxCentrePx < 0.5 && m.maxErrM <= 0.002;
      b29.push({ label: c.label, ok, detail: `${st.style}/${st.fallback}, imagery dropped: "${notUsed ? notUsed.reason : 'none'}"${notUsed && notUsed.code ? ' (' + notUsed.code + ')' : ''}, footprint fallback=${d.some((x) => x.kind === 'footprint-unsupported')}, crowns ${m.count}, centre err ${Number(m.maxCentrePx).toFixed(4)} px` });
    }
    const fetched29 = srv.requestLog.slice(log29).filter((r) => r.pathname === '/fixtures/b29-crossing-imagery.png').length;
    record('B29', b29.every((c) => c.ok) && fetched29 === 0,
      `${b29.filter((c) => c.ok).length}/${b29.length} on anchor 179.99 E: [${b29.map((c) => c.label + ': ' + (c.ok ? 'ok' : 'FAIL') + ' (' + c.detail + ')').join('; ')}]; dropped same-origin imagery requested=${fetched29} times`);

    // ===== Repair cycle 3 regression case =======================================================
    // B30 a decode that finishes after the probe deadline is never accepted, even when its
    // continuation runs before the overdue deadline timer (the reviewer's race, made deterministic)
    await freshPage();
    const deadline30 = 1500;
    const overshoot30 = 600; // the release happens 600 ms past the deadline (reviewer: 1,817 ms vs 1,200 ms)
    const url30 = '/fixtures/synthetic-imagery.png?b30-deadline-race';
    const imagery30 = (url) => `{ url: '${url}', attribution: '${SYNTH_ATTR}', boundsLocal: { minXM: -24, minZM: -24, maxXM: 104, maxZM: 104 } }`;
    const imageryRequests = (from) => srv.requestLog.slice(from).filter((r) => r.pathname === '/fixtures/synthetic-imagery.png').length;
    const layers30 = () => evaluate(`${HX}.debug().style ? ${HX}.debug().style.layers.map((l) => l.id) : null`);
    const NO_RASTER = '["ccf-woodland-canvas","ccf-woodland-extent"]';
    const probeFails30 = () => evaluate(`${HX}.diagnostics().filter((x) => x.kind === 'imagery-probe-failed').map((x) => x.reason)`);
    await evaluate(`(() => { const h = ${HX}; h.create('default', { imageryTimeoutMs: ${deadline30}, loadTimeoutMs: 9000 }); h.render(); ${SELECT}; h.holdDecodes('predecode'); })()`);
    const log30 = srv.requestLog.length;
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imagery: ${imagery30(url30)} })`);
    // the decode is held with its real bitmap already decoded, then the race is armed from the probe's own start
    const held30 = await softWait(`${HX}.readyHeldDecodes() >= 1`, 'decode held and pre-decoded (B30)', 6000);
    const armed30 = held30 && await evaluate(`(() => { const s = ${HX}.diagnostics().filter((x) => x.kind === 'imagery-probe-started');
      return s.length === 1 && ${HX}.armDeadlineRace(s[0].at, ${deadline30}, ${overshoot30}); })()`);
    const ran30 = armed30 && await softWait(`${HX}.raceRecord().pendingAfterTimerTurn !== undefined`, 'race ran (B30)', deadline30 + overshoot30 + 6000);
    const race30 = (await evaluate(`${HX}.raceRecord()`)) || {};
    const notice30 = await softWait(fallbackIs('imagery-unavailable'), 'imagery notice after the late decode (B30)', 6000);
    const ready30 = await softWait(`${HX}.debug().mapReady`, 'map ready (B30)', 9000);
    await idle();
    const s30 = await status();
    const d30 = await evaluate(`(() => { const d = ${HX}.debug(); return { imageryLoaded: d.imageryLoaded, pending: d.pendingProbes, watchdog: d.watchdogArmed,
      lateBitmaps: ${HX}.lateBitmapSizes(), visible: document.querySelector('[data-layer-index="2"]').getAttribute('data-imagery-visible') }; })()`);
    const layersA30 = await layers30();
    const failsA = await probeFails30();
    const requestsA = imageryRequests(log30);
    // the overdue timer has long run by now: still nothing resurrects
    await sleep(deadline30);
    await idle();
    const s30b = await status();
    const d30b = await evaluate(`({ imageryLoaded: ${HX}.debug().imageryLoaded, pending: ${HX}.debug().pendingProbes })`);
    const layersB30 = await layers30();
    // the timeout is cached per URL: the same imagery again is neither fetched nor decoded
    const heldBefore30 = await evaluate(`${HX}.heldDecodeCount()`);
    const logSame = srv.requestLog.length;
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imageryOpacity: 0.9, imagery: ${imagery30(url30)} })`);
    await sleep(600);
    await idle();
    const s30c = await status();
    const sameRefetch = imageryRequests(logSame);
    const heldAfter30 = await evaluate(`${HX}.heldDecodeCount()`);
    await evaluate(`${HX}.holdDecodes(false)`);
    // a healthy same-instance remount: the same URL still shows the exact notice without a refetch,
    // while a different, healthy imagery URL loads on the remounted map
    const logRemount = srv.requestLog.length;
    await evaluate(`(() => { const h = ${HX}; h.remountSame(); h.render({ mapStyle: 'satellite', imagery: ${imagery30(url30)} }); ${SELECT}; })()`);
    const readyR = await softWait(`${HX}.debug().mapReady && ${fallbackIs('imagery-unavailable')}`, 'remounted satellite keeps the cached timeout (B30)', 20000);
    await idle();
    const s30r = await status();
    const layersR30 = await layers30();
    const remountRefetch = imageryRequests(logRemount);
    const dR = await evaluate(`({ imageryLoaded: ${HX}.debug().imageryLoaded, hasMap: ${HX}.debug().hasMap })`);
    const mapsAfterRemount = await constructed();
    const logHealthy = srv.requestLog.length;
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imagery: ${imagery30('/fixtures/synthetic-imagery.png?b30-healthy-after-remount')} })`);
    const healthy30 = await softWait(`${HX}.debug().mapReady && ${HX}.debug().imageryLoaded`, 'healthy imagery after remount (B30)', 9000);
    await idle();
    const s30h = await status();
    const healthyFetches = imageryRequests(logHealthy);
    const logBack = srv.requestLog.length;
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imagery: ${imagery30(url30)} })`);
    const back30 = await softWait(`${fallbackIs('imagery-unavailable')} && !${HX}.debug().imageryLoaded`, 'timed-out URL again after healthy imagery (B30)', 6000);
    await idle();
    const s30k = await status();
    const backRefetch = imageryRequests(logBack);
    const raceSetUp = race30.ran === true && race30.pendingAtStart === 1 && race30.readyAtStart >= 1 && race30.beganMs < deadline30
      && race30.pendingBeforeRelease === 1 && race30.releasedAtMs >= deadline30 + overshoot30 && race30.released >= 1 && race30.pendingAfterMicrotask === 0;
    const phaseA = notice30 && ready30 && s30.style === 'satellite' && s30.hasMap && s30.fallback === 'imagery-unavailable' && s30.notice === COPY.imagery && s30.noticeVisible && !s30.attrVisible
      && s30.selectionKept && s30.crowns === 20 && s30.modals === 0 && !d30.imageryLoaded && d30.visible === 'false' && d30.pending === 0 && !d30.watchdog
      && JSON.stringify(layersA30) === NO_RASTER && JSON.stringify(failsA) === '["timeout"]' && requestsA === 1
      && d30.lateBitmaps.length === race30.released && d30.lateBitmaps.every(([w, h]) => w === 0 && h === 0);
    const phaseB = s30b.fallback === 'imagery-unavailable' && s30b.notice === COPY.imagery && !d30b.imageryLoaded && d30b.pending === 0 && JSON.stringify(layersB30) === NO_RASTER
      && s30c.fallback === 'imagery-unavailable' && s30c.notice === COPY.imagery && sameRefetch === 0 && heldAfter30 === heldBefore30;
    const phaseR = readyR && s30r.style === 'satellite' && s30r.notice === COPY.imagery && s30r.noticeVisible && !s30r.attrVisible && dR.hasMap && !dR.imageryLoaded
      && JSON.stringify(layersR30) === NO_RASTER && remountRefetch === 0 && mapsAfterRemount === 2
      && healthy30 && s30h.fallback === 'none' && s30h.attrVisible && healthyFetches >= 1
      && back30 && s30k.fallback === 'imagery-unavailable' && s30k.notice === COPY.imagery && !s30k.attrVisible && backRefetch === 0;
    record('B30', held30 && armed30 && ran30 && raceSetUp && phaseA && phaseB && phaseR,
      `race set up=${raceSetUp} (blocking task began ${Number(race30.beganMs).toFixed(1)} ms after the probe start with pending probes=${race30.pendingAtStart} and ${race30.readyAtStart} ready bitmap(s); deadline timer still queued at release (pending=${race30.pendingBeforeRelease}); `
      + `decode released ${Number(race30.releasedAtMs).toFixed(1)} ms after the probe start, deadline ${deadline30} ms; settled before the timer turn=${race30.pendingAfterMicrotask === 0}); `
      + `result: ${s30.style}/${s30.fallback}, notice "${s30.notice}", attribution hidden=${!s30.attrVisible}, layers=${JSON.stringify(layersA30)}, imageryLoaded=${d30.imageryLoaded}, probe failures=${JSON.stringify(failsA)}, server fetches=${requestsA}, late bitmaps closed=${JSON.stringify(d30.lateBitmaps)} [${phaseA ? 'ok' : 'FAIL'}]; `
      + `after the overdue timer: ${s30b.fallback}, imageryLoaded=${d30b.imageryLoaded}; same URL again: refetches=${sameRefetch}, new decodes=${heldAfter30 - heldBefore30} [${phaseB ? 'ok' : 'FAIL'}]; `
      + `healthy same-instance remount: same URL -> ${s30r.fallback} "${s30r.notice}", refetches=${remountRefetch}, raster=${JSON.stringify(layersR30) !== NO_RASTER}, maps constructed=${mapsAfterRemount}; healthy URL -> ${s30h.fallback}, attribution visible=${s30h.attrVisible} (fetches=${healthyFetches}); back to the timed-out URL -> ${s30k.fallback}, refetches=${backRefetch} [${phaseR ? 'ok' : 'FAIL'}]`);

    // ===== Repair cycle 4 regression case =======================================================
    // B31 a decode REJECTION that arrives after the probe deadline is a timeout, not an error: the
    // request is aborted with reason 'timeout', the timeout is cached per URL, and the exact imagery
    // fallback shows. The browser's own decoder rejects corrupt bytes; the rejection is withheld and
    // released inside a busy task already past the deadline, while the deadline timer is still queued
    // (the reviewer's reproduction, made deterministic). Control: the same corrupt bytes rejected in
    // time are still reported as 'error' and do not abort the request.
    await freshPage();
    const deadline31 = 1500;
    const overshoot31 = 600; // reviewer: rejection released at 1,820 ms into a 1,200 ms probe
    const url31 = '/fixtures/corrupt-imagery.png?b31-overdue-rejection';
    const urlCtl31 = '/fixtures/corrupt-imagery.png?b31-timely-rejection';
    const exactRequests = (from, url) => srv.requestLog.slice(from).filter((r) => r.url === url).length;
    const probeFor = (url) => evaluate(`${HX}.debug().probes.find((p) => new URL(p.url).pathname + new URL(p.url).search === '${url}') || null`);
    const failsFor = (url) => evaluate(`${HX}.diagnostics().filter((x) => x.kind === 'imagery-probe-failed' && x.url && new URL(x.url).pathname + new URL(x.url).search === '${url}').map((x) => x.reason)`);
    await evaluate(`(() => { const h = ${HX}; h.create('default', { imageryTimeoutMs: ${deadline31}, loadTimeoutMs: 9000 }); h.render(); ${SELECT}; })()`);
    // control: a timely native decode rejection -> 'error', request not aborted, exact notice, no raster
    const logCtl31 = srv.requestLog.length;
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imagery: ${imagery30(urlCtl31)} })`);
    const ctlNotice31 = await softWait(`${fallbackIs('imagery-unavailable')} && ${HX}.debug().pendingProbes === 0`, 'timely rejection notice (B31 control)', 6000);
    const ctlReady31 = await softWait(`${HX}.debug().mapReady`, 'map ready (B31 control)', 9000);
    await idle();
    const s31c = await status();
    const probeCtl31 = await probeFor(urlCtl31);
    const failsCtl31 = await failsFor(urlCtl31);
    const layersCtl31 = await layers30();
    const ctlFetches31 = exactRequests(logCtl31, urlCtl31);
    const controlOk31 = ctlNotice31 && ctlReady31 && s31c.fallback === 'imagery-unavailable' && s31c.notice === COPY.imagery && s31c.noticeVisible && !s31c.attrVisible
      && probeCtl31 && probeCtl31.settled && probeCtl31.reason === 'error' && probeCtl31.aborted === false && JSON.stringify(failsCtl31) === '["error"]'
      && JSON.stringify(layersCtl31) === NO_RASTER && ctlFetches31 === 1;
    // overdue: hold the native rejection, then release it 600 ms past the deadline inside a busy task
    await evaluate(`${HX}.holdDecodes('predecode')`);
    const log31 = srv.requestLog.length;
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imagery: ${imagery30(url31)} })`);
    const held31 = await softWait(`${HX}.rejectedHeldDecodes() >= 1`, 'native decode rejection held (B31)', 6000);
    const armed31 = held31 && await evaluate(`(() => { const s = ${HX}.diagnostics().filter((x) => x.kind === 'imagery-probe-started' && new URL(x.url).search === '?b31-overdue-rejection');
      return s.length === 1 && ${HX}.armDeadlineRace(s[0].at, ${deadline31}, ${overshoot31}); })()`);
    const ran31 = armed31 && await softWait(`${HX}.raceRecord().pendingAfterTimerTurn !== undefined`, 'race ran (B31)', deadline31 + overshoot31 + 6000);
    const race31 = (await evaluate(`${HX}.raceRecord()`)) || {};
    const notice31 = await softWait(fallbackIs('imagery-unavailable'), 'imagery notice after the overdue rejection (B31)', 6000);
    const ready31 = await softWait(`${HX}.debug().mapReady`, 'map ready (B31)', 9000);
    await idle();
    const s31 = await status();
    const probe31 = await probeFor(url31);
    const fails31 = await failsFor(url31);
    const rejections31 = await evaluate(`${HX}.decodeRejections()`);
    const d31 = await evaluate(`(() => { const d = ${HX}.debug(); return { imageryLoaded: d.imageryLoaded, pending: d.pendingProbes, watchdog: d.watchdogArmed,
      visible: document.querySelector('[data-layer-index="2"]').getAttribute('data-imagery-visible') }; })()`);
    const layersA31 = await layers30();
    const fetches31 = exactRequests(log31, url31);
    // the overdue timer has long run by now: the answer does not change
    await sleep(deadline31);
    await idle();
    const s31b = await status();
    const probe31b = await probeFor(url31);
    const layersB31 = await layers30();
    // cached per URL: the same imagery again is neither fetched nor decoded
    const heldBefore31 = await evaluate(`${HX}.heldDecodeCount()`);
    const logSame31 = srv.requestLog.length;
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imageryOpacity: 0.9, imagery: ${imagery30(url31)} })`);
    await sleep(600);
    await idle();
    const s31s = await status();
    const sameRefetch31 = exactRequests(logSame31, url31);
    const heldAfter31 = await evaluate(`${HX}.heldDecodeCount()`);
    await evaluate(`${HX}.holdDecodes(false)`);
    // a healthy same-instance remount keeps both cached results (timeout and error) without refetching
    const logRemount31 = srv.requestLog.length;
    await evaluate(`(() => { const h = ${HX}; h.remountSame(); h.render({ mapStyle: 'satellite', imagery: ${imagery30(url31)} }); ${SELECT}; })()`);
    const readyR31 = await softWait(`${HX}.debug().mapReady && ${fallbackIs('imagery-unavailable')}`, 'remounted satellite keeps the cached timeout (B31)', 20000);
    await idle();
    const s31r = await status();
    const layersR31 = await layers30();
    const probeR31 = await probeFor(url31);
    const dR31 = await evaluate(`({ imageryLoaded: ${HX}.debug().imageryLoaded, hasMap: ${HX}.debug().hasMap })`);
    const mapsAfterRemount31 = await constructed();
    await evaluate(`${HX}.render({ mapStyle: 'satellite', imagery: ${imagery30(urlCtl31)} })`);
    await sleep(400);
    await idle();
    const s31e = await status();
    const probeCtlR31 = await probeFor(urlCtl31);
    const remountRefetch31 = exactRequests(logRemount31, url31) + exactRequests(logRemount31, urlCtl31);
    const raceSetUp31 = race31.ran === true && race31.pendingAtStart === 1 && race31.rejectedAtStart >= 1 && race31.readyAtStart === 0 && race31.beganMs < deadline31
      && race31.pendingBeforeRelease === 1 && race31.releasedAtMs >= deadline31 + overshoot31 && race31.released >= 1 && race31.pendingAfterMicrotask === 0
      && rejections31.length === race31.released;
    const phaseA31 = notice31 && ready31 && s31.style === 'satellite' && s31.hasMap && s31.fallback === 'imagery-unavailable' && s31.notice === COPY.imagery && s31.noticeVisible && !s31.attrVisible
      && s31.selectionKept && s31.crowns === 20 && s31.modals === 0 && !d31.imageryLoaded && d31.visible === 'false' && d31.pending === 0 && !d31.watchdog
      && probe31 && probe31.settled && probe31.reason === 'timeout' && probe31.aborted === true && probe31.abortReason === 'timeout'
      && JSON.stringify(fails31) === '["timeout"]' && JSON.stringify(layersA31) === NO_RASTER && fetches31 === 1;
    const phaseB31 = s31b.fallback === 'imagery-unavailable' && s31b.notice === COPY.imagery && probe31b && probe31b.reason === 'timeout' && JSON.stringify(layersB31) === NO_RASTER
      && s31s.fallback === 'imagery-unavailable' && s31s.notice === COPY.imagery && sameRefetch31 === 0 && heldAfter31 === heldBefore31;
    const phaseR31 = readyR31 && s31r.style === 'satellite' && s31r.notice === COPY.imagery && s31r.noticeVisible && !s31r.attrVisible && dR31.hasMap && !dR31.imageryLoaded
      && JSON.stringify(layersR31) === NO_RASTER && mapsAfterRemount31 === 2 && probeR31 && probeR31.reason === 'timeout' && probeR31.aborted === true
      && s31e.fallback === 'imagery-unavailable' && s31e.notice === COPY.imagery && probeCtlR31 && probeCtlR31.reason === 'error' && probeCtlR31.aborted === false && remountRefetch31 === 0;
    record('B31', controlOk31 && held31 && armed31 && ran31 && raceSetUp31 && phaseA31 && phaseB31 && phaseR31,
      `control (timely native rejection of the same corrupt bytes): ${s31c.fallback}, notice "${s31c.notice}", probe reason=${probeCtl31 && probeCtl31.reason}, aborted=${probeCtl31 && probeCtl31.aborted}, failures=${JSON.stringify(failsCtl31)}, layers=${JSON.stringify(layersCtl31)}, fetches=${ctlFetches31} [${controlOk31 ? 'ok' : 'FAIL'}]; `
      + `race set up=${raceSetUp31} (blocking task began ${Number(race31.beganMs).toFixed(1)} ms after the probe start with pending probes=${race31.pendingAtStart}, ${race31.rejectedAtStart} held native rejection(s), ${race31.readyAtStart} bitmaps; deadline timer still queued at release (pending=${race31.pendingBeforeRelease}); `
      + `rejection ${JSON.stringify(rejections31.map((r) => r.name))} released ${Number(race31.releasedAtMs).toFixed(1)} ms after the probe start, deadline ${deadline31} ms; settled before the timer turn=${race31.pendingAfterMicrotask === 0}); `
      + `result: ${s31.style}/${s31.fallback}, notice "${s31.notice}", attribution hidden=${!s31.attrVisible}, layers=${JSON.stringify(layersA31)}, probe reason=${probe31 && probe31.reason}, abort emitted=${probe31 && probe31.aborted} (reason ${probe31 && probe31.abortReason}), failures=${JSON.stringify(fails31)}, server fetches=${fetches31} [${phaseA31 ? 'ok' : 'FAIL'}]; `
      + `after the overdue timer: ${s31b.fallback}, reason=${probe31b && probe31b.reason}; same URL again: refetches=${sameRefetch31}, new decodes=${heldAfter31 - heldBefore31} [${phaseB31 ? 'ok' : 'FAIL'}]; `
      + `same-instance remount: overdue URL -> ${s31r.fallback} "${s31r.notice}" (cached reason ${probeR31 && probeR31.reason}, aborted ${probeR31 && probeR31.aborted}), timely URL -> ${s31e.fallback} (cached reason ${probeCtlR31 && probeCtlR31.reason}), refetches=${remountRefetch31}, raster=${JSON.stringify(layersR31) !== NO_RASTER}, maps constructed=${mapsAfterRemount31} [${phaseR31 ? 'ok' : 'FAIL'}]`);

    // B32 integration staging (repair cycle 7): Part 1 modules are gate-shaped, the staging manifest covers
    // every module exactly once, and the Part 2 registrations are reported PENDING (direct merge not
    // authorised). In-run sensitivity on disposable temp copies: a dynamic import, a re-export, a CR byte or
    // a manifest missing one module must each fail, and the manifest applied to a temp copy of this checkout's
    // shell files (simulate-part2.mjs) must make the candidate check report INTEGRATED.
    const b32 = runStaging();
    const b32Tmp = mkdtempSync(join(tmpdir(), 'ccf-ml-b32-'));
    const b32Mutant = (label, mutate) => {
      const multi = join(b32Tmp, label, 'multi');
      mkdirSync(join(multi, 'map'), { recursive: true });
      cpSync(join(STAGING_LAB, 'src/Ui/multi/map/maplibre'), join(multi, 'map/maplibre'), { recursive: true });
      const opts = mutate(multi) || {};
      const r = runStaging({ multiRoot: multi, ...opts });
      return { label, failed: !r.part1Ok, first: r.problems[0] || 'none' };
    };
    const appendTo = (multi, file, text) => writeFileSync(join(multi, 'map/maplibre', file), readFileSync(join(multi, 'map/maplibre', file), 'utf8') + text);
    const b32Sens = [
      b32Mutant('dynamic-import', (m) => appendTo(m, 'clean-woodland.js', "export const lateLoad = () => import('./layer-stack.js');\n")),
      b32Mutant('re-export', (m) => appendTo(m, 'layer-stack.js', "export { focusBox } from './frame-projector.js';\n")),
      b32Mutant('cr-byte', (m) => appendTo(m, 'geo-anchor.js', '// windows line\r\n')),
      b32Mutant('manifest-missing-module', (m) => {
        const manifest = JSON.parse(readFileSync(STAGING_MANIFEST, 'utf8'));
        manifest.modules = manifest.modules.filter((x) => x.file !== 'map/maplibre/clean-woodland.js');
        const p = join(m, '..', 'manifest.json');
        writeFileSync(p, JSON.stringify(manifest));
        return { manifestPath: p };
      }),
    ];
    const b32SimLab = join(b32Tmp, 'candidate');
    mkdirSync(b32SimLab);
    cpSync(join(STAGING_LAB, 'src/Ui'), join(b32SimLab, 'src/Ui'), { recursive: true, filter: (src) => !/[\\/](bin|obj)$/.test(src) });
    simulatePart2(b32SimLab);
    const b32Sim = runStaging({ candidateLab: b32SimLab });
    rmSync(b32Tmp, { recursive: true, force: true });
    const b32PendingKinds = b32.pending.reduce((acc, x) => ({ ...acc, [x.kind]: (acc[x.kind] || 0) + 1 }), {});
    record('B32', b32.ok && b32.part1Ok && !b32.integrated && b32.pending.length > 0 && b32.modules.length === 7
      && JSON.stringify([...b32.manifestModules].sort()) === JSON.stringify([...b32.modules].sort())
      && b32Sens.every((x) => x.failed) && b32Sim.ok && b32Sim.integrated,
      `Part 1 shape: ${b32.modules.length} .js modules under map/maplibre pass the module-graph gate rules (no dynamic import, re-export, CR/BOM, non-.js or escaping specifiers) and integration-staging.json lists each exactly once [${b32.part1Ok ? 'ok' : 'FAIL: ' + b32.problems.join('; ')}]; `
      + `DIRECT MERGE NOT AUTHORISED: ${b32.pending.length} Part 2 registration(s) pending on this branch ${JSON.stringify(b32PendingKinds)} (module routes, embedded resources, static assets, main.js import edge, adapter.css link, CSP img-src); `
      + `sensitivity on temp copies: ${b32Sens.map((x) => `${x.label} -> ${x.failed ? 'fails' : 'NOT DETECTED'} (${x.first})`).join('; ')}; `
      + `manifest applied to a temp copy of this checkout's shell (simulate-part2.mjs) -> candidate ${b32Sim.integrated ? 'INTEGRATED' : 'NOT INTEGRATED: ' + b32Sim.problems.slice(0, 3).join('; ')}, pending=${b32Sim.pending.length}`);

    // ===== Whole-run checks (B08, B20 audit, B24) ===============================================
    await freshPage();
    await sleep(300);
    // B24 scenario 1, mixed duplicate (repair cycle 5): request A to an exact URL reaches the server, which
    // never answers it; the client aborts A, so the server itself observes an ABORTED write (connection
    // closed before any response). Request B to the SAME exact URL then gets a completed 200.
    const MIXED_URL = '/fixtures/abandoned-then-ok.txt?b24-mixed-duplicate';
    const mixedReceipts = () => srv.receiptLog.filter((r) => r.url === MIXED_URL);
    await evaluate(`(() => { window.__B24A__ = new AbortController(); window.__B24A_RESULT__ = fetch(${JSON.stringify(MIXED_URL)}, { signal: window.__B24A__.signal, cache: 'no-store' }).then(() => 'responded', (e) => e.name); return true; })()`);
    for (let end = Date.now() + 5000; mixedReceipts().length < 1 && Date.now() < end;) await sleep(20);
    const mixedRun = await evaluate(`(async () => { window.__B24A__.abort(); const a = await window.__B24A_RESULT__;
      const r = await fetch(${JSON.stringify(MIXED_URL)}, { cache: 'no-store' }); return { a, status: r.status, body: await r.text() }; })()`);
    for (let end = Date.now() + 2000; !(mixedReceipts()[0] && receiptOutcome(mixedReceipts()[0]) === 'aborted') && Date.now() < end;) await sleep(20);
    // B24 scenarios 2 and 3 (repair cycle 7, the sixth review's reproductions, done for real). Request A is
    // paused INSIDE the browser by CDP Fetch interception, so it never reaches the server; request B to the
    // SAME exact URL is let through and gets a completed 200; A is canceled. Concurrent: B is sent ~65 ms
    // after A is paused and A is canceled after B's 200. Sequential: A is canceled first, then B is sent.
    // Either way the server's ONLY receipt for the URL is B's completed write, which A's cancellation must
    // never be allowed to claim.
    const CONC_URL = '/fixtures/same-url-ok.txt?b24-concurrent';
    const SEQ_URL = '/fixtures/same-url-ok.txt?b24-sequential';
    const sameUrlReceipts = (url) => srv.receiptLog.filter((r) => r.url === url);
    const pausedEvents = [];
    cdp.listeners.push((msg) => { if (msg.method === 'Fetch.requestPaused') pausedEvents.push({ ...msg.params, pausedAt: Date.now() }); });
    // Fixture plumbing matches the paused URL itself (path + query), never through exactKey(): the
    // accounting key function is what some mutations change, and the setup must not depend on it.
    const pathAndQuery = (u) => { const x = new URL(u, srv.baseUrl); return x.pathname + x.search; };
    const pausedFor = async (url, n) => {
      for (let end = Date.now() + 5000; Date.now() < end; await sleep(10)) {
        const list = pausedEvents.filter((e) => pathAndQuery(e.request.url) === url);
        if (list.length >= n) return list;
      }
      throw new Error(`B24 same-URL scenario: request ${n} to ${url} was never paused`);
    };
    // Bounded wait for A's own loadingFailed; it is absent when a mutation withholds A's CDP events.
    const canceledSeen = async (networkId) => {
      for (let end = Date.now() + 2000; Date.now() < end; await sleep(10)) if (audit.requests.get('page|' + networkId)?.failed) return true;
      return false;
    };
    const startCancelable = (name, url) => evaluate(`(() => { window.${name} = new AbortController(); window.${name}_RESULT = fetch(${JSON.stringify(url)}, { signal: window.${name}.signal, cache: 'no-store' }).then(() => 'responded', (e) => e.name); return true; })()`);
    const startPlain = (name, url) => evaluate(`(() => { window.${name}_RESULT = fetch(${JSON.stringify(url)}, { cache: 'no-store' }).then(async (r) => ({ status: r.status, body: await r.text() }), (e) => ({ error: e.name })); return true; })()`);
    const cancel = (name) => evaluate(`(async () => { window.${name}.abort(); return window.${name}_RESULT; })()`);
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/fixtures/same-url-ok.txt?b24-*', requestStage: 'Request' }] });
    // Concurrent: A paused before the server, B sent ~65 ms later and answered, then A canceled.
    await startCancelable('__B24C_A', CONC_URL);
    const concPausedA = (await pausedFor(CONC_URL, 1))[0];
    await sleep(65);
    await startPlain('__B24C_B', CONC_URL);
    const concPausedB = (await pausedFor(CONC_URL, 2))[1];
    await cdp.send('Fetch.continueRequest', { requestId: concPausedB.requestId });
    const concB = await evaluate('window.__B24C_B_RESULT');
    const concA = await cancel('__B24C_A');
    const concASeen = await canceledSeen(concPausedA.networkId);
    // Sequential: A paused before the server and canceled; only then is B sent and answered.
    await startCancelable('__B24S_A', SEQ_URL);
    const seqPausedA = (await pausedFor(SEQ_URL, 1))[0];
    const seqA = await cancel('__B24S_A');
    const seqASeen = await canceledSeen(seqPausedA.networkId);
    const seqBSentAt = Date.now();
    await startPlain('__B24S_B', SEQ_URL);
    const seqPausedB = (await pausedFor(SEQ_URL, 2))[1];
    await cdp.send('Fetch.continueRequest', { requestId: seqPausedB.requestId });
    const seqB = await evaluate('window.__B24S_B_RESULT');
    await cdp.send('Fetch.disable');
    // B24 scenarios 4 and 5 (delta-review repair 1, the delta review's Chromium witness done in-run). Request A
    // to an exact URL reaches the server, which writes 200 headers and one body chunk and then holds the body
    // open; the page reads that chunk and cancels A, so A has BOTH a response event and a canceled loading
    // failure, and its own receipt is aborted/after-write. Request B to the SAME exact URL gets a completed 200.
    //   post-header sequential: B is sent ~100 ms after A's cancellation;
    //   post-header concurrent: B is sent and fully answered while A is still open, then A is canceled.
    const PH_SEQ_URL = '/fixtures/headers-then-cancel.txt?b24-post-header-sequential';
    const PH_CONC_URL = '/fixtures/headers-then-cancel.txt?b24-post-header-concurrent';
    const postHeaderRun = (url, concurrent) => evaluate(`(async () => {
      const url = ${JSON.stringify(url)};
      const ctl = new AbortController();
      const a = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
      const reader = a.body.getReader();
      const first = await reader.read();
      const chunk = new TextDecoder().decode(first.value);
      const fetchB = async () => { const r = await fetch(url, { cache: 'no-store' }); return { status: r.status, body: await r.text() }; };
      let b = null;
      if (${concurrent ? 'true' : 'false'}) b = await fetchB();
      ctl.abort();
      let aEnd = 'not canceled';
      try { await reader.read(); } catch (e) { aEnd = e.name; }
      const canceledAt = Date.now();
      if (!b) { await new Promise((r) => setTimeout(r, 100)); b = await fetchB(); }
      return { aStatus: a.status, chunk, aEnd, canceledAt, bStatus: b.status, bBody: b.body };
    })()`);
    const phSeqRun = await postHeaderRun(PH_SEQ_URL, false);
    const phConcRun = await postHeaderRun(PH_CONC_URL, true);
    for (const url of [PH_SEQ_URL, PH_CONC_URL]) {
      for (let end = Date.now() + 2000; !(sameUrlReceipts(url)[0] && receiptOutcome(sameUrlReceipts(url)[0]) === 'aborted') && Date.now() < end;) await sleep(20);
    }
    await sleep(100);
    const direct404 = await fetch(srv.baseUrl + '/no-such-file');
    const nodeResponses = [{ path: '/no-such-file', url: '/no-such-file', status: direct404.status, session: 'node', csp: direct404.headers.get('content-security-policy'), referrer: direct404.headers.get('referrer-policy') }];
    await direct404.arrayBuffer();
    await sleep(200);
    await Promise.allSettled(audit.setupTasks);
    const browserResponses = audit.responses.slice();
    const unanswered = [...audit.requests.values()].filter((r) => !r.responded && !r.failed);
    const serverResponses = srv.requestLog.slice();
    const badBrowser = headerMismatches(browserResponses);
    const badServer = headerMismatches(serverResponses);
    const badNode = headerMismatches(nodeResponses);
    const auditClean = audit.consoleErrors.length === 0 && audit.cspViolations.length === 0 && audit.failedRequests.length === 0 && audit.nonLoopbackRequests.length === 0
      && audit.setupFailures.length === 0 && unanswered.length === 0;
    record('B08', browserResponses.length > 0 && badBrowser.length === 0 && badServer.length === 0 && badNode.length === 0 && nodeResponses[0].status === 404
      && audit.nonLoopbackRequests.length === 0 && audit.failedRequests.length === 0,
      `whole run, checked at the end: ${browserResponses.length} browser responses (page + worker sessions), ${serverResponses.length} server-written responses and the node-side 404 all carry the exact CSP + Referrer-Policy (mismatches browser=${badBrowser.length}, server=${badServer.length}, node=${badNode.length}); http requests=${audit.httpRequests}, non-loopback=${audit.nonLoopbackRequests.length}, failed=${audit.failedRequests.length}`);

    record('B20', b20.writes === 0 && b20.local === 0 && b20.session === 0 && b20.cookie === '' && b20.guardrail && b20.pageCsp === 0
      && reloadStyle === 'clean-woodland' && reloadVendor === 0 && reloadWorkers === 0 && auditClean,
      `storage writes=${b20.writes}, local/session items=${b20.local}/${b20.session}, cookies="${b20.cookie}", no [C]/[E]/disclaimers=${b20.guardrail}; fresh load style=${reloadStyle}, vendor requests=${reloadVendor}, workers=${reloadWorkers}; whole run (B01-B32): console errors=${audit.consoleErrors.length}, CSP violations=${audit.cspViolations.length}, failed requests=${audit.failedRequests.length}, non-loopback=${audit.nonLoopbackRequests.length}, audit setup failures=${audit.setupFailures.length}, unanswered requests=${unanswered.length}`);

    // B24 the header gate covers every kind of response and is sensitive to a single late loss
    const browserPaths = new Set(browserResponses.map((r) => r.path));
    const requiredBrowser = ['/harness.html', '/harness/harness.js', '/harness/fixture-80x80.mjs', '/map/contract.js', '/map/maplibre/adapter.js', '/map/maplibre/adapter.css',
      LOADER_PATH, '/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl.mjs', WORKER_PATH, '/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl.css',
      '/fixtures/synthetic-imagery.png', '/fixtures/not-an-image.png', '/fixtures/corrupt-imagery.png', '/harness/fixtures/silent-worker.mjs', '/fixtures/same-url-ok.txt',
      '/fixtures/headers-then-cancel.txt'];
    const missingBrowser = requiredBrowser.filter((x) => !browserPaths.has(x));
    const heldServer = serverResponses.filter((r) => r.pathname === '/fixtures/held-imagery.png');
    const server404 = serverResponses.filter((r) => r.status === 404);
    // Repair cycle 7: every browser request is paired with its OWN server receipt using the server's own
    // write outcome (completed / aborted), never browser cancellation time (reconcileAttempts).
    const browserRequests = [...audit.requests.values()];
    const receipts = srv.receiptLog.slice();
    const reconcileWith = (over = {}) => reconcileAttempts({ receipts, nodeSide: nodeResponses, browserRequests, ...over });
    const recon = reconcileWith();
    const reconKeys = (r) => JSON.stringify({ server: [...new Set([...r.serverWithoutBrowser, ...r.pendingReceipts].map((t) => t.key))].sort(), browser: [...new Set(r.browserWithoutServer.map((t) => t.key))].sort() });
    const NO_GAPS = JSON.stringify({ server: [], browser: [] });
    // Every failure gap of one reconciliation; the whole-run B24 condition requires all of them to be empty.
    const accountingClean = (r) => r.serverWithoutBrowser.length === 0 && r.browserWithoutServer.length === 0 && r.pendingReceipts.length === 0
      && r.canceledOnCompletedWrite.length === 0;
    const nodeKeys = new Set(nodeResponses.map((r) => exactKey(r.url)));
    const completedKeys = [...new Set(receipts.filter((r) => receiptOutcome(r) === 'completed').map((r) => exactKey(r.url)))];
    const withoutKey = (key) => reconcileWith({ browserRequests: browserRequests.filter((q) => exactKey(q.url) !== key) });
    // Self-test 1 (repair cycle 4 reproduction, in-run): withhold BOTH CDP events for the exact B27
    // imagery URL. Other requests share its pathname; the accounting must still flag exactly that URL.
    const b27Key = exactKey(url27);
    const b27Siblings = recon.tally.filter((t) => t.key !== b27Key && t.key.startsWith('/fixtures/synthetic-imagery.png') && t.responded >= 1).length;
    const withheldB27 = reconKeys(withoutKey(b27Key));
    const withheldB27Ok = recon.tally.some((t) => t.key === b27Key && t.completed >= 1) && b27Siblings >= 1 && withheldB27 === JSON.stringify({ server: [b27Key], browser: [] });
    // Self-test 2: the same for every exact target with a completed server write (node-side 404 excluded).
    const sweepKeys = completedKeys.filter((key) => !nodeKeys.has(key));
    const sweepMissed = sweepKeys.filter((key) => reconKeys(withoutKey(key)) !== JSON.stringify({ server: [key], browser: [] }));
    // Self-test 3 (reverse direction): a browser response whose server receipt is missing.
    const b27Receipt = receipts.find((r) => exactKey(r.url) === b27Key && receiptOutcome(r) === 'completed');
    const reverseB27 = reconKeys(reconcileWith({ receipts: receipts.filter((r) => r !== b27Receipt) }));
    const reverseOk = Boolean(b27Receipt) && reverseB27 === JSON.stringify({ server: [], browser: [b27Key] });
    // Self-test 4 (duplicate URLs count per attempt): withhold ONE browser request of a target answered several times.
    const dupCandidates = recon.tally.filter((t) => t.responded >= 3 && t.canceled === 0 && t.cached === 0);
    const dupKey = (dupCandidates.find((t) => t.key === '/harness.html') || dupCandidates[0] || {}).key;
    const dupReq = dupKey ? browserRequests.find((q) => exactKey(q.url) === dupKey && q.responded) : null;
    const dupDropped = dupKey ? reconKeys(reconcileWith({ browserRequests: browserRequests.filter((q) => q !== dupReq) })) : null;
    const dupOk = Boolean(dupKey) && dupDropped === JSON.stringify({ server: [dupKey], browser: [] });
    // Self-tests 5-7, the same-URL scenarios (one canceled request A, one answered request B, same exact URL):
    //   withhold only B's CDP events -> MUST FAIL naming B's completed receipt (seq, status 200, outcome);
    //   withhold only A's            -> no failure (an aborted receipt of A's is counted, never a failure).
    // The FIXTURE facts come from the page, the server and the Fetch pause, which no Network-event loss can
    // change; if they do not hold, the self-test is a setup failure. The CDP OBSERVATION of A and B is what
    // a withholding mutation removes. If only A is unobserved (B seen, live accounting clean for the URL),
    // the "withhold A" half cannot run, because A is already withheld: it is SKIPPED with a counted reason
    // and the live accounting is that control. Any other observation gap fails.
    // Scenarios 4-5 (post-header cancellation) also require exact attribution in the live accounting: A paired
    // with its own aborted/after-write receipt, B with its own completed receipt, and A counted as canceled
    // after headers. Every scenario checks that each observed request is paired with its own receipt.
    const mixedR = mixedReceipts();
    const concR = sameUrlReceipts(CONC_URL);
    const seqR = sameUrlReceipts(SEQ_URL);
    const phSeqR = sameUrlReceipts(PH_SEQ_URL);
    const phConcR = sameUrlReceipts(PH_CONC_URL);
    const completed200 = (r) => Boolean(r) && receiptOutcome(r) === 'completed' && r.responseStatus === 200;
    const abortedAfter200 = (r) => Boolean(r) && receiptOutcome(r) === 'aborted' && r.abortKind === 'after-write' && r.responseStatus === 200;
    const postHeaderSetUp = (run, rs, concurrent) => run.aStatus === 200 && run.chunk === 'partial' && run.aEnd === 'AbortError' && run.bStatus === 200 && run.bBody === 'ok'
      && rs.length === 2 && abortedAfter200(rs[0]) && completed200(rs[1]) && rs[0].seq < rs[1].seq
      && (concurrent ? rs[1].finishedAt <= rs[0].closedAt : rs[1].receivedAt >= run.canceledAt);
    const postHeaderFixture = (run, rs) => `A -> ${run.aStatus} + "${run.chunk}" then ${run.aEnd}; B -> ${run.bStatus}; server receipts at the URL: ${JSON.stringify(rs.map((r) => ({ seq: r.seq, status: r.responseStatus, outcome: receiptOutcome(r), abortKind: r.abortKind })))}`;
    const scenarios = [
      { name: 'mixed duplicate (A reached the server and was aborted there)', url: MIXED_URL, bSeq: mixedR[1] && mixedR[1].seq, aSeq: mixedR[0] && mixedR[0].seq,
        fixtureSetUp: mixedRun.a === 'AbortError' && mixedRun.status === 200 && mixedRun.body === 'ok' && mixedR.length === 2
          && receiptOutcome(mixedR[0]) === 'aborted' && mixedR[0].abortKind === 'before-response' && mixedR[0].responseStatus === null && completed200(mixedR[1]),
        fixture: `A -> ${mixedRun.a}, its receipt #${mixedR[0] ? mixedR[0].seq : '?'} ${mixedR[0] ? receiptOutcome(mixedR[0]) + '/' + mixedR[0].abortKind : '?'}; B -> ${mixedRun.status} as receipt #${mixedR[1] ? mixedR[1].seq : '?'} ${mixedR[1] ? receiptOutcome(mixedR[1]) : '?'}` },
      { name: 'concurrent same-URL (A paused before the server, B 65 ms later, A canceled after B\'s 200)', url: CONC_URL, bSeq: concR[0] && concR[0].seq, aSeq: null,
        fixtureSetUp: concA === 'AbortError' && concB.status === 200 && concB.body === 'ok' && concR.length === 1 && completed200(concR[0])
          && concR[0].receivedAt >= concPausedA.pausedAt && concPausedB.pausedAt - concPausedA.pausedAt >= 50,
        fixture: `A paused (net ${concPausedA.networkId}) -> ${concA}; B paused ${concPausedB.pausedAt - concPausedA.pausedAt} ms later, continued -> ${concB.status}; server receipts at the URL: ${JSON.stringify(concR.map((r) => ({ seq: r.seq, status: r.responseStatus, outcome: receiptOutcome(r) })))}` },
      { name: 'sequential same-URL (A paused before the server and canceled, then B sent)', url: SEQ_URL, bSeq: seqR[0] && seqR[0].seq, aSeq: null,
        fixtureSetUp: seqA === 'AbortError' && seqB.status === 200 && seqB.body === 'ok' && seqR.length === 1 && completed200(seqR[0]) && seqR[0].receivedAt >= seqBSentAt,
        fixture: `A paused (net ${seqPausedA.networkId}) -> ${seqA} before B was sent; B -> ${seqB.status}; server receipts at the URL: ${JSON.stringify(seqR.map((r) => ({ seq: r.seq, status: r.responseStatus, outcome: receiptOutcome(r) })))}` },
      { name: 'post-header sequential (A got 200 headers + one chunk and was canceled; B sent ~100 ms later)', url: PH_SEQ_URL, postHeader: true,
        aSeq: phSeqR[0] && phSeqR[0].seq, bSeq: phSeqR[1] && phSeqR[1].seq, fixtureSetUp: postHeaderSetUp(phSeqRun, phSeqR, false), fixture: postHeaderFixture(phSeqRun, phSeqR) },
      { name: 'post-header concurrent (A got 200 headers + one chunk; B answered while A was open; then A canceled)', url: PH_CONC_URL, postHeader: true,
        aSeq: phConcR[0] && phConcR[0].seq, bSeq: phConcR[1] && phConcR[1].seq, fixtureSetUp: postHeaderSetUp(phConcRun, phConcR, true), fixture: postHeaderFixture(phConcRun, phConcR) },
    ];
    const selfTestSkips = [];
    const scenarioResults = scenarios.map((sc) => {
      const key = exactKey(sc.url);
      const reqs = browserRequests.filter((q) => exactKey(q.url) === key);
      const A = reqs.find((q) => q.canceled); // before headers (scenarios 1-3) or after them (4-5)
      const B = reqs.find((q) => q.responded && !q.canceled && q.responseStatus === 200);
      const observed = reqs.length === 2 && Boolean(A) && Boolean(B);
      const onlyAUnobserved = reqs.length === 1 && Boolean(B) && !A;
      const wB = reconcileWith({ browserRequests: browserRequests.filter((q) => q !== B) });
      const named = wB.serverWithoutBrowser[0];
      const withholdBOk = sc.fixtureSetUp && Boolean(B) && wB.browserWithoutServer.length === 0 && wB.pendingReceipts.length === 0 && wB.serverWithoutBrowser.length === 1
        && named.key === key && named.seq === sc.bSeq && named.status === 200 && named.outcome === 'completed';
      const abortedCountedIn = (r) => (sc.aSeq == null ? true : r.abortedUnmatched.some((x) => x.key === key && x.seq === sc.aSeq));
      const liveClean = !recon.serverWithoutBrowser.some((x) => x.key === key) && !recon.browserWithoutServer.some((x) => x.key === key) && !recon.pendingReceipts.some((x) => x.key === key);
      // Exact attribution in the live accounting: B on its own receipt; A on its own aborted receipt when it
      // reached the server, else on none; A's post-header cancellation counted.
      const pairOf = (q) => (q ? recon.pairs.filter((p) => p.session === q.session && p.requestId === q.requestId) : []);
      const pairsB = pairOf(B);
      const pairsA = pairOf(A);
      const tallyAt = recon.tally.find((x) => x.key === key);
      const attributionOk = sc.fixtureSetUp && Boolean(B) && liveClean && pairsB.length === 1 && pairsB[0].seq === sc.bSeq && pairsB[0].outcome === 'completed'
        && (!A || (sc.aSeq == null ? pairsA.length === 0 : pairsA.length === 1 && pairsA[0].seq === sc.aSeq && pairsA[0].outcome === 'aborted'))
        && (!sc.postHeader || (Boolean(A) && A.responded && pairsA[0]?.browser === 'canceled-after-headers' && tallyAt?.canceledAfterHeaders === 1 && tallyAt?.canceledAfterHeadersOnAborted === 1));
      const attribution = `B -> ${pairsB.map((p) => '#' + p.seq + ' ' + p.outcome).join(',') || 'none'}, A -> ${A ? pairsA.map((p) => '#' + p.seq + ' ' + p.outcome + ' (' + p.browser + ')').join(',') || 'none' : 'unobserved'}`;
      let withholdA;
      let withholdAStatus;
      if (sc.fixtureSetUp && observed) {
        withholdA = reconcileWith({ browserRequests: browserRequests.filter((q) => q !== A) });
        withholdAStatus = reconKeys(withholdA) === NO_GAPS && withholdA.pendingReceipts.length === 0 && abortedCountedIn(withholdA) ? 'ok' : 'FAIL';
      } else if (sc.fixtureSetUp && onlyAUnobserved && liveClean && abortedCountedIn(recon)) {
        withholdAStatus = 'SKIPPED';
        selfTestSkips.push({ selfTest: `B24 ${sc.name}: withhold only A`, reason: `setup unavailable: request A's own CDP events are absent from this run (${reqs.length}/2 browser requests observed at ${key}; `
          + (sc.aSeq == null ? 'A never reached the server, which holds only B\'s completed receipt' : `A's receipt #${sc.aSeq} is a server-observed aborted write, counted as aborted-unmatched`)
          + '); the live accounting already runs without A and is clean for this URL' });
      } else {
        withholdAStatus = 'SETUP FAILED';
      }
      // Self-test 9 (delta-review repair 2, AC-3 completed-write cancellation; post-header scenarios only):
      // replay this real trace with only A's own receipt changed to a COMPLETED 200 written just before A's
      // cancellation. A keeps its exact receipt identity and pairs with that completed write, so no receipt is
      // missing and no response lacks its write: the canceledOnCompletedWrite gap alone must name A's receipt
      // (seq, status 200, outcome completed) and fail the whole-run accounting.
      let completedWrite = null;
      if (sc.postHeader) {
        const rA = receipts.find((r) => r.seq === sc.aSeq && exactKey(r.url) === key);
        if (sc.fixtureSetUp && observed && rA) {
          const asCompleted = { ...rA, outcome: 'completed', abortKind: null, finishedAt: (rA.closedAt ?? rA.receivedAt) - 1, closedAt: null };
          const m = reconcileWith({ receipts: receipts.map((r) => (r === rA ? asCompleted : r)) });
          const f = m.canceledOnCompletedWrite;
          const ok = f.length === 1 && f[0].key === key && f[0].seq === sc.aSeq && f[0].status === 200 && f[0].outcome === 'completed'
            && f[0].session === A.session && f[0].requestId === A.requestId && reconKeys(m) === NO_GAPS && !accountingClean(m)
            && m.pairs.some((p) => p.session === A.session && p.requestId === A.requestId && p.seq === sc.aSeq && p.outcome === 'completed');
          completedWrite = { aSeq: sc.aSeq, flagged: f.map((x) => ({ key: x.key, seq: x.seq, status: x.status, outcome: x.outcome })), status: ok ? 'ok' : 'NOT DETECTED' };
        } else {
          completedWrite = { aSeq: sc.aSeq ?? null, flagged: [], status: 'SETUP FAILED' };
        }
      }
      return { name: sc.name, key, fixtureSetUp: sc.fixtureSetUp, fixture: sc.fixture, observed: `${reqs.length}/2 (A ${A ? 'seen' : 'absent'}, B ${B ? 'seen' : 'absent'})`,
        withholdB: wB.serverWithoutBrowser, withholdBOk, withholdA: withholdA ? reconKeys(withholdA) : 'not run',
        withholdAAborted: withholdA ? withholdA.abortedUnmatched.filter((x) => x.key === key).map((x) => x.seq) : [], withholdAStatus, attribution, attributionOk, completedWrite,
        ok: withholdBOk && attributionOk && (withholdAStatus === 'ok' || withholdAStatus === 'SKIPPED') && (!completedWrite || completedWrite.status === 'ok') };
    });
    // Self-test 8 (server-observed aborted writes are allowed and counted): withhold the canceled browser
    // requests of the held imagery (the server wrote after the client had closed): their aborted receipts
    // become aborted-unmatched, counted, and nothing fails.
    const heldKey = '/fixtures/held-imagery.png';
    const heldCanceled = browserRequests.filter((q) => exactKey(q.url) === heldKey && q.canceled && !q.responded);
    const withoutHeld = reconcileWith({ browserRequests: browserRequests.filter((q) => !heldCanceled.includes(q)) });
    const heldAbortedNow = withoutHeld.abortedUnmatched.filter((x) => x.key === heldKey).length;
    const heldAbortedOk = heldCanceled.length >= 2 && reconKeys(withoutHeld) === NO_GAPS && withoutHeld.pendingReceipts.length === 0
      && heldAbortedNow === recon.abortedUnmatched.filter((x) => x.key === heldKey).length + heldCanceled.length;
    const reconSum = (field) => recon.tally.reduce((n, t) => n + t[field], 0);
    const reconCanceledKeys = recon.tally.filter((t) => t.canceled > 0).map((t) => `${t.key} (receipts ${t.receipts}: completed ${t.completed}, aborted ${t.aborted}; responded ${t.responded}, canceled ${t.canceled}: on its own aborted receipt ${t.canceledOnAborted}, before the server ${t.canceledBeforeServer})`);
    const completedWriteControls = scenarioResults.filter((r) => r.completedWrite && r.completedWrite.status === 'ok').length;
    const accountingOk = accountingClean(recon) && audit.orphanResponses.length === 0 && completedWriteControls === 2
      && withheldB27Ok && sweepMissed.length === 0 && reverseOk && dupOk && scenarioResults.every((r) => r.ok) && heldAbortedOk;
    const lastLoss = (list, key) => { const copy = list.map((r) => ({ ...r })); delete copy[copy.length - 1][key]; return headerMismatches(copy).length; };
    const sensitivity = {
      browserLastCsp: lastLoss(browserResponses, 'csp'),
      browserLastReferrer: lastLoss(browserResponses, 'referrer'),
      serverLastCsp: lastLoss(serverResponses, 'csp'),
      silentWorkerCsp: headerMismatches(browserResponses.filter((r) => r.path === '/harness/fixtures/silent-worker.mjs').map((r) => ({ ...r, csp: undefined }))).length,
    };
    const silentWorkerResponses = browserResponses.filter((r) => r.path === '/harness/fixtures/silent-worker.mjs');
    const workerSessionResponses = browserResponses.filter((r) => r.session.startsWith('worker:'));
    // Each worker TARGET (by CDP session id and target id, never by URL) must report its own script
    // response in its own session with the exact headers, and its setup must have succeeded.
    const workerFailures = workerCoverageFailures(audit.workers);
    const workerInternal = audit.workers.reduce((n, w) => n + w.otherResponses.length, 0);
    const workerScriptUrls = new Set(audit.workers.map((w) => w.url));
    // In-run sensitivity of the per-target rule: removing ONE worker's own script response, or moving
    // it to another worker with the same URL, must be caught for exactly that worker.
    const dropOne = workerCoverageFailures(audit.workers.map((w, i) => (i === 0 ? { ...w, ownUrlResponses: [] } : w))).length;
    const twin = audit.workers.findIndex((w, i) => i > 0 && w.url === audit.workers[0].url);
    const borrowed = twin < 0 ? -1 : workerCoverageFailures(audit.workers.map((w, i) => (i === 0 ? { ...w, ownUrlResponses: audit.workers[twin].ownUrlResponses } : w))).length;
    // Repair cycle 3 resource-type self-test (the reviewer's reproduction, in-run): the silent worker
    // fetches its own script URL, so its session reports a real Fetch response with the startup URL.
    // Withholding its Script-type responses while keeping that Fetch must fail exactly those workers.
    const silentWorkers = audit.workers.filter((w) => w.url.endsWith('/harness/fixtures/silent-worker.mjs'));
    const fetchTwins = silentWorkers.map((w) => w.ownUrlResponses.filter((r) => r.resourceType === 'Fetch' && r.sessionId === w.sessionId && r.status === 200).length);
    const scriptTypes = [...new Set(audit.workers.flatMap((w) => w.ownUrlResponses.map((r) => r.resourceType)))].sort();
    const withheldScript = workerCoverageFailures(audit.workers.map((w) => (silentWorkers.includes(w)
      ? { ...w, ownUrlResponses: w.ownUrlResponses.filter((r) => r.resourceType !== 'Script') } : w)));
    const withheldOk = silentWorkers.length >= 1 && fetchTwins.every((n) => n >= 1)
      && withheldScript.length === silentWorkers.length && withheldScript.every((f) => silentWorkers.some((w) => w.targetId === f.targetId) && /Script-type/.test(f.reason));
    const lastBrowser = browserResponses[browserResponses.length - 1];
    record('B24', missingBrowser.length === 0 && heldServer.length >= 2 && heldServer.every((r) => r.csp === STRICT_CSP_HEADER && r.referrer === REFERRER_POLICY)
      && server404.length >= 1 && server404.every((r) => r.csp === STRICT_CSP_HEADER) && accountingOk && silentWorkerResponses.length >= 1
      && audit.workers.length > 1 && workerFailures.length === 0 && audit.setupFailures.length === 0 && unanswered.length === 0
      && dropOne === 1 && borrowed === 1 && withheldOk
      && sensitivity.browserLastCsp === 1 && sensitivity.browserLastReferrer === 1 && sensitivity.serverLastCsp === 1 && sensitivity.silentWorkerCsp === silentWorkerResponses.length,
      `required response kinds seen by the browser: ${requiredBrowser.length - missingBrowser.length}/${requiredBrowser.length}${missingBrowser.length ? ' missing ' + missingBrowser.join(',') : ''} (incl. the intentional silent-worker fixture x${silentWorkerResponses.length}); `
      + `${audit.workers.length} worker targets (${new Set(audit.workers.map((w) => w.sessionId)).size} distinct sessions, ${workerScriptUrls.size} distinct script URLs): each one set up and reported its OWN startup response of CDP resource type Script in its own session with exact headers (failures=${workerFailures.length}${workerFailures.length ? ' ' + JSON.stringify(workerFailures) : ''}); audit setup failures=${audit.setupFailures.length}; unanswered requests=${unanswered.length}; other worker-internal responses=${workerInternal}; `
      + `held imagery responses (aborted, server-side headers checked)=${heldServer.length}; 404s=${server404.length}; `
      + `per-attempt accounting by server write outcome over ${recon.tally.length} exact targets / ${receipts.length} server receipts (completed ${receipts.filter((r) => receiptOutcome(r) === 'completed').length}, aborted ${receipts.filter((r) => receiptOutcome(r) === 'aborted').length}, pending ${receipts.filter((r) => receiptOutcome(r) === 'pending').length}) / ${browserRequests.length} browser requests: completed-write-without-its-own-browser-response=${recon.serverWithoutBrowser.length}${recon.serverWithoutBrowser.length ? ' ' + JSON.stringify(recon.serverWithoutBrowser) : ''}, browser-response-without-its-own-server-write=${recon.browserWithoutServer.length}${recon.browserWithoutServer.length ? ' ' + JSON.stringify(recon.browserWithoutServer) : ''}, pending receipts=${recon.pendingReceipts.length}, canceled-after-headers-on-its-own-COMPLETED-write (AC-3 failure)=${recon.canceledOnCompletedWrite.length}${recon.canceledOnCompletedWrite.length ? ' ' + JSON.stringify(recon.canceledOnCompletedWrite) : ''}, orphan browser responses=${audit.orphanResponses.length}; `
      + `exceptions used: node-side 404 x${nodeResponses.length}; canceled requests=${reconSum('canceled')} (paired only with their own server-observed ABORTED write=${reconSum('canceledOnAborted')}, canceled before the server saw them=${reconSum('canceledBeforeServer')}, paired with a completed write=0 by rule; at: ${reconCanceledKeys.join(', ') || 'none'}); canceled after response headers=${reconSum('canceledAfterHeaders')} (each paired by its own receipt id: on its aborted write=${reconSum('canceledAfterHeadersOnAborted')}, on its completed write=${reconSum('canceledAfterHeadersOnCompleted')}); aborted writes left unmatched (allowed, counted)=${recon.abortedUnmatched.length}${recon.abortedUnmatched.length ? ' ' + JSON.stringify(recon.abortedUnmatched) : ''}; responses on an aborted write=${reconSum('respondedOnAborted')}; cache hits=${reconSum('cached')}; receipt-after-send gap ${recon.pairGapMs ? recon.pairGapMs.min.toFixed(1) + '..' + recon.pairGapMs.max.toFixed(1) : 'n/a'} ms (lead tolerance ${RECEIPT_LEAD_MS} ms); `
      + `same-URL self-tests: ${scenarioResults.map((r) => `${r.key} [${r.name}; fixture set up=${r.fixtureSetUp}: ${r.fixture}; CDP-observed ${r.observed}]: live attribution ${r.attribution} [${r.attributionOk ? 'ok' : 'FAIL'}], withhold only B -> ${JSON.stringify(r.withholdB)} [${r.withholdBOk ? 'ok' : 'FAIL'}], withhold only A -> ${r.withholdA}${r.withholdAAborted.length ? ' (aborted receipt(s) counted ' + JSON.stringify(r.withholdAAborted) + ')' : ''} [${r.withholdAStatus}]${r.completedWrite ? `, replay with A's own receipt #${r.completedWrite.aSeq} as a completed 200 -> canceled-on-completed-write ${JSON.stringify(r.completedWrite.flagged)} [${r.completedWrite.status}]` : ''}`).join('; ')}; completed-write cancellation controls ok=${completedWriteControls}/2; `
      + `aborted-write self-test: withhold the ${heldCanceled.length} canceled held-imagery requests -> ${reconKeys(withoutHeld)}, aborted-unmatched at ${heldKey}=${heldAbortedNow} [${heldAbortedOk ? 'ok' : 'FAIL'}]; `
      + `self-tests skipped=${selfTestSkips.length}${selfTestSkips.length ? ' ' + JSON.stringify(selfTestSkips) : ''}; `
      + `withhold both CDP events for ${b27Key} (${b27Siblings} other exact URLs share its pathname) -> ${withheldB27} [${withheldB27Ok ? 'ok' : 'FAIL'}]; same for each of ${sweepKeys.length} targets with a completed write -> missed ${sweepMissed.length}${sweepMissed.length ? ' ' + JSON.stringify(sweepMissed.slice(0, 5)) : ''}; drop its server receipt -> ${reverseB27} [${reverseOk ? 'ok' : 'FAIL'}]; withhold 1 of the browser requests for duplicate target ${dupKey} -> ${dupDropped} [${dupOk ? 'ok' : 'FAIL'}]; `
      + `own-URL response types seen=${JSON.stringify(scriptTypes)}; resource-type self-test: silent workers=${silentWorkers.length}, their same-URL Fetch responses=${JSON.stringify(fetchTwins)}, withholding their Script responses but keeping the Fetch -> ${withheldScript.length} failure(s) [${withheldOk ? 'ok' : 'FAIL'}]; `
      + `sensitivity: drop one worker's script response -> ${dropOne} failure, lend it a same-URL twin's response -> ${borrowed} failure; dropping CSP from the last browser response (${lastBrowser ? lastBrowser.path : 'none'}) -> ${sensitivity.browserLastCsp} mismatch, its Referrer-Policy -> ${sensitivity.browserLastReferrer}, last server response CSP -> ${sensitivity.serverLastCsp}, silent-worker CSP -> ${sensitivity.silentWorkerCsp}`);

    results.sort((a, b) => a.id.localeCompare(b.id));
    const passed = results.filter((r) => r.status === 'PASS').length;
    const report = {
      timestampUtc: new Date().toISOString(),
      browser: browserVersion,
      webgl,
      cspHeader: STRICT_CSP_HEADER,
      referrerPolicy: REFERRER_POLICY,
      totals: { passed, failed: results.length - passed, total: results.length, expected: EXPECTED_CASES },
      audit: {
        consoleErrors: audit.consoleErrors,
        cspViolations: audit.cspViolations,
        failedRequests: audit.failedRequests,
        nonLoopbackRequests: audit.nonLoopbackRequests,
        httpRequests: audit.httpRequests,
        responsesChecked: browserResponses.length,
        serverResponsesChecked: serverResponses.length,
        workerSessionResponses: workerSessionResponses.length,
        headerMismatches: { browser: badBrowser, server: badServer, node: badNode },
        workerTargets: audit.workers.map((w) => ({ targetId: w.targetId, sessionId: w.sessionId, url: w.url.replace(srv.baseUrl, ''), setup: w.setup,
          scriptResponses: w.ownUrlResponses.filter((r) => r.resourceType === 'Script').length,
          ownUrlNonScriptResponses: w.ownUrlResponses.filter((r) => r.resourceType !== 'Script').map((r) => r.resourceType),
          otherResponses: w.otherResponses.length })),
        setupFailures: audit.setupFailures,
        unansweredRequests: unanswered,
        serverRequests: srv.requestLog.length,
        serverReceipts: srv.receiptLog.length,
        attemptAccounting: { rule: 'delta-review repair 2: a request canceled after headers on its own COMPLETED write fails (AC-3); delta-review repair 1: a request with response headers pairs only with the receipt its own response named (X-CCF-Receipt-Seq); a cancellation before headers may claim only an unpaired server-observed aborted write; pairing by server write outcome (repair cycle 7)',
          serverWithoutBrowser: recon.serverWithoutBrowser, browserWithoutServer: recon.browserWithoutServer, pendingReceipts: recon.pendingReceipts,
          abortedUnmatched: recon.abortedUnmatched, orphanResponses: audit.orphanResponses, canceledOnCompletedWrite: recon.canceledOnCompletedWrite,
          canceled: { total: reconSum('canceled'), onOwnAbortedWrite: reconSum('canceledOnAborted'), beforeServer: reconSum('canceledBeforeServer'),
            afterHeaders: reconSum('canceledAfterHeaders'), afterHeadersOnOwnAbortedWrite: reconSum('canceledAfterHeadersOnAborted'), afterHeadersOnOwnCompletedWrite: reconSum('canceledAfterHeadersOnCompleted') },
          sameUrlScenarios: scenarioResults.map((r) => ({ url: r.key, name: r.name, fixtureSetUp: r.fixtureSetUp, observed: r.observed,
            liveAttribution: (r.attributionOk ? 'exact: ' : 'NOT EXACT: ') + r.attribution,
            withholdB: r.withholdBOk ? 'fails as required, naming ' + JSON.stringify(r.withholdB) : 'NOT DETECTED',
            withholdA: { ok: 'no false failure', SKIPPED: 'SKIPPED (setup unavailable; see selfTestsSkipped)', FAIL: 'FALSE FAILURE', 'SETUP FAILED': 'SETUP FAILED' }[r.withholdAStatus],
            ...(r.completedWrite ? { completedWriteCancellation: r.completedWrite.status === 'ok' ? 'fails as required, naming ' + JSON.stringify(r.completedWrite.flagged) : r.completedWrite.status } : {}) })),
          abortedWriteSelfTest: heldAbortedOk ? 'aborted writes counted, no failure' : 'FAIL' },
        selfTestsSkipped: selfTestSkips,
      },
      cases: results,
    };
    writeFileSync(join(evidenceDir, 'cdp-matrix-report.json'), JSON.stringify(report, null, 2) + '\n');
    writeFileSync(join(evidenceDir, 'server-request-log.json'), JSON.stringify(srv.requestLog, null, 1) + '\n');
    writeFileSync(join(evidenceDir, 'browser-responses.json'), JSON.stringify(browserResponses, null, 1) + '\n');
    writeFileSync(join(evidenceDir, 'browser-requests.json'), JSON.stringify(browserRequests, null, 1) + '\n');
    writeFileSync(join(evidenceDir, 'server-receipt-log.json'), JSON.stringify(srv.receiptLog, null, 1) + '\n');
    console.log(`CDP_MATRIX_SUMMARY: ${passed} passed, ${results.length - passed} failed, total=${results.length}, console_errors=${audit.consoleErrors.length}, csp_violations=${audit.cspViolations.length}, failed_requests=${audit.failedRequests.length}, non_loopback=${audit.nonLoopbackRequests.length}, setup_failures=${audit.setupFailures.length}, unanswered=${unanswered.length}, self_tests_skipped=${selfTestSkips.length}, canceled_on_completed_write=${recon.canceledOnCompletedWrite.length}`);
    for (const key of ['consoleErrors', 'cspViolations', 'failedRequests', 'nonLoopbackRequests', 'setupFailures']) {
      if (audit[key].length) console.log(key.toUpperCase() + ': ' + JSON.stringify(audit[key], null, 1));
    }
    if (badBrowser.length || badServer.length) console.log('HEADER_MISMATCHES: ' + JSON.stringify({ browser: badBrowser, server: badServer }, null, 1));
    await finish(passed === results.length && results.length === EXPECTED_CASES && auditClean ? 0 : 1);
  } catch (err) {
    console.log('HARNESS_FATAL: ' + (err && err.stack ? err.stack : err));
    writeFileSync(join(evidenceDir, 'cdp-matrix-report.json'), JSON.stringify({ fatal: String(err && err.stack ? err.stack : err), cases: results }, null, 2) + '\n');
    await finish(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
