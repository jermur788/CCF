import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';

// Measure the composited PNG, including the CSS filter. A WebGL readback would miss it.
export async function brightness(page, output) {
  const click = selector => page.locator(selector).click();
  const camera = () => page.evaluate(async () => {
    const { camera } = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics();
    return [camera.position, camera.target, camera.zoom, camera.elevationDeg];
  });
  const canvas = page.locator('.view25d-canvas');
  console.log(await canvas.evaluate(el => {
    const gl = el.getContext('webgl2');
    return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL), gl.drawingBufferColorSpace];
  }));
  for (const height of process.env.CCF_ANGLE === 'swiftshader' ? [1080] : [1080, 720]) {
    const width = height * 16 / 9;
    await page.setViewportSize({ width, height });
    const slider = page.locator('#brightness-range');
    await page.mouse.move(1, 1);
    await page.waitForTimeout(600);
    const start = await camera();
    console.log(height, JSON.stringify(start));
    const means = [];
    for (const setting of height === 1080 ? ['clean',75,100,120] : [75,100,120]) {
      if (setting !== 'clean') {
        await click('#menu-open');
        await click('#start-settings');
        await slider.press('Home');
        for (let i = 75; i < setting; i += 5) await slider.press('ArrowRight');
        await click('#start-settings-back');
        await click('#start-resume');
        await page.mouse.move(1, 1);
        await page.waitForTimeout(350);
      }
      const value = setting === 'clean' ? 1 : setting / 100;
      assert.equal(await slider.inputValue(), String(value));
      assert.equal(await page.evaluate(() => localStorage.getItem('ccf-view-brightness')), setting === 'clean' ? null : String(value));
      const filter = await canvas.evaluate(el => getComputedStyle(el).filter);
      assert.equal(filter, value === 1 ? 'none' : 'brightness(' + value + ')');
      assert.deepEqual(await camera(), start);
      const png = await page.screenshot();
      if (output) await writeFile(join(output, 'light-' + setting + '-' + height + 'p.png'), png);
      const mean = await page.evaluate(async bytes => {
        const image = await createImageBitmap(new Blob([Uint8Array.fromBase64(bytes)], { type: 'image/png' }));
        const w = innerWidth / 4, h = innerHeight / 3;
        const ctx = new OffscreenCanvas(w, h).getContext('2d');
        ctx.drawImage(image, -innerWidth * 3 / 8, -innerHeight / 3);
        const pixels = ctx.getImageData(0, 0, w, h).data;
        const linear = Array.from({length: 256}, (_, n) => n <= 10 ? n / 3294.6 : ((n / 255 + .055) / 1.055) ** 2.4);
        let y = 0;
        for (let i = 0; i < pixels.length; i += 4)
          y += .2126 * linear[pixels[i]] + .7152 * linear[pixels[i+1]] + .0722 * linear[pixels[i+2]];
        return y / (w*h);
      }, png.toString('base64'));
      means.push(mean);
      console.log(setting, filter, mean.toFixed(7));
    }
    const [low, normal, high] = means.slice(-3);
    assert.ok(low > 0 && low < normal && normal < high);
    if (height === 1080) assert.ok(Math.abs(means[0] - normal) < .001);
  }
}
