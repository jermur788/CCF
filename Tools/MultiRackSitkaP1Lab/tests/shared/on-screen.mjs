// Whether the player can really read something, for the Playwright drivers. A selected pane, a class or Playwright's own
// "visible" is not enough: each of those still holds for a control moved right off the screen, or faded to nothing by any
// ancestor. So a node counts only when
//   1. all of it lies inside the window (and inside `inside`, if given) and nothing covers it, and
//   2. its text can be read. Only the paint of the letters is changed for this, never the node: its box, frame, outline, shadow
//      and background stay the same in every picture, so a tutorial frame round an unreadable heading counts for nothing.
// Part 2 first finds where the letters belong: it draws them in white and then in black, without the fades, blurs and masks on
// them or round them, and the places that differ are the letters. Then it looks at the page as the player has it, with and
// without the letters. In those places they must stand out from what is behind them, and just outside them there must be nothing.
// With `line` (a selector inside the node) it judges the strokes of those SVG shapes instead of the text: for a chart, or a button
// that shows only an icon.
// All checks answer true or false, and keep trying for up to `timeout` ms. With a timeout of 0 they look once.
const COVERED = 0.8; // how much of a pixel a letter fills before it is judged; its soft edges are not
const LEAST = 12; // such pixels there must be; a one-word label has well over a hundred, the thin 17-pixel History icon about 30
const CONTRAST = 3; // the WCAG contrast ratio asked for, letter against background; the panels' own text is far above it
const SHARE = 0.8; // of those pixels that must reach it
const SPILL = 0.25; // how much of a letter's strength may show just outside it; sharp text shows almost none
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
  // One node a turn, so a selector with many matches is not stuck on one that is there but cannot be read.
  const node = found[skip % found.length];
  if (!node) return null;
  node.setAttribute(probe, '');
  const box = node.getBoundingClientRect();
  const x = Math.max(0, Math.floor(box.left));
  const y = Math.max(0, Math.floor(box.top));
  return { x, y, width: Math.min(innerWidth, Math.ceil(box.right)) - x, height: Math.min(innerHeight, Math.ceil(box.bottom)) - y };
}

// Runs in the page. Swaps the rules on the marked node: `paint` colours its letters (or its `line` strokes), `plain` takes off
// what fades, blurs or masks them, and neither only stops transitions. An adopted sheet, because the page's security policy
// refuses added style elements. An `!important` rule inside a layer wins over every one outside, whatever its selector.
function setProbe({ probe, line, paint, plain }) {
  const node = '[' + probe + ']';
  const all = ':has(' + node + '), ' + node + ', ' + node + ' *';
  const rules = [all + ' { transition: none !important; }'];
  if (plain) rules.push(all + ' { filter: none !important; opacity: 1 !important; mask: none !important; clip-path: none !important; mix-blend-mode: normal !important; }');
  if (paint && line) rules.push(node + ' :is(' + line + ') { stroke: ' + paint + ' !important; }');
  // Not `color`: a frame may take its own colour from that, and it must stay the same.
  if (paint && !line) rules.push(node + ', ' + node + ' * { -webkit-text-fill-color: ' + paint + ' !important; }', node + ' :is(text, tspan) { fill: ' + paint + ' !important; }');
  if (!window.onScreenProbe) {
    window.onScreenProbe = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, window.onScreenProbe];
  }
  window.onScreenProbe.replaceSync('@layer on-screen-probe { ' + rules.join(' ') + ' }');
}

function dropProbe() {
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== window.onScreenProbe);
  delete window.onScreenProbe;
}

// Runs in the page. Measures the letters in the five pictures: how many pixels they fill, the share of those that stands out from
// the background, and how much of their strength spills over their edges. `share` counts a pixel only if it stands out in both
// pictures of the page as it is, taken first and last, so a background that moves by itself does not count as text.
async function measure({ pictures, width, height, covered, contrast }) {
  const [shown, white, black, blank, again] = await Promise.all(pictures.map(async (picture) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (c) => c.charCodeAt(0))], { type: 'image/png' }));
    const canvas = new OffscreenCanvas(width, height).getContext('2d');
    canvas.drawImage(image, 0, 0);
    return canvas.getImageData(0, 0, width, height).data;
  }));
  const apart = (a, b, i) => Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c])));
  const light = (a, i) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, c) => {
    const v = a[i + c] / 255;
    return sum + weight * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  }, 0);
  const ratio = (a, b, i) => (Math.max(light(a, i), light(b, i)) + 0.05) / (Math.min(light(a, i), light(b, i)) + 0.05);
  const letter = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : apart(white, black, 4 * (y * width + x)) / 255);
  let pixels = 0, clear = 0, strength = 0, edge = 0, spill = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      if (letter(x, y) >= covered) {
        pixels++;
        strength += apart(shown, blank, i);
        if (ratio(shown, blank, i) >= contrast && ratio(again, blank, i) >= contrast) clear++;
      } else if (letter(x, y) === 0 && [-2, -1, 0, 1, 2].some((dy) => [-2, -1, 0, 1, 2].some((dx) => letter(x + dx, y + dy) >= covered))) {
        edge++;
        spill += apart(shown, blank, i);
      }
    }
  }
  return { pixels, share: pixels ? clear / pixels : 0, spill: strength && edge ? (spill / edge) / (strength / pixels) : 0 };
}

async function readable(page, clip, line) {
  const picture = async () => (await page.screenshot({ clip, animations: 'allow', caret: 'initial' })).toString('base64');
  const pictures = [await picture()];
  try {
    for (const look of [{ paint: 'white', plain: true }, { paint: 'black', plain: true }, { paint: 'transparent' }, {}]) {
      await page.evaluate(setProbe, { probe: PROBE, line, ...look });
      pictures.push(await picture());
    }
  } finally {
    await page.evaluate(dropProbe);
  }
  const seen = await page.evaluate(measure, { pictures, width: clip.width, height: clip.height, covered: COVERED, contrast: CONTRAST });
  if (process.env.ON_SCREEN_TRACE) console.log('     on-screen ' + JSON.stringify(seen));
  return seen.pixels >= LEAST && seen.share >= SHARE && seen.spill <= SPILL;
}

export async function onScreen(page, selector, { inside = null, text = null, line = null, timeout = 8000 } = {}) {
  const end = Date.now() + timeout;
  try {
    for (let skip = 0; ; skip++) {
      const clip = await page.evaluate(placeOnScreen, { selector, inside, text, probe: PROBE, skip });
      if (clip && await readable(page, clip, line)) return true;
      if (Date.now() >= end) return false;
      await page.waitForTimeout(100);
    }
  } finally {
    await page.evaluate((probe) => document.querySelector('[' + probe + ']')?.removeAttribute(probe), PROBE).catch(() => {});
  }
}

// The Review Snapshot, as a player reads it: its heading and at least one rack's Recovery line chart, with its labels and its
// line, all in view inside the inspector.
export async function snapshotOnScreen(page, timeout = 8000) {
  const chart = '#history [data-recovery] .recovery-line';
  return await onScreen(page, '#year-heading', { inside: '#side', timeout }) &&
    await onScreen(page, chart, { inside: '#side', timeout }) &&
    await onScreen(page, chart, { inside: '#side', line: 'polyline', timeout });
}

// Ways to make a pane invisible that a check must catch, for the drivers' own negative controls. The first three leave its
// size, place and hit testing as they were.
export const INVISIBLE = Object.freeze({
  'filter: opacity(0)': 'filter: opacity(0) !important;',
  'opacity: 0': 'opacity: 0 !important;',
  'nearly transparent': 'filter: opacity(0.04) !important;',
  'off the screen': 'transform: translateY(-500vh) !important;',
});

// Whole style rules that leave the Review Snapshot unreadable. Those in the first list spoil its heading, so a check of the
// heading alone must catch them too. The second list spoils only the line of the chart.
export const UNREADABLE_HEADING = Object.freeze({
  'heading in the panel colour': '#year-heading { color: var(--panel) !important }',
  'heading transparent': '#year-heading { color: transparent !important }',
  'pane blurred': '#pane-history { filter: blur(8px) !important }',
  ...Object.fromEntries(Object.entries(INVISIBLE).map(([name, rule]) => ['pane ' + name, '#pane-history { ' + rule + ' }'])),
});
export const UNREADABLE_LINE = Object.freeze({
  'chart line in the panel colour': '#history .recovery-line polyline { stroke: var(--panel) !important }',
  'chart line transparent': '#history .recovery-line polyline { stroke: transparent !important }',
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
