// Whether the player can really see something, for the Playwright drivers. A selected pane, a class or Playwright's own
// "visible" is not enough: each of those still holds for a control moved right off the screen.
// All of these poll for up to `timeout` ms and answer true or false.

// Runs in the page. A node counts when all of it lies inside the window (and inside `inside`, if given) and nothing covers it:
// its middle and points just inside its edges must belong to it.
function anyOnScreen({ selector, inside, text }) {
  const frame = inside ? document.querySelector(inside)?.getBoundingClientRect() : null;
  if (inside && !frame) return false;
  const left = Math.max(0, frame?.left ?? 0) - 1;
  const top = Math.max(0, frame?.top ?? 0) - 1;
  const right = Math.min(innerWidth, frame?.right ?? innerWidth) + 1;
  const bottom = Math.min(innerHeight, frame?.bottom ?? innerHeight) + 1;
  return [...document.querySelectorAll(selector)].some((node) => {
    if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    if (text && !new RegExp(text, 'i').test(node.textContent)) return false;
    const box = node.getBoundingClientRect();
    if (!(box.width > 0 && box.height > 0 && box.left >= left && box.top >= top && box.right <= right && box.bottom <= bottom)) return false;
    const x = (box.left + box.right) / 2;
    return [[x, (box.top + box.bottom) / 2], [x, box.top + 3], [x, box.bottom - 3]].every(([px, py]) => {
      const hit = document.elementFromPoint(px, py);
      return hit !== null && node.contains(hit);
    });
  });
}

export const onScreen = (page, selector, { inside = null, text = null, timeout = 8000 } = {}) =>
  page.waitForFunction(anyOnScreen, { selector, inside, text }, { timeout }).then(() => true, () => false);

// The Review Snapshot, as a player reads it: its heading and at least one rack's Recovery line chart, both in view inside the
// inspector.
export async function snapshotOnScreen(page, timeout = 8000) {
  return await onScreen(page, '#year-heading', { inside: '#side', timeout }) &&
    await onScreen(page, '#history [data-recovery] .recovery-line', { inside: '#side', timeout });
}
