// Look for the ink of the requested words in Chromium's output. A DOM visibility check cannot see
// equal foreground/background colours or an opaque overlay with pointer-events:none.
export async function painted(page, target, words) {
  const locator = typeof target === 'string' ? page.locator(target) : target;
  if (await locator.count() !== 1) return false;
  const region = await locator.evaluate((element, words) => {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
    const ranges = [];
    let ink = element;
    if (element instanceof SVGElement) {
      ranges.push(element); // a marker on the survey map
    } else {
      const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const phrase = words ?? element.textContent.trim();
      let text;
      while ((text = nodes.nextNode()) && !text.data.includes(phrase)) {}
      if (!text || !phrase) return null;
      ink = text.parentElement;
      const start = text.data.indexOf(phrase);
      for (const match of phrase.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(text, start + match.index);
        range.setEnd(text, start + match.index + match[0].length);
        ranges.push(range);
      }
    }

    // Only scroll panels a player can scroll. The list needs horizontal scrolling on a narrow screen.
    const scrolls = [];
    for (let box = ink.parentElement; box && box !== document.body; box = box.parentElement) {
      const style = getComputedStyle(box);
      const bounds = box.getBoundingClientRect();
      const first = ranges[0].getBoundingClientRect(), last = ranges.at(-1).getBoundingClientRect();
      scrolls.push([box, box.scrollLeft, box.scrollTop]);
      if (/auto|scroll/.test(style.overflowY)) box.scrollTop += (first.top + last.bottom - bounds.top - bounds.bottom) / 2;
      if (/auto|scroll/.test(style.overflowX)) box.scrollLeft += (first.left + last.right - bounds.left - bounds.right) / 2;
    }
    const restore = () => { for (const [box, x, y] of scrolls) { box.scrollLeft = x; box.scrollTop = y; } };
    const rects = ranges.flatMap(range => [...range.getClientRects()]).filter(r => r.width > 0 && r.height > 0);
    const boxes = [ink, ink.parentElement].map(node => node.getBoundingClientRect());
    if (rects.length < ranges.length || rects.some(r => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight ||
        boxes.some(b => r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - 2 || r.bottom > b.bottom + 2))) {
      restore();
      return null;
    }
    const x = Math.floor(Math.min(...rects.map(r => r.left))), y = Math.floor(Math.min(...rects.map(r => r.top)));
    const width = Math.ceil(Math.max(...rects.map(r => r.right))) - x;
    const height = Math.ceil(Math.max(...rects.map(r => r.bottom))) - y;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('[data-paint-probe] { -webkit-text-fill-color: transparent !important; text-shadow: none !important; } ' +
      'svg [data-paint-probe] { visibility: hidden !important; }');
    window.__hideInk = () => {
      ink.setAttribute('data-paint-probe', '');
      document.adoptedStyleSheets.push(sheet);
    };
    window.__restoreInk = () => {
      ink.removeAttribute('data-paint-probe');
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(item => item !== sheet);
      restore();
      delete window.__hideInk;
      delete window.__restoreInk;
    };
    return { clip: { x, y, width, height }, words: rects.map(r => [r.left - x, r.top - y, r.right - x, r.bottom - y]) };
  }, words);
  if (!region) return false;

  const capture = async () => (await page.screenshot({ clip: region.clip })).toString('base64');
  try {
    const before = await capture();
    await page.evaluate(() => window.__hideInk());
    const after = await capture();
    if (before === after) return false;
    return await page.evaluate(async ({ before, after, region }) => {
      const { width, height } = region.clip;
      const ctx = new OffscreenCanvas(width, height).getContext('2d');
      const pixels = async png => {
        const bytes = Uint8Array.fromBase64(png);
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        return ctx.getImageData(0, 0, width, height).data;
      };
      const a = await pixels(before), b = await pixels(after);
      // Require meaningful contrast in every word, so a nearby visible value cannot rescue a hidden label.
      return region.words.every(([left, top, right, bottom]) => {
        let changed = 0;
        for (let y = Math.floor(top); y < bottom; y++) for (let x = Math.floor(left); x < right; x++) {
          const i = (y * width + x) * 4;
          if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) >= 32) changed++;
        }
        return changed >= Math.max(2, (right - left) * (bottom - top) * 0.015);
      });
    }, { before, after, region });
  } finally {
    await page.evaluate(() => window.__restoreInk());
  }
}
