// Shared by /multi browser drivers (UI Redesign Slice 2). After the painted introduction's Begin, the page shows the
// Starting Menu (#start-menu, a full-window section, not a <dialog>). A driver that wants the woodland behind it closes the
// menu the way a player does: "Back to the woodland" when a woodland is already open (for example one created through the
// API before navigation), otherwise the Starting Menu's own choices. It never calls page internals.

const STATE = `(() => { const m = document.getElementById('start-menu'); const r = document.getElementById('start-resume');
  return JSON.stringify({ present: Boolean(m), open: Boolean(m && !m.hidden), resume: Boolean(r && !r.hidden) }); })()`;

async function evalJson(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
  if (res.exceptionDetails) throw new Error('start-menu helper evaluate failed: ' + (res.exceptionDetails.text || 'exception'));
  return JSON.parse(res.result.value);
}

export async function startMenuState(cdp) { return evalJson(cdp, STATE); }

// Clicks the Starting Menu's "Back to the woodland" with real mouse input once it is offered. Resolves to the final state.
export async function closeStartMenuToWoodland(cdp, { timeoutMs = 20000, pollMs = 100 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let state = await startMenuState(cdp);
  while (state.open && !state.resume) {
    if (Date.now() > deadline) throw new Error('Starting Menu offers no "Back to the woodland": ' + JSON.stringify(state));
    await new Promise((r) => setTimeout(r, pollMs));
    state = await startMenuState(cdp);
  }
  if (!state.open) return state;
  const box = await evalJson(cdp, `(() => { const r = document.getElementById('start-resume').getBoundingClientRect();
    return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2 }); })()`);
  const base = { x: box.x, y: box.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
  while ((state = await startMenuState(cdp)).open) {
    if (Date.now() > deadline) throw new Error('Starting Menu did not close');
    await new Promise((r) => setTimeout(r, pollMs));
  }
  return state;
}

async function realClickId(cdp, id) {
  const box = await evalJson(cdp, `(() => { const e = document.getElementById(${JSON.stringify(id)}) || document.querySelector(${JSON.stringify(id)}); if (!e) return 'null';
    e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect();
    return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }); })()`);
  if (!box || !box.w) throw new Error('start-menu helper: #' + id + ' is not rendered');
  const base = { x: box.x, y: box.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
}

async function waitUntil(cdp, expression, what, timeoutMs, pollMs = 100) {
  const deadline = Date.now() + timeoutMs;
  while (!(await evalJson(cdp, `JSON.stringify(Boolean(${expression}))`))) {
    if (Date.now() > deadline) throw new Error('start-menu helper timed out waiting for ' + what);
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

// UI Redesign Slice 2 moved several controls into containers that open on demand: the right-hand panel's More menu
// (Navigator, Trees, Results, Details, Learn, Woodland details…), the Advance Year menu (Skip to Review), the Overlays and
// Map Key pop-ups above the lens bar, and the Starting Menu (New Woodland, Load Saved Woodland). revealFor() opens the closed
// container that holds `selector` with its own real toggle, as a player would; it does nothing when the target is not
// inside a closed container. (The same approach as tests/map-first-lenses-ui.)
const OPENERS = [['#side-more-menu', '#side-more'], ['#advance-menu', '#advance-more'], ['#overlays-panel', '#overlays-toggle'],
  ['#map-key-panel', '#map-key-toggle'], ['#start-menu', '#menu-open']];
export async function revealFor(cdp, selector) {
  // Controls in the Woodland details dialog (Re-read, Money, …) open through More → Woodland details….
  const inDetails = await evalJson(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); const d = document.getElementById('details-dialog');
    return JSON.stringify(Boolean(e && d && !d.open && d.contains(e))); })()`);
  if (inDetails) {
    await revealFor(cdp, '#details-open');
    await realClickId(cdp, 'details-open');
    await waitUntil(cdp, "document.getElementById('details-dialog').open", 'Woodland details dialog', 10000);
    return true;
  }
  const host = await evalJson(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return 'null';
    for (const [box] of ${JSON.stringify(OPENERS)}) { const c = document.querySelector(box); if (c && c.hidden && c.contains(e)) return JSON.stringify(box); }
    return 'null'; })()`);
  const opener = host ? OPENERS.find(([box]) => box === host)[1] : null;
  if (!opener) return false;
  await realClickId(cdp, opener);
  await new Promise((r) => setTimeout(r, 250));
  return true;
}

// For drivers that test the server's default fixture woodland. A fresh server starts blank (nothing is drawn until the player
// chooses a woodland), so the menu offers no "Back to the woodland". The player path that shows the default woodland with
// every control is "Just Show Me the Controls"; the controls lesson is then paused from the Lessons List, so the driver works
// in the plain workspace. When a woodland is already open, "Back to the woodland" is used instead. Call after the painted
// introduction is dismissed (tests/shared/intro-opening.mjs). Note: choosing the controls records opening "controls".
export async function enterDefaultWoodland(cdp, { timeoutMs = 30000 } = {}) {
  let state = await startMenuState(cdp);
  if (state.open && state.resume) return closeStartMenuToWoodland(cdp, { timeoutMs });
  if (state.open) {
    await realClickId(cdp, 'start-controls');
    await waitUntil(cdp, "document.getElementById('start-menu').hidden && document.querySelectorAll('#crowns g[data-tree-id]').length > 0", 'the default woodland', timeoutMs);
    await realClickId(cdp, 'learn-open');
    await waitUntil(cdp, "document.getElementById('tutorial-menu-pause')", 'Pause this lesson in the Lessons List', timeoutMs);
    await realClickId(cdp, 'tutorial-menu-pause');
    await waitUntil(cdp, "!document.getElementById('tutorial-menu-pause')", 'the controls lesson paused', timeoutMs);
    await realClickId(cdp, '[data-pane-button="tree"]');
  }
  state = await startMenuState(cdp);
  return state;
}
