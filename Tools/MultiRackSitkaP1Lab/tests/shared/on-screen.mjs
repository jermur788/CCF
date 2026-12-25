// Whether the player can really see something, for the Playwright drivers. A selected pane, a class or Playwright's own
// "visible" is not enough: each of those still holds for a control moved right off the screen, or faded to nothing by any
// ancestor. So a node counts only when
//   1. all of it lies inside the window (and inside `inside`, if given) and nothing covers it, and
//   2. its pixels are really painted: the picture of that place changes clearly when the node alone is hidden, and changes back
//      when the node is shown again. No list of CSS properties is needed: opacity, filters, masks and the like all end here.
// Both answer true or false, and keep trying for up to `timeout` ms.
const CONTRAST = 48; // of 255, in the channel that changes most; the same content at 10% strength stays under 26
const PIXELS = 12; // that must change; the smallest thing checked, a one-word label, has well over a hundred
const PROBE = 'data-on-screen-probe';

// Runs in the page. Marks the first node that passes part 1 for the pictures, and answers with its box.
function placeOnScreen({ selector, inside, text, probe, skip }) {
  document.querySelector('[' + probe + ']')?.removeAttribute(probe);
  const frame = inside ? document.querySelector(inside)?.getBoundingClientRect() : null;
  if (inside && !frame) return null;
  const left = Math.max(0, frame?.left ?? 0) - 1;
  const top = Math.max(0, frame?.top ?? 0) - 1;
  const right = Math.min(innerWidth, frame?.right ?? innerWidth) + 1;
  const bottom = Math.min(innerHeight, frame?.bottom ?? innerHeight) + 1;
  const found = [...document.querySelectorAll(selector)].filter((node) => {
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
  // One node a turn, so a selector with many matches is not stuck on one that is there but not painted.
  const node = found[skip % found.length];
  if (!node) return null;
  node.setAttribute(probe, '');
  const box = node.getBoundingClientRect();
  const x = Math.max(0, Math.floor(box.left));
  const y = Math.max(0, Math.floor(box.top));
  return { x, y, width: Math.min(innerWidth, Math.ceil(box.right)) - x, height: Math.min(innerHeight, Math.ceil(box.bottom)) - y };
}

// Runs in the page. How many pixels belong to the marked node: clearly different without it, and the same again with it. A
// background that moves by itself fails the second half.
async function paintedPixels({ pictures, width, height, contrast }) {
  const [shown, hidden, again] = await Promise.all(pictures.map(async (picture) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (c) => c.charCodeAt(0))], { type: 'image/png' }));
    const canvas = new OffscreenCanvas(width, height).getContext('2d');
    canvas.drawImage(image, 0, 0);
    return canvas.getImageData(0, 0, width, height).data;
  }));
  const apart = (a, b, i) => Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c])));
  let count = 0;
  for (let i = 0; i < shown.length; i += 4) {
    if (apart(shown, hidden, i) >= contrast && apart(again, hidden, i) >= contrast && apart(shown, again, i) < contrast / 2) count++;
  }
  return count;
}

async function painted(page, clip) {
  const picture = async () => (await page.screenshot({ clip, animations: 'allow', caret: 'initial' })).toString('base64');
  const pictures = [await picture()];
  // An adopted sheet, because the page's security policy refuses added style elements.
  await page.evaluate((probe) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('[' + probe + '], [' + probe + '] * { visibility: hidden !important; transition: none !important; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    window.onScreenProbe = sheet;
  }, PROBE);
  try {
    pictures.push(await picture());
  } finally {
    await page.evaluate(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== window.onScreenProbe); });
  }
  pictures.push(await picture());
  return await page.evaluate(paintedPixels, { pictures, width: clip.width, height: clip.height, contrast: CONTRAST }) >= PIXELS;
}

export async function onScreen(page, selector, { inside = null, text = null, timeout = 8000 } = {}) {
  const end = Date.now() + timeout;
  try {
    for (let skip = 0; ; skip++) {
      const clip = await page.evaluate(placeOnScreen, { selector, inside, text, probe: PROBE, skip });
      if (clip && await painted(page, clip)) return true;
      if (Date.now() >= end) return false;
      await page.waitForTimeout(100);
    }
  } finally {
    await page.evaluate((probe) => document.querySelector('[' + probe + ']')?.removeAttribute(probe), PROBE).catch(() => {});
  }
}

// The Review Snapshot, as a player reads it: its heading and at least one rack's Recovery line chart, both in view inside the
// inspector.
export async function snapshotOnScreen(page, timeout = 8000) {
  return await onScreen(page, '#year-heading', { inside: '#side', timeout }) &&
    await onScreen(page, '#history [data-recovery] .recovery-line', { inside: '#side', timeout });
}

// Ways to make a pane invisible that a check must catch, for the drivers' own negative controls. The first three leave its
// size, place and hit testing as they were.
export const INVISIBLE = Object.freeze({
  'filter: opacity(0)': 'filter: opacity(0) !important;',
  'opacity: 0': 'opacity: 0 !important;',
  'nearly transparent': 'filter: opacity(0.04) !important;',
  'off the screen': 'transform: translateY(-500vh) !important;',
});

// Runs `look` with one style rule added to the page, then takes the rule away again.
export async function withRule(page, rule, look) {
  await page.evaluate((text) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    window.onScreenFault = sheet;
  }, rule);
  try {
    return await look();
  } finally {
    await page.evaluate(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== window.onScreenFault); });
  }
}
