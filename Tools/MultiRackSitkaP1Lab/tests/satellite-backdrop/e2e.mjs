// From the lab after a Release build: CCF_ANGLE=gl timeout 180s node tests/satellite-backdrop/e2e.mjs 1280x720
// Repeat for 1920x1080. Optional BACKDROP_SHOTS directory or BACKDROP_MUTATE (edits and paintFaults below).
import { coveredCredit, paintedCredit } from './credit.mjs';
import { taggedPng } from './png.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, findVisibleStandTree, withFreshServer } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';

const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = createRequire(import.meta.url)(modulePath ? join(modulePath, 'index.js') : 'playwright');
const size = process.argv[2] || '1280x720';
const [width, height] = size.split('x').map(Number);
const shots = process.env.BACKDROP_SHOTS;
const mutation = process.env.BACKDROP_MUTATE;
const edits = {
  mirror: ['map/view25d/geometry.js', 'position.x, -position.z', '40.0 - position.x, -position.z'],
  credit: ['map/backdrop.js', 'credit.hidden = !snapshot || !opacity;', 'credit.hidden = !snapshot;'],
};
const paintFaults = {
  transparent: '#backdrop-credit{color:transparent!important;background:none!important}',
  identical: '#backdrop-credit{color:#262626!important;background:#262626!important}',
  faded: '#backdrop-credit{opacity:0.01}',
  ancestor: '.ov-foot{opacity:0.01}',
  cover: '.ov-foot-row::after{content:"";position:absolute;left:0;right:0;bottom:-60px;height:60px;background:#000}',
  partial: '.ov-foot-row::after{content:"";position:absolute;left:0;right:0;top:calc(100% + 18px);height:6px;background:#000}',
  second: '.ov-foot-row::after{content:"";position:absolute;left:40px;width:18px;top:calc(100% + 30px);height:6px;background:#000}',
};
let passed = 0;
function check(value, title, detail = '') {
  assert.ok(value, title + ' ' + JSON.stringify(detail));
  console.log('PASS', title);
  passed++;
}

async function makeStand(url) {
  async function api(path, body) {
    const response = await fetch(new URL('api/multi/' + path, url), {
      method: body ? 'POST' : 'GET', headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, 200, path + ' ' + JSON.stringify(data.refusal || data.error));
    return data;
  }
  const { sessionId, source, planStateRevision } = (await api('view')).view;
  const { builder } = await api('woodland/options');
  const created = await api('woodland/new', {
    choice: 'custom', confirmDiscardUnsaved: true, economyEnabled: false, fence: { sessionId, source, planStateRevision },
    builder: { ...builder.defaultRecipe, template: 'Rectangle', widthM: 40, depthM: 40, laneCount: 2,
      southWest: 0, southEast: 0, northEast: 0, northWest: 0, seed: 26, clearRacks: false,
      stockingStemsPerHectare: 500, startAgeYears: 10, edgeSeedTreeCount: 0 },
  });
  return created.view.sessionId;
}

const metadata = {
  geoAnchor: { lonDeg: -8, latDeg: 52, bearingDeg: 23, originKind: 'site-origin', localOriginXM: 0, localOriginZM: 0 },
  bounds: { minXM: -4, minZM: -4, maxXM: 44, maxZM: 44 },
  attribution: 'Synthetic image <test> & woodland',
};
const location = (data) => ({ name: 'location.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });

async function run(browser, url) {
  const session = await makeStand(url);
  const errors = [], vendor = [];
  let editsMade = 0;
  async function open() {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(25000);
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400) errors.push([r.status(), new URL(r.url()).pathname.split('/').pop()]); });
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.hostname !== '127.0.0.1') errors.push(u.protocol + u.hostname);
      if (u.pathname.includes('/maplibre/vendor/')) vendor.push(u.pathname.split('/').pop());
    });
    await page.exposeFunction('recordViolation', (directive) => errors.push(directive));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => window.recordViolation(e.effectiveDirective)));
    if (Object.hasOwn(paintFaults, mutation)) {
      await page.route('**/multi.css', async route => {
        const response = await route.fetch();
        editsMade++;
        await route.fulfill({ response, body: await response.text() + '\n' + paintFaults[mutation] });
      });
    } else if (mutation) {
      const [path, from, to] = edits[mutation];
      await page.route('**/multi/' + path, async (route) => {
        const response = await route.fetch();
        const text = await response.text();
        assert.ok(text.includes(from));
        editsMade++;
        await route.fulfill({ response, body: text.replace(from, to) });
      });
    }
    await page.goto(url + '?unlock=builder');
    return page;
  }
  const page = await open();
  const cdp = await page.context().newCDPSession(page);
  const el = (id) => page.locator('#' + id);
  const style = el('backdrop-style'), slider = el('backdrop-opacity'), note = el('backdrop-note'), credit = el('backdrop-credit');
  async function checkCredit(label) {
    const obstruction = await coveredCredit(credit);
    check(!obstruction, label + ' clear and click-through', obstruction);
    const paint = await paintedCredit(page, credit);
    check(!paint, label + ' painted and readable', paint);
  }
  const shot = async (label) => {
    if (!shots || mutation) return;
    mkdirSync(shots, { recursive: true });
    await page.screenshot({ path: join(shots, size + '-' + label + '.jpg'), quality: 68 });
  };
  const ready = () => page.waitForFunction(async () => {
    const { getActiveView25dDiagnostics } = await import('./multi/map/view25d/adapter.js');
    const d = getActiveView25dDiagnostics();
    const veil = document.querySelector('.view25d-veil');
    return d && !d.loading && d.camera && !d.camera.snap.animating && (!veil || Number(getComputedStyle(veil).opacity) < 0.01);
  });
  async function enter() {
    await page.waitForSelector('#intro-screen[open]');
    await page.waitForSelector('#opening-veil', { state: 'hidden' });
    await dismissIntroOpening(cdp);
    await closeStartMenuToWoodland(cdp);
    await ready();
  }
  const message = async (text) => {
    await page.waitForFunction((part) => {
      const node = document.getElementById('backdrop-note');
      return !node.hidden && node.textContent.includes(part);
    }, text);
    check(await note.isVisible(), 'note shown in Overlays – ' + text);
  };
  const choose = async (files) => {
    const event = page.waitForEvent('filechooser');
    await el('backdrop-load').press('Enter');
    await (await event).setFiles(files);
  };
  const panel = async (show) => {
    if (await el('overlays-panel').isVisible() !== show) await el('overlays-toggle').click();
  };
  const setOpacity = async (key) => {
    await panel(true);
    await slider.press(key);
  };

  // Four distinct corners and an off-centre magenta landmark at (12, 26) m. Positive Z goes up the image.
  const { png, jpeg } = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 480;
    const ctx = c.getContext('2d');
    for (const [i, colour] of ['#ff0000', '#00ffff', '#0000ff', '#ffff00'].entries()) {
      ctx.fillStyle = colour;
      ctx.fillRect(i % 2 * 240, Math.floor(i / 2) * 240, 240, 240);
    }
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(145, 165, 30, 30);
    const png = c.toDataURL().split(',')[1];
    // Exchange the east/west colours so reusing the old PNG would fail this check.
    for (const [i, colour] of ['#00ffff', '#ff0000', '#ffff00', '#0000ff'].entries()) {
      ctx.fillStyle = colour;
      ctx.fillRect(i % 2 * 240, Math.floor(i / 2) * 240, 240, 240);
    }
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(145, 165, 30, 30);
    return { png, jpeg: c.toDataURL('image/jpeg', 0.96).split(',')[1] };
  });
  const image = { name: 'map.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') };
  const pair = [image, location(metadata)];
  const encoded = Buffer.from(jpeg, 'base64');
  assert.equal(encoded.readUInt16BE(), 0xffd8);
  // EXIF IFD0 orientation 6 (rotate 90° clockwise). Bounds describe stored pixels.
  const exif = Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000', 'hex');
  const photo = { name: 'photo.jpeg', mimeType: 'image/jpeg',
    buffer: Buffer.concat([encoded.subarray(0, 2), exif, encoded.subarray(2)]) };
  const angles = [{ polarDeg: 9, azimuthDeg: 0, zoom: 1.4 }, { polarDeg: 42, azimuthDeg: 112, zoom: 1.7 }];
  const pixels = (angle) => page.evaluate(async (pose) => {
    const d = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics();
    d.frameWorldPoint(20, 0, 20, pose);
    const points = [];
    for (const [x, z] of [[9, 31], [31, 31], [9, 9], [31, 9], [12, 26]]) {
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const step = x === 12 ? 0.35 : 1.2;
        points.push(d.projectWorldToClient(x + i * step, 0, z + j * step));
      }
    }
    return d.readCanvasPixels(points);
  }, angle);
  const matches = (rgb, group) => {
    if (!rgb) return false;
    const channels = [[1,0,0], [0,1,1], [0,0,1], [1,1,0], [1,0,1]][group];
    return channels.every((high, i) => high ? rgb[i] > 65 : rgb[i] < 28);
  };
  try {
    await enter();
    await panel(true);
    check(await style.inputValue() === 'clean' && await slider.inputValue() === '65', 'Clean Woodland and 65% default');
    check(!vendor.length && !(await credit.isVisible()), 'no vendor requests or credit on Clean Woodland', vendor);
    check(await page.evaluate(() => {
      const box = document.getElementById('overlays-panel').getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth;
    }), 'controls fit ' + size);
    await style.press('End');
    check(await style.inputValue() === 'satellite', 'keyboard can select Satellite');
    await message('No map location');
    await choose([location(metadata)]);
    await message('No imagery loaded');
    await choose([image]);
    await message('No location file');
    check(!vendor.length, 'incomplete data never starts MapLibre');
    const clean = [];
    for (const angle of angles) clean.push(await pixels(angle));
    await style.selectOption('clean');
    await choose(pair);
    await message('Imagery ready');
    check(!vendor.length, 'valid image stays local on Clean Woodland');
    await style.selectOption('satellite');
    await credit.waitFor();
    check(await credit.textContent() === metadata.attribution && !await credit.locator('*').count(), 'attribution is literal text');
    check(['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl-loader.mjs', 'maplibre-gl.css'].every((f) => vendor.includes(f)),
      'local loader, module, worker and stylesheet requested', vendor);
    check(await page.locator('.backdrop-stage').count() === 0, 'temporary map removed after capture');
    await shot('controls');
    const mid = await pixels(angles[0]);
    await setOpacity('End');
    check(await slider.inputValue() === '100' && await credit.isVisible(), '100% with attribution');
    await panel(false);
    const full = [];
    for (const [i, angle] of angles.entries()) {
      const rows = await pixels(angle);
      full.push(rows);
      const counts = Array.from({ length: 5 }, (_, k) => rows.slice(k * 25, k * 25 + 25).filter((rgb) => matches(rgb, k)).length);
      console.log('placement', i, counts);
      check(counts.every((n) => n >= 3), 'four correct quadrants and landmark at (12, 26) m at angle ' + i, counts);
      check(rows.filter((v, j) => matches(v, Math.floor(j / 25)) && !matches(clean[i][j], Math.floor(j / 25))).length >= 25,
        'ground pixels changed from clean at angle ' + i);
      if (i === 1) await shot('ground');
    }
    check(full[0].filter((v, j) => v && mid[j] && clean[0][j] && v[0] > mid[j][0] + 8 && mid[j][0] > clean[0][j][0] + 8).length >= 8,
      '65% blends ground between clean and full colour');
    await setOpacity('Home');
    check(await slider.inputValue() === '0' && !(await credit.isVisible()), '0% hides attribution');
    for (const [i, angle] of angles.entries()) {
      const zero = await pixels(angle);
      const same = zero.filter((v, j) => v && clean[i][j] && v.every((n, k) => Math.abs(n - clean[i][j][k]) <= 2)).length;
      check(same >= 115, '0% restores clean ground at angle ' + i, same);
    }
    await setOpacity('End');
    await choose([{ ...image, buffer: image.buffer.subarray(0, 28) }, location(metadata)]);
    await message('image could not be read');
    await choose([image, location({ ...metadata, geoAnchor: null })]);
    await message('Check the location file');
    check(await credit.isVisible() && (await pixels(angles[0])).filter((v) => matches(v, 0)).length >= 3, 'bad replacements keep the old image');
    // Probe the browser decoder directly as well as the actual files passed to it by the page.
    for (const [kind, tag] of [['eXIf', 3], ['eXIf', 6], ['tEXt', 6], ['zTXt', 6], ['iTXt', 6]]) {
      const probe = await page.evaluate(async (data) => {
        const { checkImage } = await import('./multi/map/backdrop.js');
        const original = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/png' });
        async function corners(source) {
          const bitmap = await createImageBitmap(source);
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 2;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(bitmap, 0, 0, 2, 2);
          bitmap.close();
          return [...ctx.getImageData(0, 0, 2, 2).data];
        }
        return { native: await corners(original), local: await corners((await checkImage(original, 4096)).source) };
      }, taggedPng(image.buffer, kind, tag).toString('base64'));
      console.log('PNG native RGBA', kind, tag, probe.native.join(','));
      check(probe.local.join(',') === '255,0,0,255,0,255,255,255,0,0,255,255,255,255,0,255',
        'decoded PNG keeps stored corners with ' + kind + ' orientation ' + tag, probe);
    }
    let orientation = 3;
    for (const attribution of ['Contains Ordnance Survey data © Crown copyright and database right 2026', 'W'.repeat(120)]) {
      await panel(true);
      await choose([{ ...image, buffer: taggedPng(image.buffer, 'eXIf', orientation) }, location({ ...metadata, attribution })]);
      await page.waitForFunction((text) => document.getElementById('backdrop-credit').textContent === text, attribution);
      const tagged = await pixels(angles[0]);
      const counts = [0, 1, 2, 3, 4].map((k) =>
        tagged.slice(k * 25, k * 25 + 25).filter((rgb) => matches(rgb, k)).length);
      check(counts.every((n) => n >= 3), 'PNG ground placement and landmark with eXIf orientation ' + orientation, counts);
      orientation = 6;
      const inspector = el('inspector-toggle');
      const original = await inspector.getAttribute('aria-expanded');
      for (const side of ['true', 'false']) {
        if (await inspector.getAttribute('aria-expanded') !== side) await inspector.click();
        for (const overlays of [true, false]) {
          await panel(overlays);
          await ready();
          assert.equal(await inspector.getAttribute('aria-expanded'), side);
          assert.equal(await el('overlays-panel').isVisible(), overlays);
          await checkCredit(`${attribution.length} character credit, inspector ${side}, overlays ${overlays}`);
        }
      }
      if (await inspector.getAttribute('aria-expanded') !== original) await inspector.click();
      await panel(true);
    }
    const photoCredit = 'Synthetic JPEG with rotation tag';
    await choose([photo, location({ ...metadata, attribution: photoCredit })]);
    await page.waitForFunction((text) => document.getElementById('backdrop-credit').textContent === text, photoCredit);
    await ready();
    await checkCredit('JPEG credit');
    const photoRows = await pixels(angles[0]);
    const photoCounts = [1, 0, 3, 2, 4].map((group, k) =>
      photoRows.slice(k * 25, k * 25 + 25).filter((rgb) => matches(rgb, group)).length);
    console.log('JPEG placement', photoCounts);
    check(photoCounts.every((n) => n >= 3), 'JPEG stored orientation and landmark at (12, 26) m despite EXIF', photoCounts);
    await panel(false);
    const tree = await findVisibleStandTree(cdp);
    check(tree, 'pickable tree under pointer');
    await page.mouse.click(tree.x, tree.y);
    await page.waitForFunction(async (id) => (await import('./multi/store.js')).selectedId() === id, tree.treeId);
    check(await credit.isVisible(), 'real tree click with imagery on');
    await el('crop-button').click();
    await page.waitForFunction(async (id) => {
      const store = await import('./multi/store.js');
      return !store.state.busy && store.currentArea().cropTreeIds.includes(id);
    }, tree.treeId);
    check(await credit.isVisible(), 'Crop Tree mark applied with the image on');
    await el('map-key-toggle').click();
    check(await el('map-key-panel').isVisible(), 'Map Key opens over the live stand');
    await el('map-key-toggle').click();
    await panel(true);
    const moisture = el('overlay-moisture');
    const before = await moisture.getAttribute('aria-pressed');
    await moisture.click();
    check(await moisture.getAttribute('aria-pressed') !== before && await credit.isVisible(), 'ground overlay changes independently');
    await moisture.click();
    await ready();
    const textures = () => page.evaluate(async () => (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics().memory.textures);
    const withImage = await textures();
    await style.selectOption('clean');
    check(!(await credit.isVisible()), 'Clean Woodland hides credit');
    check(await textures() === withImage - 1, 'Clean Woodland releases the ground texture');
    await page.evaluate(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      window.restoreContext = () => { HTMLCanvasElement.prototype.getContext = get; };
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.startsWith('webgl') && !this.isConnected ? null : get.call(this, type, ...args);
      };
    });
    await style.selectOption('satellite');
    await message('display could not start');
    await page.evaluate(() => window.restoreContext());
    check(await page.evaluate(async () => (await import('./multi/store.js')).selectedId()) === tree.treeId, 'display failure keeps tree selection');
    await style.selectOption('clean');
    await style.selectOption('satellite');
    await credit.waitFor();
    await setOpacity('ArrowLeft');
    check(await slider.inputValue() === '99', 'slider keyboard steps');
    await panel(false);
    const neighbour = page.locator('.minimap-lane.neighbour').first();
    const rack = await neighbour.getAttribute('data-minimap-lane');
    await neighbour.press('Enter');
    await page.waitForFunction(async (id) => (await import('./multi/store.js')).state.areaId === id, rack);
    check(await credit.isVisible(), 'minimap rack change keeps the same woodland image');
    await page.click('#menu-open');
    await page.click('#woodland-open');
    await page.selectOption('#demo1-terrain', 'RollingHills');
    await page.click('#demo1-create');
    await page.waitForFunction(() => !document.getElementById('demo1-unsaved').hidden || !document.getElementById('demo1-builder').open);
    if (await el('demo1-unsaved').isVisible()) await el('demo1-replace').click();
    await page.waitForFunction(async (old) => {
      const { state } = await import('./multi/store.js');
      return !state.busy && state.view.sessionId !== old && state.view.terrain?.preset === 'RollingHills';
    }, session);
    await ready();
    await panel(true);
    await message('No map location');
    check(!await credit.isVisible(), 'different woodland drops imagery');
    await style.selectOption('clean');
    // Hold a real File read across a style change.
    await page.evaluate(() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = async function () {
        delete File.prototype.arrayBuffer;
        await new Promise((resolve) => { window.finishRead = resolve; });
        return read.call(this);
      };
    });
    const slowCredit = 'Loaded across style change';
    await choose([image, location({ ...metadata, attribution: slowCredit })]);
    await page.waitForFunction(() => window.finishRead);
    await style.selectOption('satellite');
    check(!/No map location/.test(await note.textContent()), 'no missing location warning during a file read');
    await page.evaluate(() => window.finishRead());
    await page.waitForFunction((text) => document.getElementById('backdrop-credit').textContent === text, slowCredit);
    check(await credit.isVisible(), 'style change during a file read keeps the new pair');
    await panel(false);
    await el('view25d-contours').press('Enter');
    check(await page.evaluate(async () => (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics().contours.drawnInScene),
      'rolling terrain contours remain live');
    await shot('terrain');
    const onHill = await page.evaluate(async () => {
      const d = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics();
      const { state } = await import('./multi/store.js');
      const { createTerrainGridSampler } = await import('./multi/map/view25d/terrain.js');
      const surface = createTerrainGridSampler(state.view.terrain);
      const points = [];
      for (let x = 4; x < 36; x += 2) for (let z = 4; z < 36; z += 2) {
        points.push(d.projectWorldToClient(x, surface.sampleY(x, z), z));
      }
      return d.readCanvasPixels(points);
    });
    check(onHill.filter((v, i) => matches(v, (i % 16 < 8 ? 2 : 0) + (i >= 128 ? 1 : 0))).length > 8,
      'the same image follows the engine terrain');
    await page.evaluate(() => {
      const gl = document.querySelector('#view25d-host canvas').getContext('webgl2');
      gl.getExtension('WEBGL_lose_context').loseContext();
    });
    await el('view25d-notice').waitFor();
    check(!await credit.isVisible(), 'stand context loss removes credit');
    await panel(true);
    await style.selectOption('clean');
    await style.selectOption('satellite');
    check(!await credit.isVisible() && !await page.locator('.backdrop-stage').count() &&
      !/Preparing/.test(await note.textContent()), 'style changes cannot restart a lost stand');
    await page.reload();
    await enter();
    await panel(true);
    check(await style.inputValue() === 'satellite' && await slider.inputValue() === '99' && !await credit.isVisible(), 'reload remembers only style and opacity');
    await message('No map location');
    await page.route('**/maplibre-gl-worker.mjs', (route) => route.fulfill({ contentType: 'text/javascript', body: '/* silent worker */' }));
    await choose(pair);
    await message('display could not start');
    check(!await credit.isVisible() && !await page.locator('.backdrop-stage').count(), 'silent worker falls back and releases the map');
    const fresh = await open();
    check(await fresh.inputValue('#backdrop-style') === 'clean' && await fresh.inputValue('#backdrop-opacity') === '65', 'new browser session starts clean');
    await fresh.waitForSelector('#opening-veil', { state: 'hidden' });
    const newSession = await fresh.context().newCDPSession(fresh);
    await dismissIntroOpening(newSession);
    await closeStartMenuToWoodland(newSession);
    await fresh.route('**/maplibre-gl-loader.mjs', (route) => route.fulfill({ contentType: 'text/javascript', body: '/* no module */' }));
    await fresh.click('#overlays-toggle');
    await fresh.selectOption('#backdrop-style', 'satellite');
    await fresh.setInputFiles('#backdrop-files', pair);
    await fresh.waitForFunction(() => document.getElementById('backdrop-note').textContent.includes('display could not start'));
    check(!await fresh.isVisible('#backdrop-credit'), 'module failure stays clean with a note');
    await fresh.close();
    check(!errors.length, 'zero console, page, CSP, HTTP or external request errors', errors);
    if (mutation) assert.fail('Mutation survived: ' + mutation + ' edits=' + editsMade);
  } catch (error) {
    console.error('note', await note.textContent(), 'errors', errors, 'mutations', editsMade);
    await shot('failure');
    throw error;
  }
}
const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
try {
  await withFreshServer(({ url }) => run(browser, url), { label: 'backdrop' });
  console.log('PASS', size, passed, 'checks');
} finally { await browser.close(); }
