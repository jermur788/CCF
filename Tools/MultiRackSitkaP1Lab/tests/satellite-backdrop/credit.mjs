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
