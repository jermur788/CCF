// Every pixel of each rendered line should lie on the map and pass clicks through to it.
export async function coveredCredit(credit) {
  return credit.evaluate((node) => {
    const bounds = node.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()];
    if (!lines.length || !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return 'missing credit';
    for (const line of lines) {
      if (line.left < Math.max(0, bounds.left) || line.right > Math.min(innerWidth, bounds.right) ||
          line.top < Math.max(0, bounds.top) || line.bottom > Math.min(innerHeight, bounds.bottom)) return 'clipped line';
      for (let y = Math.floor(line.top); y < line.bottom; y++) {
        for (let x = Math.floor(line.left); x < line.right; x++) {
          const hit = document.elementFromPoint(x, y);
          if (!hit?.matches('#view25d-host, #view25d-host canvas')) return { x, y, by: hit?.closest('[id]')?.id };
        }
      }
    }
    return null;
  });
}

// Compare the real text with its own background, then check every line for even a
// partial cover. A click-through cover can hide ink without affecting elementFromPoint.
export async function paintedCredit(page, credit) {
  const { clip, lines, letters } = await credit.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()];
    const x = Math.floor(Math.min(...lines.map(r => r.left)));
    const y = Math.floor(Math.min(...lines.map(r => r.top)));
    const width = Math.ceil(Math.max(...lines.map(r => r.right))) - x;
    const height = Math.ceil(Math.max(...lines.map(r => r.bottom))) - y;
    const box = r => [Math.floor(r.left) - x, Math.floor(r.top) - y, Math.ceil(r.right) - x, Math.ceil(r.bottom) - y];
    // The attribution is a single literal text node. Measure each non-space character separately.
    const letters = [...node.textContent.matchAll(/\S/gu)].map(({ index, 0: character }) => {
      range.setStart(node.firstChild, index);
      range.setEnd(node.firstChild, index + character.length);
      return box(range.getBoundingClientRect());
    });
    return { clip: { x, y, width, height }, lines: lines.map(box), letters };
  });

  // Copy the preserved WebGL frame immediately above the moving canvas, below the
  // footer. Leave the actual credit, its ancestors and any covers in their paint order.
  const probe = await page.evaluateHandle(() => {
    const live = document.querySelector('#view25d-host .view25d-canvas');
    const still = document.createElement('canvas');
    still.className = live.className;
    still.width = live.width;
    still.height = live.height;
    still.getContext('2d', { alpha: false }).drawImage(live, 0, 0);
    const sheet = new CSSStyleSheet();
    document.adoptedStyleSheets.push(sheet);
    live.after(still);
    return { sheet, still };
  });
  const capture = async () => (await page.screenshot({ clip, caret: 'initial' })).toString('base64');
  const pictures = [];
  try {
    pictures.push(await capture());
    for (const colour of [null, 'black', 'white']) {
      await probe.evaluate(({ sheet }, colour) => {
        const background = colour ? 'background: ' + colour + ' !important;' : '';
        sheet.replaceSync('@layer { #backdrop-credit { -webkit-text-fill-color: transparent !important; ' +
          'text-shadow: none !important; ' + background + ' } }');
      }, colour);
      pictures.push(await capture());
    }
  } finally {
    await probe.evaluate(({ sheet, still }) => {
      still.remove();
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(item => item !== sheet);
    });
    await probe.dispose();
  }
  return page.evaluate(measureCredit, { clip, lines, letters, pictures });
}

async function measureCredit({ clip: { x, y, width, height }, lines, letters, pictures }) {
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  const pixels = async png => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.fromBase64(png)], { type: 'image/png' }));
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return ctx.getImageData(0, 0, width, height).data;
  };
  const [ink, blank, black, white] = await Promise.all(pictures.map(pixels));
  for (const [line, [left, top, right, bottom]] of lines.entries()) {
    for (let row = top; row < bottom; row++) for (let col = left; col < right; col++) {
      const i = 4 * (row * width + col);
      // The lens bar casts a soft shadow. Allow up to 40% attenuation in each channel.
      if ([0, 1, 2].some(c => white[i + c] - black[i + c] < 153)) {
        return { problem: 'obscured line', line: line + 1, x: x + col, y: y + row };
      }
    }
  }
  const linear = Array.from({ length: 256 }, (_, n) => {
    const v = n / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const light = (a, i) => 0.2126 * linear[a[i]] + 0.7152 * linear[a[i + 1]] + 0.0722 * linear[a[i + 2]];
  for (const [left, top, right, bottom] of letters) {
    let contrast = 0;
    for (let row = top; row < bottom; row++) for (let col = left; col < right; col++) {
      const i = 4 * (row * width + col);
      const a = light(ink, i) + 0.05, b = light(blank, i) + 0.05;
      if (Math.max(a / b, b / a) >= 3) contrast++;
    }
    if (contrast < 2) return { problem: 'insufficient text contrast', x: x + left, y: y + top, pixels: contrast };
  }
  return null;
}
