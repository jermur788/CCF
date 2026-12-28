#!/usr/bin/env node
/**
 * Offline regression test for the split-session worker cancellation (delta-review repair 3, AC-3).
 * No browser and no server: synthetic CDP events are fed through the REAL audit event handler
 * (createAudit in drive-maplibre-cdp.mjs) and the resulting request records go through the real
 * B24 accounting (reconcileAttempts).
 *
 * The R2 re-review's finding: a dedicated worker's startup script request is announced in the PAGE
 * session (Network.requestWillBeSent without a sessionId) and answered in the WORKER's own session
 * under the same requestId. Network.responseReceived already found the page record for a worker
 * session, but Network.loadingFailed only looked in the event's own session. A worker-session
 * cancellation after a completed 200 write (receipt #20) was therefore dropped: the page record looked
 * normally responded, the canceled event is never a generic failed request, and B24 passed. After the
 * repair, both handlers share one lookup and the cancellation must reach canceledOnCompletedWrite.
 *
 * Usage: node test-split-session-cancel.mjs    (exit 0 only if every check passes)
 */
import { createAudit, reconcileAttempts } from './drive-maplibre-cdp.mjs';
import { RECEIPT_SEQ_HEADER } from './server.mjs';

const ORIGIN = 'http://127.0.0.1:41000';
const WORKER_PATH = '/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl-worker.mjs';
const WORKER_URL = ORIGIN + WORKER_PATH;
const FETCH_PATH = '/fixtures/worker-internal-fetch.txt';
const SESSION = 'W20';
const TARGET = 'T20';
const START_WALL_S = 1_800_000_000; // Network.requestWillBeSent wallTime (seconds)
const START_MONO_S = 500; // Network.* timestamp (monotonic seconds)

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) passed++; else failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`);
}

// Same predicate as B24's whole-run accounting in drive-maplibre-cdp.mjs (accountingClean).
const accountingClean = (r) => r.serverWithoutBrowser.length === 0 && r.browserWithoutServer.length === 0 && r.pendingReceipts.length === 0
  && r.canceledOnCompletedWrite.length === 0;
const otherGaps = (r) => r.serverWithoutBrowser.length + r.browserWithoutServer.length + r.pendingReceipts.length;
const auditGaps = (a) => a.setupFailures.length + a.failedRequests.length + a.orphanResponses.length;
const fmtAudit = (a) => JSON.stringify({ setupFailures: a.setupFailures, failedRequests: a.failedRequests, orphanResponses: a.orphanResponses,
  requests: [...a.requests.entries()].map(([k, q]) => `${k} responded=${q.responded} failed=${q.failed} canceled=${q.canceled} seq=${q.receiptSeq} end=${q.endWallMs}`) });
const fmtRecon = (r) => JSON.stringify({ canceledOnCompletedWrite: r.canceledOnCompletedWrite.map((x) => `${x.session}|${x.requestId}->#${x.seq} ${x.status} ${x.outcome}`),
  serverWithoutBrowser: r.serverWithoutBrowser.map((x) => '#' + x.seq), browserWithoutServer: r.browserWithoutServer.map((x) => `${x.requestId}: ${x.reason}`),
  pendingReceipts: r.pendingReceipts.map((x) => '#' + x.seq), pairs: r.pairs.map((p) => `${p.session}|${p.requestId}->#${p.seq} ${p.browser}`) });

// Completed server receipt as server.mjs records it (url is the request target: path + query).
const completedReceipt = (seq, path, receivedAt) => ({ seq, method: 'GET', url: path, pathname: path, receivedAt, responseStatus: 200,
  outcome: 'completed', abortKind: null, finishedAt: receivedAt + 3, closedAt: null });

// ---- CDP event builders (the shapes the driver receives) ---------------------------------------------------
const attached = () => ({ method: 'Target.attachedToTarget', params: { sessionId: SESSION, waitingForDebugger: true,
  targetInfo: { targetId: TARGET, url: WORKER_URL, type: 'worker' } } });
const willBeSent = (requestId, url, sessionId, dt = 0) => ({ method: 'Network.requestWillBeSent', ...(sessionId ? { sessionId } : {}),
  params: { requestId, request: { url }, wallTime: START_WALL_S + dt, timestamp: START_MONO_S + dt } });
const responded = (requestId, url, seq, sessionId, type) => ({ method: 'Network.responseReceived', ...(sessionId ? { sessionId } : {}),
  params: { requestId, type, timestamp: START_MONO_S + 0.02, response: { url, status: 200,
    headers: { 'Content-Security-Policy': 'csp', 'Referrer-Policy': 'no-referrer', [RECEIPT_SEQ_HEADER]: String(seq) } } } });
const loadingFailed = (requestId, sessionId, type, canceled) => ({ method: 'Network.loadingFailed', ...(sessionId ? { sessionId } : {}),
  params: { requestId, type, timestamp: START_MONO_S + 0.05, canceled, errorText: canceled ? 'net::ERR_ABORTED' : 'net::ERR_FAILED' } });

/** Feeds events through a fresh real audit (worker W20 attached and set up first) and returns it. */
async function runAudit(events) {
  const cdp = { listeners: [], send: async () => {} };
  const audit = createAudit(cdp);
  const emit = (msg) => { for (const listener of cdp.listeners) listener(msg); };
  emit(attached());
  await Promise.all(audit.setupTasks);
  for (const msg of events) emit(msg);
  return audit;
}
const reconcile = (audit, receipts) => reconcileAttempts({ receipts, nodeSide: [], browserRequests: [...audit.requests.values()] });
const receipt20 = completedReceipt(20, WORKER_PATH, START_WALL_S * 1000 + 1);
const names20 = (r) => r.canceledOnCompletedWrite.length === 1 && r.canceledOnCompletedWrite[0].seq === 20
  && r.canceledOnCompletedWrite[0].status === 200 && r.canceledOnCompletedWrite[0].outcome === 'completed'
  && r.canceledOnCompletedWrite[0].session === 'page' && r.canceledOnCompletedWrite[0].requestId === '20'
  && r.canceledOnCompletedWrite[0].key === WORKER_PATH;

// The worker startup trace: page announces '20', the worker session answers 200 (receipt #20), then the
// worker session reports the load canceled.
const startupEvents = (failureSessionId, canceled = true) => [
  willBeSent('20', WORKER_URL, undefined),
  responded('20', WORKER_URL, 20, SESSION, 'Script'),
  loadingFailed('20', failureSessionId, 'Script', canceled),
];

// ---- 1. Split-session cancellation (the finding): worker-session loadingFailed, page-session record ----------
{
  const audit = await runAudit(startupEvents(SESSION));
  const page = audit.requests.get('page|20');
  check('S1 worker setup completed with no audit setup failures, failed requests or orphan responses',
    audit.workers.length === 1 && audit.workers[0].setup === 'ok' && auditGaps(audit) === 0, fmtAudit(audit));
  check('S1 exactly one attempt record, in the page session under requestId 20 (none created for the worker session)',
    audit.requests.size === 1 && Boolean(page) && !audit.requests.has(SESSION + '|20'), fmtAudit(audit));
  check('S1 the page-session attempt is responded (answered in worker:T20, receipt #20) AND canceled: the worker-session cancellation was attributed across sessions',
    page?.responded === true && page.answeredIn === 'worker:' + TARGET && page.receiptSeq === 20 && page.failed === true && page.canceled === true, fmtAudit(audit));
  check('S1 split-session failure leaves endWallMs null (no shared monotonic origin)', page?.endWallMs === null, fmtAudit(audit));
  const recon = reconcile(audit, [receipt20]);
  check('S1 canceledOnCompletedWrite has exactly one entry: receipt #20, status 200, completed, session page, requestId 20',
    names20(recon), fmtRecon(recon));
  check('S1 the other failure gaps are empty (exact pair page|20 -> #20 kept, canceled-after-headers)',
    otherGaps(recon) === 0 && recon.pairs.length === 1 && recon.pairs[0].seq === 20 && recon.pairs[0].browser === 'canceled-after-headers', fmtRecon(recon));
  check('S1 whole-run accounting predicate is FALSE (B24 fails naming #20)', accountingClean(recon) === false, fmtRecon(recon));

  // Pre-repair sensitivity: the old loadingFailed lookup was own-session only. It finds nothing for this
  // worker-session event, which is exactly how the cancellation used to be dropped.
  const oldStyleLookup = (a, sessionId, requestId) => a.requests.get(sessionId + '|' + requestId);
  check('S1 pre-repair sensitivity: an own-session-only lookup returns undefined for the worker-session event, while the real handler flags #20',
    oldStyleLookup(audit, SESSION, '20') === undefined && names20(recon), `oldLookup=${String(oldStyleLookup(audit, SESSION, '20'))}`);
}

// ---- 2. Same-session control: loadingFailed with no sessionId (the page session that owns the record) -------
{
  const audit = await runAudit(startupEvents(undefined));
  const page = audit.requests.get('page|20');
  const recon = reconcile(audit, [receipt20]);
  check('S2 same-session control: page-session cancellation still marks the page attempt canceled, with endWallMs computed',
    page?.responded === true && page.canceled === true && typeof page.endWallMs === 'number' && auditGaps(audit) === 0, fmtAudit(audit));
  check('S2 same-session control flags #20 (pre-existing path) and fails whole-run accounting',
    names20(recon) && otherGaps(recon) === 0 && accountingClean(recon) === false, fmtRecon(recon));
}

// ---- 3. canceled:false control: a real load failure is a generic failed request, not a completed-write cancel -
{
  const audit = await runAudit(startupEvents(SESSION, false));
  const page = audit.requests.get('page|20');
  const recon = reconcile(audit, [receipt20]);
  check('S3 canceled:false control: attributed to the page record (failed, not canceled) and counted in failedRequests',
    page?.failed === true && page.canceled === false && audit.failedRequests.length === 1 && /^LOAD_FAILED net::ERR_FAILED \(Script\)$/.test(audit.failedRequests[0]),
    fmtAudit(audit));
  check('S3 canceled:false control: canceledOnCompletedWrite is empty', recon.canceledOnCompletedWrite.length === 0, fmtRecon(recon));
}

// ---- 4. Worker-internal request: announced, answered and canceled in the worker session itself -------------
const fetchUrl = ORIGIN + FETCH_PATH;
const receipt21 = completedReceipt(21, FETCH_PATH, START_WALL_S * 1000 + 101);
const internalEvents = () => [
  willBeSent('W20.7', fetchUrl, SESSION, 0.01),
  responded('W20.7', fetchUrl, 21, SESSION, 'Fetch'),
  loadingFailed('W20.7', SESSION, 'Fetch', true),
];
const names21 = (x) => x.seq === 21 && x.status === 200 && x.outcome === 'completed' && x.session === SESSION && x.requestId === 'W20.7' && x.key === FETCH_PATH;
{
  const audit = await runAudit(internalEvents());
  const own = audit.requests.get(SESSION + '|W20.7');
  const recon = reconcile(audit, [receipt21]);
  check('S4 worker-internal request resolves in its own session (one record W20|W20.7, responded, canceled, endWallMs computed)',
    audit.requests.size === 1 && own?.responded === true && own.canceled === true && typeof own.endWallMs === 'number' && auditGaps(audit) === 0, fmtAudit(audit));
  check('S4 worker-internal cancellation flagged exactly once (#21, session W20)',
    recon.canceledOnCompletedWrite.length === 1 && names21(recon.canceledOnCompletedWrite[0]) && otherGaps(recon) === 0, fmtRecon(recon));
}

// ---- 5. Both in one run: the startup cancel and the worker-internal cancel are each flagged once -----------
{
  const audit = await runAudit([...startupEvents(SESSION), ...internalEvents()]);
  const recon = reconcile(audit, [receipt20, receipt21]);
  const c = recon.canceledOnCompletedWrite;
  check('S5 combined run: exactly two completed-write cancellations, #20 (page|20) once and #21 (W20|W20.7) once, no other gaps',
    auditGaps(audit) === 0 && c.length === 2 && c.filter((x) => x.seq === 20 && x.session === 'page' && x.requestId === '20').length === 1
      && c.filter(names21).length === 1 && otherGaps(recon) === 0 && accountingClean(recon) === false, fmtRecon(recon));
}

// ---- 6. Own session wins: when both sessions hold the same requestId, the worker event never touches the page --
{
  const audit = await runAudit([
    willBeSent('30', ORIGIN + '/fixtures/page-30.txt', undefined),
    willBeSent('30', fetchUrl, SESSION, 0.1),
    loadingFailed('30', SESSION, 'Fetch', true),
  ]);
  const page = audit.requests.get('page|30');
  const own = audit.requests.get(SESSION + '|30');
  check('S6 own-session record is preferred: W20|30 canceled, page|30 untouched',
    own?.canceled === true && page?.failed === false && page.canceled === false, fmtAudit(audit));
}

console.log(`SPLIT_SESSION_SUMMARY: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 && passed > 0 ? 0 : 1);
