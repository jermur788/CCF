// Shared by the /multi browser drivers that approve and execute a Work Plan (Wave 4 review cleanup, F-01).
//
// Wave 4 removed the Work Plan's second "Confirm felling" dialog (#execute-dialog / #execute-confirm / its economy summary):
// Approve is the player's confirmation, and Execute on an approved plan carries it out at once, in the tutorial and in free
// play alike. Older drivers clicked #execute, waited for that dialog and clicked #execute-confirm. They now click #execute
// and wait for NO_EXECUTE_MODAL, which is true only while no confirmation dialog exists and no modal is open (so a dialog
// coming back would time the driver out), and then wait for their own outcome check as before (receipt, felled tree,
// retained timber, ...). Every value is a plain page expression string, so CDP Runtime.evaluate drivers, Playwright
// waitForFunction drivers and the shared tutorial harness can all use it.

export const NO_EXECUTE_MODAL = "(document.getElementById('execute-dialog') === null && " +
  "document.getElementById('execute-confirm') === null && document.querySelector('dialog[open]') === null)";

export const NO_EXECUTE_MODAL_LABEL = 'Execute runs at once (no confirmation dialog, no modal)';

// The Work Plan receipt changes after every execution ("work revision a → b"), so a driver can read it before Execute and
// wait for executedAfter(before): no modal, the page is no longer busy, and the receipt is a new one.
export const RECEIPT_TEXT = "(document.getElementById('receipt')?.textContent ?? '')";

export function executedAfter(receiptBefore) {
  return '(' + NO_EXECUTE_MODAL + " && !document.documentElement.classList.contains('busy') && " +
    RECEIPT_TEXT + ' !== ' + JSON.stringify(String(receiptBefore)) + ')';
}

// Approve and Execute each change the plan revision. A click while the
// projection or pruning quote is still in flight can give that read a stale fence.
export const CURRENT_PLAN_READS = `(async () => {
  const { state, rootKey } = await import(new URL('multi/store.js', location.href));
  const { currentPlanProjection } = await import(new URL('multi/panels/work-plan.js', location.href));
  return !state.busy && !state.lock && Boolean(currentPlanProjection()) &&
    (!state.stage4 || (state.batchPruneQuote?.key === rootKey() && Boolean(state.batchPruneQuote.quote)));
})()`;
