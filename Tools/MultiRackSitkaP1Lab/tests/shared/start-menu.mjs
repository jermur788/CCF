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
