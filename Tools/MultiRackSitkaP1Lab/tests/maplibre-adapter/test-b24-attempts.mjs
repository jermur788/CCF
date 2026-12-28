#!/usr/bin/env node
/**
 * Offline regression test for B24 per-attempt accounting (reconcileAttempts in drive-maplibre-cdp.mjs),
 * delta-review repair 1. No browser and no server: each case is a small recorded trace of browser
 * requests (as createAudit records them) and server receipts (as server.mjs records them).
 *
 * The delta review's witness: request A to an exact URL received 200 headers and one body chunk and was
 * then canceled (its receipt is aborted/after-write); request B to the same URL got a completed 200.
 * Before the repair, A took the earliest completed 200 at that URL (B's) and, with B's events withheld,
 * reconciliation reported no gap at all. Every case below must hold for the repaired accounting.
 *
 * Delta-review repair 2 (AC-3): a request canceled after its headers on its OWN completed write (the server
 * had finished the write before the browser abandoned it) must FAIL (canceledOnCompletedWrite), never pass
 * as a counted exception. Case 4 and Case 7 (the re-review's replay of the C1/C2 traces with only A's
 * receipt changed to a completed 200) assert that failure.
 *
 * Usage: node test-b24-attempts.mjs    (exit 0 only if every check passes)
 */
import { reconcileAttempts } from './drive-maplibre-cdp.mjs';

const URL_X = '/fixtures/headers-then-cancel.txt?unit';
let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) passed++; else failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`);
}

// Trace builders (same field names as createAudit / server.mjs).
const req = (requestId, sentMs, extra = {}) => ({ url: URL_X, session: 'page', requestId, wallTimeMs: sentMs, sentMonoSec: sentMs / 1000,
  responded: false, responseStatus: null, receiptSeq: null, fromCache: false, failed: false, canceled: false, endWallMs: null, ...extra });
const answered = (requestId, sentMs, seq, extra = {}) => req(requestId, sentMs, { responded: true, responseStatus: 200, receiptSeq: seq, ...extra });
const canceledAfterHeaders = (requestId, sentMs, seq) => answered(requestId, sentMs, seq, { failed: true, canceled: true });
const canceledBeforeHeaders = (requestId, sentMs) => req(requestId, sentMs, { failed: true, canceled: true });
const receipt = (seq, receivedAt, outcome, extra = {}) => ({ seq, url: URL_X, receivedAt, responseStatus: 200, outcome,
  abortKind: outcome === 'aborted' ? 'after-write' : null, ...extra });
const NODE_404 = { url: '/no-such-file' };
const node404Receipt = (seq, at) => ({ seq, url: '/no-such-file', receivedAt: at, responseStatus: 404, outcome: 'completed', abortKind: null });

const run = (browserRequests, receipts) => reconcileAttempts({ receipts, nodeSide: [NODE_404], browserRequests });
// Every failure gap; B24's whole-run accounting passes only when this is 0 (drive-maplibre-cdp.mjs accountingClean).
const completedWriteCancels = (r) => r.canceledOnCompletedWrite || []; // tolerated so an old reconciler reports FAIL, not a crash
const gaps = (r) => r.serverWithoutBrowser.length + r.browserWithoutServer.length + r.pendingReceipts.length + completedWriteCancels(r).length;
// The repair-1 predicate, which left the completed-write cancellation diagnostic only.
const gapsBeforeRepair2 = (r) => r.serverWithoutBrowser.length + r.browserWithoutServer.length + r.pendingReceipts.length;
const namesCompletedCancel = (r, q, seq) => completedWriteCancels(r).length === 1 && completedWriteCancels(r)[0].seq === seq
  && completedWriteCancels(r)[0].status === 200 && completedWriteCancels(r)[0].outcome === 'completed'
  && completedWriteCancels(r)[0].requestId === q.requestId && completedWriteCancels(r)[0].key === URL_X;
const pairsIn = (r) => r.pairs || []; // tolerated so this test reports gap failures against a reconciler without `pairs`
const pairOf = (r, q) => pairsIn(r).filter((p) => p.session === q.session && p.requestId === q.requestId);
const tallyX = (r) => r.tally.find((t) => t.key === URL_X) || {};
const fmt = (r) => JSON.stringify({ pairs: pairsIn(r).filter((p) => p.key === URL_X).map((p) => `${p.requestId}->#${p.seq}`),
  serverWithoutBrowser: r.serverWithoutBrowser.map((x) => '#' + x.seq), browserWithoutServer: r.browserWithoutServer.map((x) => x.requestId + ': ' + x.reason),
  abortedUnmatched: r.abortedUnmatched.map((x) => '#' + x.seq), canceledOnCompletedWrite: completedWriteCancels(r).map((x) => `${x.requestId}->#${x.seq} ${x.status} ${x.outcome}`) });

// ---- Case 1: the delta review's witness, sequential (B sent ~100 ms after A's cancellation) ----------------
{
  const A = canceledAfterHeaders('A1', 1000, 1);
  const B = answered('B1', 1130, 2);
  const receipts = [receipt(1, 1001, 'aborted'), receipt(2, 1131, 'completed'), node404Receipt(3, 1500)];
  const both = run([A, B], receipts);
  check('C1 sequential post-header, both observed: no gaps', gaps(both) === 0, fmt(both));
  check('C1 sequential post-header, both observed: A paired with its own aborted receipt #1',
    pairOf(both, A).length === 1 && pairOf(both, A)[0].seq === 1 && pairOf(both, A)[0].outcome === 'aborted' && pairOf(both, A)[0].browser === 'canceled-after-headers', fmt(both));
  check('C1 sequential post-header, both observed: B paired with its own completed receipt #2',
    pairOf(both, B).length === 1 && pairOf(both, B)[0].seq === 2 && pairOf(both, B)[0].outcome === 'completed', fmt(both));
  check('C1 sequential post-header: A counted as canceled after headers on its own aborted write',
    tallyX(both).canceledAfterHeaders === 1 && tallyX(both).canceledAfterHeadersOnAborted === 1 && tallyX(both).canceledAfterHeadersOnCompleted === 0, JSON.stringify(tallyX(both)));
  const withoutB = run([A], receipts);
  check('C1 withhold B: B\'s completed receipt #2 is reported missing (the reviewer\'s failing control)',
    withoutB.serverWithoutBrowser.length === 1 && withoutB.serverWithoutBrowser[0].seq === 2 && withoutB.serverWithoutBrowser[0].outcome === 'completed'
    && withoutB.browserWithoutServer.length === 0 && withoutB.pendingReceipts.length === 0 && pairOf(withoutB, A)[0]?.seq === 1, fmt(withoutB));
  const withoutA = run([B], receipts);
  check('C1 withhold A: no false failure; A\'s aborted receipt #1 counted as aborted-unmatched',
    gaps(withoutA) === 0 && withoutA.abortedUnmatched.length === 1 && withoutA.abortedUnmatched[0].seq === 1, fmt(withoutA));
}

// ---- Case 2: concurrent (B sent and answered while A is still open; A canceled afterwards) -----------------
// Before the repair A (earlier send) took B's completed #2 and B fell back to A's aborted #1: crossed pairs
// with zero reported gaps even when both were observed.
{
  const A = canceledAfterHeaders('A2', 2000, 11);
  const B = answered('B2', 2040, 12);
  const receipts = [receipt(11, 2001, 'aborted'), receipt(12, 2041, 'completed')];
  const both = run([A, B], receipts);
  check('C2 concurrent post-header, both observed: exact pairs A->#11, B->#12, no gaps',
    gaps(both) === 0 && pairOf(both, A)[0]?.seq === 11 && pairOf(both, B)[0]?.seq === 12 && tallyX(both).canceledAfterHeadersOnAborted === 1, fmt(both));
  const withoutB = run([A], receipts);
  check('C2 withhold B: completed receipt #12 reported missing',
    withoutB.serverWithoutBrowser.length === 1 && withoutB.serverWithoutBrowser[0].seq === 12 && withoutB.browserWithoutServer.length === 0, fmt(withoutB));
  const withoutA = run([B], receipts);
  check('C2 withhold A: no false failure; #11 aborted-unmatched', gaps(withoutA) === 0 && withoutA.abortedUnmatched.map((x) => x.seq).join() === '11', fmt(withoutA));
}

// ---- Case 3: three requests, A canceled after headers between two completed requests ------------------------
{
  const P = answered('P3', 2900, 20);
  const A = canceledAfterHeaders('A3', 3000, 21);
  const B = answered('B3', 3100, 22);
  const receipts = [receipt(20, 2901, 'completed'), receipt(21, 3001, 'aborted'), receipt(22, 3101, 'completed')];
  const all = run([P, A, B], receipts);
  check('C3 P, A (post-header cancel), B: each paired with its own receipt',
    gaps(all) === 0 && pairOf(all, P)[0]?.seq === 20 && pairOf(all, A)[0]?.seq === 21 && pairOf(all, B)[0]?.seq === 22, fmt(all));
  for (const [name, gone, seq] of [['P', P, 20], ['B', B, 22]]) {
    const r = run([P, A, B].filter((q) => q !== gone), receipts);
    check(`C3 withhold ${name}: exactly its completed receipt #${seq} reported missing`,
      r.serverWithoutBrowser.length === 1 && r.serverWithoutBrowser[0].seq === seq && r.browserWithoutServer.length === 0 && pairOf(r, A)[0]?.seq === 21, fmt(r));
  }
}

// ---- Case 4: post-header cancellation whose own write had completed (server flushed the whole body) ----------
// Delta-review repair 2 (AC-3): this is a FAILURE. A still pairs with its own receipt (exact identity), so #31
// is not also reported missing and A can never take B's #32; the completed-write cancellation gap names #31.
{
  const A = canceledAfterHeaders('A4', 4000, 31);
  const B = answered('B4', 4100, 32);
  const receipts = [receipt(31, 4001, 'completed'), receipt(32, 4101, 'completed')];
  const both = run([A, B], receipts);
  check('C4 A canceled after headers on its own COMPLETED write: FAILS (1 gap) naming A4 -> #31 status 200 completed',
    gaps(both) === 1 && namesCompletedCancel(both, A, 31), fmt(both));
  check('C4 exact identity kept: A paired with its own #31, B with its own #32, no other gap, counted canceledAfterHeadersOnCompleted=1',
    pairOf(both, A)[0]?.seq === 31 && pairOf(both, A)[0]?.outcome === 'completed' && pairOf(both, B)[0]?.seq === 32 && gapsBeforeRepair2(both) === 0
    && tallyX(both).canceledAfterHeadersOnCompleted === 1, fmt(both));
  const withoutB = run([A], receipts);
  check('C4 withhold B: #32 reported missing (A cannot take it) and A\'s completed-write cancellation still fails',
    withoutB.serverWithoutBrowser.map((x) => x.seq).join() === '32' && withoutB.browserWithoutServer.length === 0 && namesCompletedCancel(withoutB, A, 31), fmt(withoutB));
}

// ---- Case 5: cancellation BEFORE headers never claims a completed write (repair cycle 7 rule kept) -----------
{
  const A = canceledBeforeHeaders('A5', 5000);
  const B = answered('B5', 5065, 41);
  const receipts = [receipt(41, 5066, 'completed')];
  const both = run([A, B], receipts);
  check('C5 A canceled before the server, B answered: no gaps, A claims nothing',
    gaps(both) === 0 && pairOf(both, A).length === 0 && pairOf(both, B)[0]?.seq === 41 && tallyX(both).canceledBeforeServer === 1, fmt(both));
  const withoutB = run([A], receipts);
  check('C5 withhold B: #41 reported missing', withoutB.serverWithoutBrowser.map((x) => x.seq).join() === '41', fmt(withoutB));
  const A2 = canceledBeforeHeaders('A5b', 5200);
  const r2 = run([A2, answered('B5b', 5300, 43)], [receipt(42, 5201, 'aborted', { abortKind: 'before-response', responseStatus: null }), receipt(43, 5301, 'completed')]);
  check('C5 A reached the server and was aborted before any response: A paired with its own aborted #42',
    gaps(r2) === 0 && pairOf(r2, A2)[0]?.seq === 42 && pairOf(r2, A2)[0]?.browser === 'canceled-before-headers', fmt(r2));
}

// ---- Case 6: receipt identity cannot be borrowed, missing, stale or mismatched -------------------------------
{
  const receipts = [receipt(51, 6001, 'aborted'), receipt(52, 6101, 'completed')];
  const noId = run([canceledAfterHeaders('A6', 6000, null), answered('B6', 6100, 52)], receipts);
  check('C6 a response that named no receipt fails (never matched by URL)',
    noId.browserWithoutServer.length === 1 && noId.browserWithoutServer[0].requestId === 'A6' && /named no server receipt/.test(noId.browserWithoutServer[0].reason), fmt(noId));
  const borrowed = run([canceledAfterHeaders('A6', 6000, 52), answered('B6', 6100, 52)], receipts);
  check('C6 two responses naming the same receipt: the second claim fails',
    borrowed.browserWithoutServer.length === 1 && /already paired/.test(borrowed.browserWithoutServer[0].reason), fmt(borrowed));
  const otherTarget = run([canceledAfterHeaders('A6', 6000, 3)], [...receipts, node404Receipt(3, 6200), node404Receipt(4, 6300)]);
  check('C6 a receipt id of another exact target fails',
    otherTarget.browserWithoutServer.length === 1 && /not a receipt of this exact target/.test(otherTarget.browserWithoutServer[0].reason), fmt(otherTarget));
  const early = run([answered('B6', 6100, 51)], receipts);
  check('C6 a receipt received before the request was sent fails',
    early.browserWithoutServer.some((x) => /before the request was sent/.test(x.reason)) && early.serverWithoutBrowser.map((x) => x.seq).join() === '52', fmt(early));
  const status = run([answered('B6', 6100, 52, { responseStatus: 404 })], receipts);
  check('C6 a status different from its own receipt fails', status.browserWithoutServer.some((x) => /wrote status 200/.test(x.reason)), fmt(status));
  const pending = run([answered('B6', 6100, 52)], [receipt(51, 6001, 'aborted'), receipt(52, 6101, 'pending')]);
  check('C6 its own receipt still pending fails (and the receipt is listed pending)',
    pending.browserWithoutServer.some((x) => /still pending/.test(x.reason)) && pending.pendingReceipts.map((x) => x.seq).join() === '52', fmt(pending));
  const dropped = run([canceledAfterHeaders('A6', 6000, 51), answered('B6', 6100, 52)], [receipt(52, 6101, 'completed')]);
  check('C6 dropping A\'s own receipt fails for A (reverse direction)',
    dropped.browserWithoutServer.length === 1 && dropped.browserWithoutServer[0].requestId === 'A6' && dropped.browserWithoutServer[0].canceledAfterHeaders === true, fmt(dropped));
}

// ---- Case 7 (delta-review repair 2): cancellation after a COMPLETED server write, the re-review's replay -------
// The C1 (sequential) and C2 (concurrent) traces with ONLY A's own receipt changed to a completed 200 written
// just before A's cancellation. The repair-1 predicate saw zero gaps and B24 would have passed; AC-3 requires
// a loud failure naming A's receipt. The C1/C2 controls above (A on its own ABORTED receipt passes; withhold B
// fails naming B's completed receipt; withhold A does not fail) are unchanged and must still pass.
for (const [label, A, B, receipts] of [
  ['sequential', canceledAfterHeaders('A7s', 1000, 1), answered('B7s', 1130, 2),
    [receipt(1, 1001, 'completed', { finishedAt: 1099 }), receipt(2, 1131, 'completed'), node404Receipt(3, 1500)]],
  ['concurrent', canceledAfterHeaders('A7c', 2000, 11), answered('B7c', 2040, 12),
    [receipt(11, 2001, 'completed', { finishedAt: 2049 }), receipt(12, 2041, 'completed')]],
]) {
  const aSeq = A.receiptSeq;
  const bSeq = B.receiptSeq;
  const both = run([A, B], receipts);
  check(`C7 ${label} replay, A's own receipt #${aSeq} completed before its cancellation: B24 accounting FAILS naming #${aSeq} (status 200, completed)`,
    gaps(both) === 1 && namesCompletedCancel(both, A, aSeq), fmt(both));
  check(`C7 ${label} replay: only the completed-write gap catches it (repair-1 gaps 0); exact pairs A->#${aSeq}, B->#${bSeq} kept`,
    gapsBeforeRepair2(both) === 0 && pairOf(both, A)[0]?.seq === aSeq && pairOf(both, B)[0]?.seq === bSeq && pairOf(both, B)[0]?.outcome === 'completed', fmt(both));
  const withoutB = run([A], receipts);
  check(`C7 ${label} replay, withhold B: B's #${bSeq} reported missing in addition to A's completed-write failure`,
    withoutB.serverWithoutBrowser.map((x) => x.seq).join() === String(bSeq) && withoutB.browserWithoutServer.length === 0 && namesCompletedCancel(withoutB, A, aSeq), fmt(withoutB));
}

console.log(`B24_ATTEMPT_SUMMARY: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 && passed > 0 ? 0 : 1);
