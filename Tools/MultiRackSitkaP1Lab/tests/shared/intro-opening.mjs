// Shared by /multi browser drivers that test features other than the opening introduction.
//
// Since the Opening Introduction, every /multi page load opens the modal `#intro-screen` dialog over the page,
// and a fresh server starts blank (no woodland loads until New / Load). The modal takes every click, so a driver that
// clicks straight after navigation hits the dialog, and a driver that waits for the stand canvas on a blank start times out.
//
// dismissIntroOpening() closes the intro the way a player does: it clicks the visible page's real buttons (Continue on the
// opening title, Next, Next, Begin) with CDP mouse input and waits until the dialog is closed and `data-intro-active` is
// "false". It does not depend on how many pages there are or how they are numbered. It never calls
// page internals and never changes the product. Use it after each navigation, before the first click or readiness wait.
//
// Do NOT use this module in tests/intro-three-page: that suite must keep exercising the introduction itself.

const INTRO_STATE_EXPR = `/*intro-state*/(() => {
  const d = document.getElementById('intro-screen');
  const pages = d ? [...d.querySelectorAll('[data-intro-page]')] : [];
  const visible = pages.find((p) => !p.hidden);
  return JSON.stringify({
    present: Boolean(d),
    open: Boolean(d && d.open),
    introActive: d ? (d.dataset.introActive ?? null) : null,
    introShown: d ? (d.dataset.introShown ?? null) : null,
    page: visible ? visible.getAttribute('data-intro-page') : null,
    pages: pages.length,
    ready: document.readyState,
  });
})()`;

const buttonExpr = (kind) => `/*intro-button:${kind}*/(() => {
  const d = document.getElementById('intro-screen');
  const page = d ? [...d.querySelectorAll('[data-intro-page]')].find((p) => !p.hidden) : null;
  const b = page ? page.querySelector('[data-intro-${kind}]') : null;
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, page: page.getAttribute('data-intro-page') });
})()`;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function evalJson(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
  if (res.exceptionDetails) throw new Error('intro helper evaluate failed: ' + (res.exceptionDetails.text || 'exception'));
  const v = res.result ? res.result.value : null;
  return typeof v === 'string' ? JSON.parse(v) : v;
}

export async function introState(cdp) {
  return evalJson(cdp, INTRO_STATE_EXPR);
}

async function realClick(cdp, x, y) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
}

// Returns { shown, dismissed, clicks, pages, final }. shown=false when no intro opened within appearMs of the document
// being complete (e.g. a build without the intro); throws with a clear reason if the intro is open but cannot be closed.
export async function dismissIntroOpening(cdp, { appearMs = 4000, timeoutMs = 20000, pollMs = 50 } = {}) {
  const started = Date.now();
  let state = await introState(cdp);
  let completeSince = null;
  while (!(state.present && state.open)) {
    if (state.ready === 'complete') completeSince = completeSince === null ? Date.now() : completeSince;
    if ((completeSince !== null && Date.now() - completeSince >= appearMs) || Date.now() - started > timeoutMs) {
      return { shown: false, dismissed: false, clicks: 0, pages: [], final: state };
    }
    await wait(pollMs);
    state = await introState(cdp);
  }
  const pagesSeen = [state.page];
  let clicks = 0;
  // Begin on the page that offers it (the last), otherwise its Next/Continue button (today: Continue, Next, Next, Begin).
  // The choice comes from the visible page's own buttons, so adding, removing or renumbering pages needs no change here.
  for (let guard = 0; guard < 8; guard++) {
    state = await introState(cdp);
    if (!state.open) break;
    const beginBtn = await evalJson(cdp, buttonExpr('begin'));
    const kind = beginBtn ? 'begin' : 'next';
    const btn = beginBtn || await evalJson(cdp, buttonExpr(kind));
    if (!btn || !(btn.w > 0 && btn.h > 0)) throw new Error(`intro ${kind} button not clickable on page ${state.page}`);
    await realClick(cdp, btn.x, btn.y);
    clicks += 1;
    const before = state.page;
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      state = await introState(cdp);
      if (kind === 'begin' ? !state.open : state.page !== before) break;
      if (Date.now() > deadline) throw new Error(`intro did not react to ${kind} on page ${before} (${JSON.stringify(state)})`);
      await wait(pollMs);
    }
    if (state.open) pagesSeen.push(state.page);
  }
  const deadline = Date.now() + timeoutMs;
  while (state.open || state.introActive !== 'false') {
    if (Date.now() > deadline) throw new Error('intro still open or active after Begin: ' + JSON.stringify(state));
    await wait(pollMs);
    state = await introState(cdp);
  }
  return { shown: true, dismissed: true, clicks, pages: pagesSeen, final: state };
}
