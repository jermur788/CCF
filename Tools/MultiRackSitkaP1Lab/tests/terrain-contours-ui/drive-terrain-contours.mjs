// Custom woodland terrain and contours in the /multi 2.5D map (2026-12-23).
//
// Real parts: a fresh sitkap1-ui server per screen size (tests/shared/chromium-boot.mjs withFreshServer), the /multi page in
// headless Chromium over the DevTools protocol, real mouse clicks on the Starting Menu, the Woodland Builder, the 2.5D canvas,
// the Contours and Overhead buttons, the inspector, the Work Plan and the Saves dialog, and real key presses on the map.
// Only the terrain <select> is set with its value plus the input/change events a real choice fires (a headless native
// dropdown cannot be opened with the mouse). The engine is the only source of every height, line and label checked here.
//
// Checks are soft: a failed check is recorded and the run continues, and the run fails at the end (exit code 1).
//
// Mutation self-test: TERRAIN_MUTATE=<name> breaks one thing in the served page, from this driver only, and the matching
// checks must then FAIL. Names: no-contours (the contour group is never added to the scene), empty-group (the group is in
// the scene but holds nothing), no-lines (the line ribbons are never added), no-labels (the label sprites are never added),
// flat-ground (the renderer ignores the engine terrain), sunk-ground (the drawn floor is lowered 0.5 m under the trees),
// toggle-moves-camera (the Contours button also reframes the camera), no-selector (the Woodland Builder hides the ground
// shape choice), pick-through-hills (the ground no longer hides trees behind a rise), no-declutter (contour labels are
// never hidden for overlap), badges-ignored (contour labels do not give way to the rack badges).
//
// Run from the lab after the UI build (Debug or Release):
//   dotnet build src/Ui/SitkaP1.Ui.csproj
//   CHROMIUM=/usr/bin/chromium-browser DOTNET=<dotnet> TMPDIR=/tmp node tests/terrain-contours-ui/drive-terrain-contours.mjs \
//     [--out <dir>] [--sizes 1920x1080,1280x720]
// Linux only. Chromium needs a short TMPDIR for its sockets.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
const OUT = opt('out', '/tmp/ccf-terrain-contours-verify');
const SIZES = opt('sizes', '1920x1080,1280x720').split(',').map((s) => s.split('x').map(Number));
const MUTATE = process.env.TERRAIN_MUTATE || '';
// TERRAIN_VERBOSE=1 also prints the measured detail of passing checks (evidence for the handoff).
const VERBOSE = process.env.TERRAIN_VERBOSE === '1';
const PROTECTED_PORTS = ['34567', '33767', '43649', '46593'];
const HILLY = 'RollingHills';
const SLOT = 'terrain-hilly';
mkdirSync(OUT, { recursive: true });

// Source patches for the mutation self-test: [served module, exact text, replacement].
const MUTATIONS = {
  'no-contours': ['map/view25d/geometry.js', 'rootGroup.add(terrainContours.group);', 'void 0;'],
  'empty-group': ['map/view25d/geometry.js', 'rootGroup.add(terrainContours.group);', 'rootGroup.add(terrainContours.group); terrainContours.group.clear();'],
  'no-lines': ['map/view25d/terrain.js', 'group.add(mesh);', 'void mesh;'],
  'no-labels': ['map/view25d/terrain.js', 'group.add(made.sprite);', 'void made;'],
  'sunk-ground': ['map/view25d/geometry.js', [['rootGroup.add(groundMesh);', 'groundMesh.position.y -= 0.5; rootGroup.add(groundMesh);'],
    ['rootGroup.add(skinMesh);', 'skinMesh.position.y -= 0.5; rootGroup.add(skinMesh);']]],
  'no-declutter': ['map/view25d/terrain.js', 'placed.some((p) => clash(rc, p, margin))', 'false'],
  'badges-ignored': ['map/view25d/geometry.js', 'terrainContours.placeLabels(view, badges);', 'terrainContours.placeLabels(view, []);'],
  'flat-ground': ['map/view25d/geometry.js', 'const terrain = terrainOfFrame(frame);', 'const terrain = null;'],
  'toggle-moves-camera': ['map/view25d/adapter.js', 'contoursShown = Boolean(shown);', 'contoursShown = Boolean(shown); frameBounds(currentBuild.bounds, true);'],
  'no-selector': ['dialogs/woodland.js', 'row.hidden = presets.length === 0;', 'row.hidden = true;'],
  'pick-through-hills': ['map/view25d/adapter.js', 'ground[0].distance < hit.distance - TERRAIN_PICK_OCCLUSION_M', 'false'],
};
if (MUTATE && !MUTATIONS[MUTATE]) throw new Error('unknown TERRAIN_MUTATE ' + MUTATE);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passes = 0;
const failures = [];
let label = '';
function check(ok, title, detail) {
  if (ok) { passes++; console.log(`PASS [${label}] ${title}${VERBOSE && detail !== undefined ? ' — ' + JSON.stringify(detail).slice(0, 600) : ''}`); }
  else { failures.push(`[${label}] ${title}`); console.log(`FAIL [${label}] ${title}${detail === undefined ? '' : ' — ' + JSON.stringify(detail).slice(0, 600)}`); }
  return Boolean(ok);
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.listeners = []; }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', () => reject(new Error('websocket failed')), { once: true }); });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const m = JSON.parse(event.data);
      if (m.id && cdp.pending.has(m.id)) {
        const { resolve, reject } = cdp.pending.get(m.id);
        cdp.pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
      } else if (m.method) for (const l of cdp.listeners) l(m);
    });
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  on(fn) { this.listeners.push(fn); }
  close() { try { this.ws.close(); } catch { /* closed */ } }
}

async function freePort() {
  const net = await import('node:net');
  for (;;) {
    const port = await new Promise((resolve) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
    if (!PROTECTED_PORTS.includes(String(port))) return port;
  }
}

async function launchChromium(width, height) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-terrain-chromium-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(defaultChromiumExecutable(), [...chromiumLaunchArgs(width, height), '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await sleep(100);
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ }
  }
  if (!target) { child.kill('SIGKILL'); throw new Error('Chromium exposed no page target'); }
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  const stop = async () => {
    cdp.close();
    child.kill('SIGTERM');
    await new Promise((r) => { const t = setTimeout(() => { child.kill('SIGKILL'); r(); }, 5000); child.once('exit', () => { clearTimeout(t); r(); }); });
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Chromium's last writes */ }
  };
  return { cdp, stop };
}

const STORE = "(await import(new URL('multi/store.js', location.href)))";
const DIAG = "(await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics()";

async function runSize(width, height) {
  label = `${width}x${height}`;
  await withFreshServer(async ({ baseUrl, url }) => {
    if (PROTECTED_PORTS.includes(new URL(baseUrl).port)) throw new Error('server took a protected port');
    const origin = new URL(baseUrl).origin;
    const api = async (path, body) => {
      const r = await fetch(baseUrl + 'api/multi/' + path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(body) });
      return { status: r.status, json: await r.json() };
    };
    const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });

    // Flat Scenario 1 stand, made through the server before the page opens (the Starting Menu then offers Back to the woodland).
    const startView = (await api('view')).json.view;
    const s1 = await api('woodland/new', { fence: fenceOf(startView), confirmDiscardUnsaved: true, choice: 'scenario-1-replica', economyEnabled: false });
    if (s1.status !== 200) throw new Error('scenario-1-replica refused: ' + JSON.stringify(s1.json.refusal));

    const { cdp, stop } = await launchChromium(width, height);
    const errors = [];
    try {
      await cdp.send('Runtime.enable');
      await cdp.send('Log.enable');
      await cdp.send('Page.enable');
      await cdp.send('Network.enable');
      cdp.on((m) => {
        if (m.method === 'Runtime.exceptionThrown') errors.push('exception ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
        if (m.method === 'Runtime.consoleAPICalled') {
          const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
          if (m.params.type === 'error' || /WebGL|GL_INVALID|CONTEXT_LOST/i.test(text)) errors.push('console ' + m.params.type + ' ' + text);
        }
        if (m.method === 'Log.entryAdded' && (m.params.entry.level === 'error' || /Content Security Policy|WebGL/i.test(m.params.entry.text))) {
          errors.push('log ' + m.params.entry.source + ' ' + m.params.entry.text);
        }
        if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) errors.push('http ' + m.params.response.status + ' ' + m.params.response.url.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
      });
      if (MUTATE) {
        const [mod, from, to] = MUTATIONS[MUTATE];
        const pairs = Array.isArray(from) ? from : [[from, to]];
        await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/multi/' + mod + '*', requestStage: 'Response' }] });
        cdp.on(async (m) => {
          if (m.method !== 'Fetch.requestPaused') return;
          const body = await cdp.send('Fetch.getResponseBody', { requestId: m.params.requestId });
          const text = body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body;
          let patched = text;
          for (const [a, b] of pairs) {
            console.log(patched.includes(a) ? 'MUTATION applied to ' + mod : 'MUTATION TEXT NOT FOUND in ' + mod);
            patched = patched.replace(a, b);
          }
          await cdp.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200,
            responseHeaders: m.params.responseHeaders.filter((h) => !/content-length|etag/i.test(h.name)),
            body: Buffer.from(patched, 'utf8').toString('base64') });
        });
        console.log(`MUTATION ${MUTATE} active`);
      }
      const evaluate = async (expression) => {
        const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (r.exceptionDetails) throw new Error('page error: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
        return r.result.value;
      };
      const js = (body) => evaluate(`(async () => { const s = ${STORE}; const st = s.state; const d = ${DIAG}; ${body} })()`);
      const waitFor = async (body, what, timeoutMs = 60000) => {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
          if (await js(body).catch(() => false)) return true;
          await sleep(150);
        }
        check(false, 'waited for ' + what);
        return false;
      };
      const mouse = async (x, y, button = 'left') => {
        const base = { x, y, button, clickCount: 1, pointerType: 'mouse' };
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse' });
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: button === 'left' ? 1 : 2 });
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
      };
      const click = async (selector) => {
        const box = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'nearest' });
          const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; })()`);
        if (!box) { check(false, 'clickable ' + selector); return false; }
        await mouse(box.x, box.y);
        return true;
      };
      const key = async (k) => {
        await evaluate("document.getElementById('view25d-host').focus()");
        const code = k.length === 1 ? 'Key' + k.toUpperCase() : k;
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text: k.length === 1 ? k : undefined });
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code });
      };
      const shot = async (name) => {
        const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(OUT, `${width}x${height}-${name}.png`), Buffer.from(r.data, 'base64'));
      };
      // Idle: no request out, the 2.5D view built, its camera still and its loading veil lifted (the veil takes the pointer).
      const idle = (what) => waitFor(`const veil = document.querySelector('.view25d-veil');
        return !st.busy && !st.batch && d && !d.loading && d.camera && !d.camera.snap.animating && (!veil || veil.classList.contains('is-ready'));`, what || 'idle map');
      // The veil fades out over a short transition after it lifts; screenshots wait for that too.
      const settle = async (what) => { await idle(what); await sleep(900); await idle(what); };
      // A real click on a tree of the active rack that the 2.5D hit test names (unobstructed point, via projectWorldToClient).
      const clickTree = async (predicate, wantOccludedBase = false) => {
        const target = await js(`
          const view = st.view; const canvas = document.querySelector('#view25d-host canvas');
          const area = view.areas.find((a) => a.areaId === st.areaId);
          const pred = (t) => Boolean(${predicate});
          const offsets = [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]];
          for (const t of area.trees.filter(pred)) {
            // Partly behind a slope: the trunk base projects onto ground that is nearer than the tree (the hit test names no tree there).
            if (${wantOccludedBase}) {
              const b = d.projectWorldToClient(t.xm, (t.elevationM || 0) + 0.3, t.zm);
              if (!b || document.elementFromPoint(b.clientX, b.clientY) !== canvas) continue;
              // Hidden: the pointer ray there meets the ground clearly before it reaches the trunk base.
              const hb = d.hitTestClientPoint(b.clientX, b.clientY);
              if (!hb || hb.hitKind !== 'ground') continue;
              const cam = d.camera.position;
              const dist = (x, y, z) => Math.hypot(x - cam[0], y - cam[1], z - cam[2]);
              if (!(dist(hb.xM, hb.elevationM, -hb.zM) < dist(t.xm, (t.elevationM || 0) + 0.3, -t.zm) - 0.5)) continue;
            }
            for (const f of [0.75, 0.6, 0.88, 0.45]) {
              const p = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * f, t.zm);
              if (!p) continue;
              for (const [dx, dy] of offsets) {
                const x = p.clientX + dx, y = p.clientY + dy;
                if (document.elementFromPoint(x, y) !== canvas) continue;
                const hit = d.hitTestClientPoint(x, y);
                if (hit && hit.hitKind === 'tree' && hit.treeId === t.treeId) return { treeId: t.treeId, x, y, elevationM: t.elevationM || 0, pickElevationM: hit.elevationM };
              }
            }
          }
          const why = { areaId: st.areaId, area: Boolean(area), candidates: area ? area.trees.filter(pred).length : 0, mapMode: st.mapMode };
          if (area) { const t = area.trees.filter(pred)[0]; if (t) { const p = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * 0.75, t.zm);
            const el = p ? document.elementFromPoint(p.clientX, p.clientY) : null; why.first = { p, el: el && (el.id || el.className || el.tagName), hit: p ? d.hitTestClientPoint(p.clientX, p.clientY) : null }; } }
          return { none: why };`);
        if (target && target.none) { console.log('clickTree found no tree: ' + JSON.stringify(target.none)); return null; }
        if (!target) return null;
        await mouse(target.x, target.y);
        await waitFor(`return s.selectedId() === ${JSON.stringify(target.treeId)} && !st.busy;`, 'selection of ' + target.treeId, 20000);
        return target;
      };
      const contoursState = () => js(`const b = document.getElementById('view25d-contours');
        return { hidden: b.hidden, disabled: b.disabled, pressed: b.getAttribute('aria-pressed'), title: b.title, ...d.contours,
          camera: { position: d.camera.position, target: d.camera.target }, selected: s.selectedId(), areaId: st.areaId,
          drafts: s.draftOf(st.areaId).join(','), meshes: (d.meshes || []).map((m) => m.name).filter((n) => /terrain/.test(n)) };`);
      // The contour layer as drawn right now (live scene objects, not build-time counts): drawable line meshes, drawn
      // textured label sprites and their measured screen rectangles.
      const liveLayer = () => js('return d.contours.live;');
      const layerDrawn = (lv) => Boolean(lv && lv.inScene && lv.drawableLines >= 2 && lv.drawableTriangles > 200 && lv.drawnLabels >= 1 &&
        lv.lines.length >= 2 && lv.labels.length >= 1 && lv.labels.every((l) => l.textured));
      const layerSummary = (lv) => lv && { inScene: lv.inScene, lines: lv.lines.length, drawableLines: lv.drawableLines, triangles: lv.drawableTriangles,
        labels: lv.labels.length, drawnLabels: lv.drawnLabels };
      // Rendered pixels: the canvas with Contours OFF then ON, each read straight after its synchronous redraw (the renderer
      // keeps its drawing buffer). Leaves Contours ON. changed = pixels that differ clearly between the two frames.
      const pixelDiff = () => js(`const canvas = document.querySelector('#view25d-host canvas'); const btn = document.getElementById('view25d-contours');
        const grab = () => { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const x = c.getContext('2d');
          x.drawImage(canvas, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
        if (btn.getAttribute('aria-pressed') !== 'true') return { error: 'contours not on' };
        btn.click(); const off = grab(); btn.click(); const on = grab();
        let changed = 0, lit = 0;
        for (let i = 0; i < on.length; i += 4) {
          if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 30) changed++;
          if (on[i] + on[i + 1] + on[i + 2] > 0) lit++;
        }
        return { changed, lit, total: on.length / 4, pressed: btn.getAttribute('aria-pressed') };`);
      const pixelsShowContours = (px) => Boolean(px && !px.error && px.pressed === 'true' && px.lit > px.total * 0.5 && px.changed >= 200);
      // Screen layout of the drawn contour labels against each other and the badges shown this frame (rack distance ruler,
      // tree marks): every overlap of real rectangles, and the labels that collision placement hid.
      const labelLayout = () => js(`const lv = d.contours.live; const items = (d.overlay && d.overlay.items) || [];
        const badges = items.filter((it) => it.visible && it.rect).map((it) => ({ kind: it.kind, tile: it.tile, rect: it.rect }));
        const over = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
        const labels = lv ? lv.labelRects : [];
        const labelPairs = [], badgeHits = [];
        for (let i = 0; i < labels.length; i++) {
          for (let j = i + 1; j < labels.length; j++) if (over(labels[i].rect, labels[j].rect)) labelPairs.push([labels[i].text, labels[j].text]);
          for (const b of badges) if (over(labels[i].rect, b.rect)) badgeHits.push([labels[i].text, b.tile]);
        }
        const [vw, vh] = lv ? lv.viewportPx : [0, 0];
        const outside = labels.filter((l) => l.rect[0] < 0 || l.rect[1] < 0 || l.rect[2] > vw || l.rect[3] > vh).length;
        const placement = d.contours.labelPlacement;
        return { drawn: labels.length, labelPairs, badgeHits, outside, badges: badges.length, rulers: badges.filter((b) => b.kind === 'ruler').length,
          hiddenForOverlap: placement ? placement.overlap : null, shownTexts: labels.map((l) => l.text + '@' + l.rect.slice(0, 2).join(',')) };`);
      const pose = async (x, y, z, opts) => { await js(`d.frameWorldPoint(${x}, ${y}, ${z}, ${JSON.stringify(opts)}); return true;`); await settle('camera pose'); };

      // ---- open the page --------------------------------------------------------------------------------------------------
      await seedTutorialOpeningNone(cdp);
      await cdp.send('Page.navigate', { url: url + '?unlock=builder' });
      await dismissIntroOpening(cdp);
      await closeStartMenuToWoodland(cdp);
      await waitFor("return Boolean(document.querySelector('#view25d-host canvas')) && d && !d.loading;", '2.5D view');
      await settle('Scenario 1 stand');

      // ---- 1. flat Scenario 1: no terrain, no contours, controls as before ------------------------------------------------
      let c = await contoursState();
      const s1Terrain = await js('return { view: "terrain" in st.view, recipe: st.recipe && "terrain" in st.recipe };');
      check(!s1Terrain.view && !s1Terrain.recipe, 'S1: the engine sends no terrain for flat ground', s1Terrain);
      check(c.available === false && c.terrain && c.terrain.present === false && c.meshes.length === 0, 'S1: no contour layer is built', c);
      check(c.hidden === true && c.disabled === true && c.title === 'Flat ground — no contours to display', 'S1: Contours button hidden and disabled with the flat-ground title', c);
      const tools = await evaluate(`[...document.querySelectorAll('#view25d-tools > *')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).map((e) => e.id)`);
      check(JSON.stringify(tools) === JSON.stringify(['active-rack', 'view25d-crown-opacity', 'view25d-overhead']), 'S1: display controls are exactly the existing ones', tools);
      const s1Pick = await clickTree('t.isLiving');
      check(s1Pick && Math.abs(s1Pick.pickElevationM) < 1e-9, 'S1: a real click selects a tree on flat ground', s1Pick);

      // ---- 2. hilly woodland through the Woodland Builder ------------------------------------------------------------------
      const createInBuilder = async (terrainValue) => {
        await click('#menu-open');
        await waitFor("return !document.getElementById('start-menu').hidden;", 'Starting Menu');
        await click('#woodland-open');
        await waitFor("return document.getElementById('demo1-builder').open && !document.getElementById('demo1-body').hidden;", 'Woodland Builder');
        await waitFor("return document.getElementById('demo1-terrain').options.length > 0;", 'ground shape choices', 15000);
        const row = await evaluate(`(() => { const r = document.getElementById('demo1-terrain-row'); const s = document.getElementById('demo1-terrain');
          return { shown: !r.hidden && r.getBoundingClientRect().height > 0, value: s.value, options: [...s.options].map((o) => o.textContent),
            note: document.getElementById('demo1-terrain-note').textContent }; })()`);
        check(row.shown && row.options[0] === 'Flat ground' && row.options.includes('Rolling hills'), 'builder: ground shape choice shows plain-English names, Flat ground first', row);
        check(/Made-up gameplay ground shapes/.test(row.note) && /only how the ground looks/.test(row.note), 'builder: the note says the shapes are made up and change only the look', row.note);
        await evaluate(`(() => { const s = document.getElementById('demo1-terrain'); s.value = ${JSON.stringify(terrainValue)};
          s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
        await waitFor("return !document.getElementById('demo1-create').disabled;", 'Create Woodland enabled', 30000);
        await click('#demo1-create');
        await sleep(300);
        if (await evaluate("!document.getElementById('demo1-unsaved').hidden")) await click('#demo1-replace');
        await waitFor("return !document.getElementById('demo1-builder').open && !st.busy;", 'builder closed', 60000);
        await settle('new woodland');
      };
      await createInBuilder(HILLY);
      const hilly = await js('return { terrain: st.view.terrain || null, recipe: st.recipe ? st.recipe.terrain : null, frame: d.contours.terrain };');
      check(hilly.terrain && hilly.terrain.preset === HILLY && hilly.recipe === HILLY, 'hilly: the engine sends the Rolling hills terrain', { preset: hilly.terrain && hilly.terrain.preset, recipe: hilly.recipe });
      const savedTerrain = JSON.stringify(hilly.terrain);
      c = await contoursState();
      check(c.available && c.drawnInScene === true && c.hidden === false && c.disabled === false && c.pressed === 'true', 'hilly: contours drawn and the Contours button is on', c);
      const liveAngled = await liveLayer();
      check(layerDrawn(liveAngled), 'hilly: live line meshes with drawable geometry and textured label sprites are drawn (angled)', layerSummary(liveAngled));
      const pxAngled = await pixelDiff();
      check(pixelsShowContours(pxAngled), 'hilly: the rendered frame changes where contours are drawn (angled, Contours OFF vs ON)', pxAngled);
      const ct = c.terrain && c.terrain.contours;
      check(ct && ct.minorLines + ct.majorLines > 0 && ct.labels.length > 0 && ct.contourIntervalM === hilly.terrain.contourIntervalM, 'hilly: engine contour lines and labels are drawn', ct && { minor: ct.minorLines, major: ct.majorLines, labels: ct.labels.length });
      check(ct && ct.labels.every((l) => hilly.terrain.labels.some((e) => e.text === l.text && e.xm === l.xM && e.zm === l.zM)), 'hilly: every drawn label is an engine label at its engine position');
      check(c.terrain && c.terrain.stemBaseChecked > 0 && c.terrain.stemBaseMaxGapM <= 0.005, 'hilly: build-time trunk seating report (worst gap <= 5 mm)', c.terrain && { gap: c.terrain.stemBaseMaxGapM, n: c.terrain.stemBaseChecked });
      // Live seating: drawn trunk instances against the drawn floor straight below them, and against the engine height of
      // the tree they draw. Precomputed reports above cannot see a floor that is drawn somewhere else.
      const seat = await js(`const probe = d.probeTerrainSeating(160); if (!probe) return null;
        const engine = new Map(st.view.areas.flatMap((a) => a.trees.map((t) => [t.treeId, t.elevationM || 0])));
        const ss = probe.samples.filter((x) => engine.has(x.treeId));
        const gaps = ss.map((x) => x.groundY === null ? Infinity : Math.abs(x.baseY - x.groundY));
        const engineGaps = ss.map((x) => Math.abs(x.baseY - engine.get(x.treeId)));
        return { floors: probe.floors, trunks: probe.trunks, checked: ss.length, noFloor: ss.filter((x) => x.groundY === null).length,
          worstFloorGapM: Number(Math.max(0, ...gaps).toFixed(4)), worstEngineGapM: Number(Math.max(0, ...engineGaps).toFixed(4)),
          drawnHeights: new Set(ss.map((x) => Math.round(x.groundY))).size };`);
      check(seat && seat.floors > 0 && seat.checked >= 50 && seat.noFloor === 0 && seat.worstFloorGapM <= 0.005, 'hilly: live trunks stand on the drawn floor below them (worst gap <= 5 mm)', seat);
      check(seat && seat.checked >= 50 && seat.worstEngineGapM <= 0.005, 'hilly: live trunks are drawn at their engine heights (worst gap <= 5 mm)', seat);
      check(seat && seat.drawnHeights > 2, 'hilly: the drawn floor under the trees has real relief (varied heights)', seat);
      check(errors.length === 0, 'hilly: zero console, WebGL, CSP and HTTP errors', errors.slice(0, 5));
      if (width === 1920) {
        // The default look (dense young crowns hide most of the ground and its contours), then the same view with the existing
        // "Reduce crown opacity" aid, which is how a player reads the ground under a closed canopy.
        await shot('angled-default-crowns');
        await click('#view25d-crown-opacity');
        await settle('crowns see-through');
        await shot('angled-contours-on');
        await click('#view25d-crown-opacity');
        await settle('crowns opaque');
      }

      // Picking on slopes: look low across the woodland (as a player can by orbiting), find a tree whose trunk base is hidden
      // by the rise in front of it, click its visible crown, and check the pick carries that tree's engine height.
      const lowView = await js(`const area = st.view.areas.find((a) => a.areaId === st.areaId);
        const xs = area.polygon.map((p) => p.xm), zs = area.polygon.map((p) => p.zm);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
        const t = st.view.terrain; return { cx, cz, y: (t.minM + t.maxM) / 2 };`);
      let behind = null;
      for (const azimuthDeg of [22, 112, 202, 292]) {
        await js(`d.frameWorldPoint(${lowView.cx}, ${lowView.y}, ${lowView.cz}, { polarDeg: 76, azimuthDeg: ${azimuthDeg}, zoom: 1.6 }); return true;`);
        await settle('low view');
        behind = await clickTree('t.isLiving && t.heightM > 6', true);
        if (behind) break;
      }
      if (width === 1920) await shot('low-angle-slope');
      check(Boolean(behind), 'hilly: a real click selects a tree whose trunk base is hidden behind the slope', behind);
      if (behind) check(Math.abs(behind.pickElevationM - behind.elevationM) < 1e-9, 'hilly: the pick carries the engine height of that tree', behind);
      // The ground in front hides trees: along the trees' own heights, a point where the pointer ray reaches a tree only
      // after the ground is refused as a tree pick (the adapter counts each refusal).
      const occluded = await js(`const area = st.view.areas.find((a) => a.areaId === st.areaId);
        const live = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics;
        const tally = {};
        for (const t of area.trees.filter((t) => t.isLiving)) {
          for (const f of [0, 0.1, 0.25, 0.4, 0.55]) {
            const b = d.projectWorldToClient(t.xm, (t.elevationM || 0) + (f === 0 ? 0.3 : t.heightM * f), t.zm); if (!b) continue;
            const n0 = live().contours.pickOccluded;
            const hit = d.hitTestClientPoint(b.clientX, b.clientY);
            const n1 = live().contours.pickOccluded;
            if (n1 > n0) return { treeId: t.treeId, f, hitKind: hit ? hit.hitKind : null, hitTree: hit ? hit.treeId : null, refused: n1 };
            tally[hit ? hit.hitKind : 'none'] = (tally[hit ? hit.hitKind : 'none'] || 0) + 1;
          }
        }
        return { treeId: null, tally, refused: live().contours.pickOccluded };`);
      check(occluded && occluded.treeId && occluded.hitTree !== occluded.treeId, 'hilly: the ground in front hides trees behind a rise from the pointer', occluded);

      // Contours toggle: display only.
      const target = await clickTree('t.isLiving && t.heightM > 6');
      const before = await contoursState();
      await click('#view25d-contours');
      await sleep(300);
      const off = await contoursState();
      check(off.drawnInScene === false && off.groupVisible === false && off.pressed === 'false' && off.shown === false &&
        off.live && off.live.drawableLines === 0 && off.live.drawnLabels === 0, 'toggle: Contours OFF hides the lines and labels', { ...off, live: layerSummary(off.live) });
      check(JSON.stringify(off.camera) === JSON.stringify(before.camera), 'toggle: the camera does not move', { before: before.camera, after: off.camera });
      check(off.selected === before.selected && off.selected === (target && target.treeId) && off.drafts === before.drafts && off.areaId === before.areaId, 'toggle: selection, rack and drafts are kept', { before: before.selected, after: off.selected });
      if (width === 1280) await shot('contours-toggled-off');
      await click('#view25d-contours');
      await sleep(300);
      const on = await contoursState();
      check(on.drawnInScene === true && layerDrawn(on.live) && on.pressed === 'true' && JSON.stringify(on.camera) === JSON.stringify(before.camera) && on.selected === before.selected,
        'toggle: Contours ON shows live lines and labels again, camera and selection unchanged', { ...on, live: layerSummary(on.live) });

      // Overhead snap of the whole stand (no tree selected), with the existing "Reduce crown opacity" aid so the ground under
      // the canopy shows: crisp contours and labels seen from straight above.
      await key('Escape');
      await waitFor('return s.selectedId() === null;', 'selection cleared', 10000);
      await click('#view25d-crown-opacity');
      await click('#view25d-overhead');
      await settle('overhead snap');
      const over = await js(`const c = d.contours;
        return { visible: c.drawnInScene, live: c.live, labelHeightM: c.labelHeightM,
          pressed: document.getElementById('view25d-overhead').getAttribute('aria-pressed') };`);
      check(over.visible && over.pressed === 'true' && layerDrawn(over.live), 'overhead: live lines and at least one drawn label are on screen', { ...over, live: layerSummary(over.live) });
      const pxOver = await pixelDiff();
      check(pixelsShowContours(pxOver), 'overhead: the rendered frame changes where contours are drawn (Contours OFF vs ON)', pxOver);
      const overLayout = await labelLayout();
      check(overLayout.drawn >= 1 && overLayout.labelPairs.length === 0 && overLayout.badgeHits.length === 0 && overLayout.outside === 0,
        'labels: overhead framing shows labels with no overlap between labels or with badges', overLayout);
      check(over.labelHeightM > 0.3 && over.labelHeightM < 20, 'overhead: labels are sized for the screen (world height from the zoom)', over);
      if (width === 1920) await shot('overhead-contours-on');
      await click('#view25d-overhead');
      await settle('back from overhead');

      // ---- Label layout (review B1): real label rectangles never overlap each other or the badges shown with them ---------
      // Crowns stay see-through (as the review did). Ordinary framing of the active rack, then the review's zoomed-out low
      // orbits around (30, 6, 40), a steady small orbit (no flicker), the labels coming back, and Contours OFF staying off.
      const ordinary = { polarDeg: 55, azimuthDeg: 22, zoom: 1.1 };
      const layoutOk = (lay) => lay.labelPairs.length === 0 && lay.badgeHits.length === 0 && lay.outside === 0;
      await pose(lowView.cx, lowView.y, lowView.cz, ordinary);
      const baseLayout = await labelLayout();
      check(baseLayout.drawn >= 1 && layoutOk(baseLayout), 'labels: ordinary angled framing shows labels with no overlap between labels or with badges', baseLayout);
      let hiddenSeen = 0;
      for (const [name, o] of [['low orbit, azimuth 180', { polarDeg: 76, azimuthDeg: 180, zoom: 0.45 }], ['low orbit, azimuth 112', { polarDeg: 76, azimuthDeg: 112, zoom: 0.45 }],
        ['polar 55, azimuth 22', { polarDeg: 55, azimuthDeg: 22, zoom: 0.45 }], ['overhead', { polarDeg: 5, azimuthDeg: 0, zoom: 0.45 }]]) {
        await pose(30, 6, 40, o);
        const lay = await labelLayout();
        hiddenSeen += lay.hiddenForOverlap || 0;
        if (o.azimuthDeg === 180) await shot('labels-zoomed-out-low');
        check(layoutOk(lay), `labels: no overlap between labels or with badges, fully zoomed out (${name})`, lay);
      }
      check(hiddenSeen > 0, 'labels: labels that would collide are hidden when zoomed out', { hiddenSeen });
      // A slow orbit of 8 one-degree steps: no label switches on and off repeatedly.
      const states = [];
      for (let a = 176; a <= 184; a += 1) {
        await js(`d.frameWorldPoint(30, 6, 40, { polarDeg: 76, azimuthDeg: ${a}, zoom: 0.45 }); return true;`);
        await sleep(120);
        states.push(await js('return d.contours.live.labels.map((l) => l.drawn);'));
      }
      const flips = states[0].map((_, i) => states.reduce((n, st, k) => n + (k > 0 && st[i] !== states[k - 1][i] ? 1 : 0), 0));
      check(states.every((st) => st.length === states[0].length) && Math.max(0, ...flips) <= 1, 'labels: a slow orbit does not make labels flicker (each changes at most once)', { flips });
      await pose(lowView.cx, lowView.y, lowView.cz, ordinary);
      const backLayout = await labelLayout();
      check(backLayout.drawn === baseLayout.drawn && layoutOk(backLayout), 'labels: hidden labels return at ordinary framing', { before: baseLayout.drawn, after: backLayout.drawn });
      await click('#view25d-contours');
      await pose(30, 6, 40, { polarDeg: 55, azimuthDeg: 22, zoom: 0.45 });
      await pose(lowView.cx, lowView.y, lowView.cz, ordinary);
      const offLive = await liveLayer();
      check(offLive && offLive.drawnLabels === 0 && offLive.drawableLines === 0, 'labels: with Contours OFF no label or line returns as the camera moves', layerSummary(offLive));
      await click('#view25d-contours');
      await settle('contours on again');
      const onLayout = await labelLayout();
      check(onLayout.drawn === baseLayout.drawn && layoutOk(onLayout), 'labels: Contours ON again shows the same labels, still clear', { before: baseLayout.drawn, after: onLayout.drawn });
      await click('#view25d-crown-opacity');
      await settle('crowns opaque');

      // Crop toggle on the selected tree, then Work Plan Mark / Approve / Execute on another exact tree.
      const cropTree = await clickTree('t.isLiving && !t.cropTree && !t.habitatTree && t.heightM > 6');
      if (cropTree) {
        await click('#crop-button');
        await waitFor(`return !st.busy && st.view.areas.find((a) => a.areaId === st.areaId).cropTreeIds.includes(${JSON.stringify(cropTree.treeId)});`, 'Crop mark on ' + cropTree.treeId, 20000);
        const crop = await js(`return st.view.areas.find((a) => a.areaId === st.areaId).cropTreeIds.includes(${JSON.stringify(cropTree.treeId)});`);
        check(crop, 'work: Crop toggle marks exactly the clicked tree', cropTree.treeId);
      } else check(false, 'work: a tree to mark as a Crop Tree');
      const fellTree = await clickTree(`t.isLiving && !t.cropTree && !t.habitatTree && t.heightM > 6 && t.treeId !== ${JSON.stringify(cropTree && cropTree.treeId)} &&
        !st.view.areas.find((a) => a.areaId === st.areaId).cropTreeIds.includes(t.treeId)`);
      if (fellTree) {
        await waitFor("const b = document.getElementById('add-reference'); return b && !document.getElementById('add-reference-wrap').hidden;", 'Fell this tree button', 15000);
        await click('#add-reference');
        await waitFor('return !st.busy && st.view.pending.length > 0;', 'pending felling order', 20000);
        const pending = await js('return JSON.stringify(st.view.pending);');
        check(pending.includes(fellTree.treeId), 'work: Mark puts exactly the clicked tree in the Work Plan', fellTree.treeId);
        // Contours OFF and ON while the Work Plan holds an unapproved, non-empty draft: the draft is exactly as it was.
        const planOf = () => js("return JSON.stringify({ pending: st.view.pending, approved: st.view.approved, revision: st.view.planStateRevision, drafts: s.draftOf(st.areaId), selected: s.selectedId() });");
        const planBefore = await planOf();
        await click('#view25d-contours');
        await sleep(300);
        await click('#view25d-contours');
        await sleep(300);
        await idle('after contours toggle with a draft');
        const planAfter = await planOf();
        const pressedAfter = await evaluate("document.getElementById('view25d-contours').getAttribute('aria-pressed')");
        check(JSON.parse(planBefore).pending.length > 0 && JSON.parse(planBefore).approved === null && planAfter === planBefore && pressedAfter === 'true',
          'toggle: Contours OFF and ON with an unapproved Work Plan draft leaves the draft unchanged', { same: planAfter === planBefore, pending: JSON.parse(planBefore).pending.length });
        await click('#workplan-open');
        await waitFor("const b = document.getElementById('approve'); return b && !b.hidden && !b.disabled;", 'Approve button', 15000);
        await click('#approve');
        await waitFor('return !st.busy && st.view.approved !== null;', 'approved plan', 20000);
        await waitFor("const b = document.getElementById('execute'); return b && !b.hidden && !b.disabled;", 'Execute button', 15000);
        await click('#execute');
        await waitFor('return !st.busy && st.view.approved === null && !st.batch;', 'executed plan', 60000);
        const felled = await js(`const t = st.view.areas.find((a) => a.areaId === st.areaId).trees.find((t) => t.treeId === ${JSON.stringify(fellTree.treeId)});
          return t ? { living: t.isLiving, death: t.death } : null;`);
        check(felled && felled.living === false, 'work: Execute fells exactly the marked tree', felled);
      } else check(false, 'work: a tree to fell');
      await settle('after work');
      check((await contoursState()).available, 'work: contours still drawn after Execute');

      // ---- 3. save, switch to flat ground, load ----------------------------------------------------------------------------
      await click('#menu-open');
      await waitFor("return !document.getElementById('start-menu').hidden;", 'Starting Menu');
      await click('#saves-open');
      await waitFor("return document.getElementById('saves-dialog').open;", 'Saves dialog');
      await evaluate(`(() => { const i = document.getElementById('save-slot'); i.focus(); i.value = ''; })()`);
      await cdp.send('Input.insertText', { text: SLOT });
      await click('#save-do');
      await waitFor("const box = document.getElementById('saves-status'); return box && box.classList.contains('ok');", 'saved', 20000);
      const savedTerrainNow = await js('return JSON.stringify(st.view.terrain);');
      await click('#saves-close');
      await click('#start-resume');
      await settle('back after save');

      await createInBuilder('Flat');
      c = await contoursState();
      const flat = await js(`return { view: 'terrain' in st.view, recipe: st.recipe && st.recipe.terrain, hit: (() => {
        const canvas = document.querySelector('#view25d-host canvas').getBoundingClientRect();
        const h = d.hitTestClientPoint(canvas.left + canvas.width / 2, canvas.top + canvas.height * 0.7); return h ? h.elevationM : null; })() };`);
      check(!flat.view && !flat.recipe, 'flat custom: the engine sends no terrain', flat);
      check(c.available === false && c.terrain.present === false && c.hidden === true && c.disabled === true && c.meshes.length === 0, 'flat custom: no stale contours or relief, button hidden', c);
      check(flat.hit === null || Math.abs(flat.hit) < 1e-9, 'flat custom: the ground is flat again under the pointer', flat.hit);
      const flatPick = await clickTree('t.isLiving');
      check(Boolean(flatPick), 'flat custom: a real click selects a tree', flatPick);
      const flatSessionId = await js('return st.view.sessionId;');

      await click('#menu-open');
      await waitFor("return !document.getElementById('start-menu').hidden;", 'Starting Menu');
      await click('#saves-open');
      await waitFor(`return document.getElementById('saves-dialog').open && Boolean(document.querySelector('[data-load="${SLOT}"]'));`, 'saved slot listed');
      await click(`[data-load="${SLOT}"]`);
      await waitFor("return !document.getElementById('load-confirm').hidden;", 'load confirmation', 10000);
      await click('#load-do');
      await waitFor("return !document.getElementById('saves-dialog').open && !st.busy;", 'loaded', 60000);
      if (await evaluate("!document.getElementById('start-menu').hidden")) await click('#start-resume');
      await settle('loaded hilly woodland');
      const loaded = await js('return { terrain: JSON.stringify(st.view.terrain), recipe: st.recipe && st.recipe.terrain, sessionId: st.view.sessionId };');
      // The flat woodland must really have been replaced by the load (a new session), not left in place with stale state.
      check(!flat.view && loaded.sessionId !== flatSessionId && loaded.terrain === savedTerrainNow && loaded.terrain === savedTerrain &&
        loaded.recipe === HILLY, 'load: the saved terrain comes back exactly', { recipe: loaded.recipe, replacedFlat: loaded.sessionId !== flatSessionId });
      c = await contoursState();
      check(c.available && c.drawnInScene === true && c.hidden === false, 'load: contours drawn again', c);

      // Camera framing, minimap, rack switching and a year advance with terrain.
      const framing = await js(`const canvas = document.querySelector('#view25d-host canvas').getBoundingClientRect();
        const area = st.view.areas.find((a) => a.areaId === st.areaId); const xs = area.polygon.map((p) => p.xm), zs = area.polygon.map((p) => p.zm);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
        const t = area.trees.reduce((b, t) => (!b || Math.hypot(t.xm - cx, t.zm - cz) < Math.hypot(b.xm - cx, b.zm - cz) ? t : b), null);
        const p = d.projectWorldToClient(cx, t ? t.elevationM : 0, cz);
        const mini = document.getElementById('woodland-minimap');
        return { inView: Boolean(p) && p.clientX > canvas.left && p.clientX < canvas.right && p.clientY > canvas.top && p.clientY < canvas.bottom,
          minimap: Boolean(mini) && mini.querySelectorAll('*').length > 0 };`);
      check(framing.inView, 'camera: the active rack centre is framed on screen', framing);
      check(framing.minimap, 'minimap: drawn for the hilly woodland', framing);
      const rackBefore = await js('return st.areaId;');
      await key('e');
      await waitFor(`return st.areaId !== ${JSON.stringify(rackBefore)};`, 'next rack', 15000);
      await settle('rack switch');
      c = await contoursState();
      check(c.areaId !== rackBefore && c.available && c.drawnInScene === true, 'racks: switching rack keeps the contours', { from: rackBefore, to: c.areaId });
      const yearBefore = await js('return st.stage4 ? st.stage4.ecologicalYear : null;');
      await click('#advance');
      await waitFor(`return !st.busy && !st.batch && st.stage4 && st.stage4.ecologicalYear !== ${JSON.stringify(yearBefore)};`, 'year advance', 120000);
      await settle('after advance');
      const after = await js('return JSON.stringify(st.view.terrain);');
      const yearAfter = await js('return st.stage4 ? st.stage4.ecologicalYear : null;');
      c = await contoursState();
      check(yearAfter === yearBefore + 1 && after === savedTerrain && c.available && c.drawnInScene === true, 'advance: a year passes with the same terrain and contours', { yearBefore, yearAfter });
      check(errors.length === 0, 'whole run: zero console, WebGL, CSP and HTTP errors', errors.slice(0, 8));
    } finally {
      await stop();
    }
  }, { label: 'terrain-contours' });
}

for (const [w, h] of SIZES) {
  try { await runSize(w, h); } catch (error) { check(false, 'run completed', String(error && error.stack || error)); }
}
console.log(`RESULT ${failures.length === 0 ? 'PASS' : 'FAIL'}: ${passes} passed, ${failures.length} failed${MUTATE ? ' (mutation ' + MUTATE + ')' : ''}`);
for (const f of failures) console.log('  failed: ' + f);
process.exit(failures.length === 0 ? 0 : 1);
