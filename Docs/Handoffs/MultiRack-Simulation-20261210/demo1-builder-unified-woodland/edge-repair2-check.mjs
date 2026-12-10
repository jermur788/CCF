// Repair 2 real-browser harness (packet multi-2d-demo1-builder-unified-woodland-v1): headless Microsoft Edge over CDP.
// Run with a Windows node against a running build of the simulator (it starts no server itself):
//   node edge-repair2-check.mjs <http://127.0.0.1:PORT/s/<capability>/multi> <screenshot folder outside the repo> [viewport WxH] [log file]
// Covers N1 (live DOM money / quote / currency sweep after approving and executing a plan, opening the Work Plan ?, the
// Encyclopedia, the ? shortcuts card and History for Year 0 with its detailed records), N2 (computed contrast of every new
// plan / Map Key element against its real background in mist-ink, ink, dark-graphite and spruce-forest), N3 (Replay's
// unsaved-work guard: Cancel keeps tutorial progress, Confirm replays) and N4 (an emptied builder box stays empty while
// typing and settles on change). It launches its own Edge profile and closes it at the end.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2];
const shots = process.argv[3];
const [vw, vh] = (process.argv[4] || '1280x720').split('x').map(Number);
const logFile = process.argv[5] || null;
const lines = [];
const log = (line) => { console.log(line); lines.push(String(line).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/')); };
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = mkdtempSync(join(tmpdir(), 'ccf-demo1-edge-'));
const browser = spawn(edge, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
  '--disable-extensions', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let port = null;
for (let i = 0; i < 100 && !port; i++) { await sleep(200); const f = join(profile, 'DevToolsActivePort'); if (existsSync(f)) port = Number(readFileSync(f, 'utf8').split('\n')[0]); }
const page = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result && r.result.result ? r.result.result.value : undefined;
};
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64')); };
const waitFor = async (expr, ms = 20000) => { for (let t = 0; t < ms; t += 250) { if (await evaluate(expr).catch(() => false)) return true; await sleep(250); } return false; };
let failed = 0, passed = 0;
const ok = (cond, label) => { log((cond ? 'PASS ' : 'FAIL ') + label); if (cond) passed += 1; else failed += 1; };
const tag = vw + 'x' + vh;

// The sweep terms (same list as tests/demo1-builder/demo1-builder.test.mjs R7).
const TERMS = String.raw`quote|quoted|€|\bEUR\b|\beuros?\b|\bcosts?\b|\bcash\b|\bmoney\b|\bprices?\b|\bfees?\b|contractor|budget|income|revenue|per hour|\/h\b`;
const sweep = async (surface) => {
  const hit = await evaluate("(() => { const t = document.body.innerText; const m = t.match(new RegExp(" + JSON.stringify(TERMS) + ", 'i')); return m ? t.slice(Math.max(0, m.index - 70), m.index + 40).replace(/\\s+/g, ' ') : null; })()");
  ok(!hit, tag + ' N1 sweep · ' + surface + (hit ? ' — found: "' + hit + '"' : ': no money / quote / currency wording'));
};
const view = () => evaluate("fetch('api/multi/view').then(r => r.json()).then(p => ({ sessionId: p.view.sessionId, year: p.view.source.ecologicalYear, width: p.recipe && p.recipe.widthM, racks: p.view.areas.length, unsaved: p.hasUnsavedProgress, fence: { sessionId: p.view.sessionId, source: p.view.source, planStateRevision: p.view.planStateRevision }, firstLiving: (() => { for (const a of p.view.areas) { const crop = new Set(a.cropTreeIds || []); const t = (a.trees || []).find((x) => (x.isLiving ?? x.status === 'Living') && !crop.has(x.treeId)); if (t) return { areaId: a.areaId, treeId: t.treeId }; } return null; })() }))");
const dismissIntro = async () => {
  for (let i = 0; i < 8; i++) {
    const done = await evaluate("(() => { const d = document.getElementById('intro-screen'); if (!d || !d.open) return true; const b = [...d.querySelectorAll('[data-intro-next], [data-intro-begin]')].filter(x => !x.closest('[hidden]')); if (b[0]) b[0].click(); return false; })()");
    if (done) return;
    await sleep(700);
  }
};
const boot = async () => {
  await send('Page.navigate', { url });
  await waitFor("Boolean(document.getElementById('woodland-open'))");
  await sleep(2500);
  await dismissIntro();
  await sleep(500);
};
const set = (id, v) => evaluate("(() => { const n = document.getElementById('" + id + "'); n.value = " + JSON.stringify(String(v)) + "; n.dispatchEvent(new Event('input', { bubbles: true })); return true; })()");

// ---- contrast helpers (in page) -------------------------------------------------------------------------------------------
const CONTRAST_JS = String.raw`(() => {
  const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const over = (fg, bg, a = 1) => { const al = a * fg[3]; return [0, 1, 2].map((i) => fg[i] * al + bg[i] * (1 - al)).concat(1); };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const cs = (sel, prop) => { const n = document.querySelector(sel); return n ? parse(getComputedStyle(n)[prop]) : null; };
  return { parse, over, ratio, cs };
})()`;
const planContrast = async () => evaluate(`(() => { const H = ${CONTRAST_JS};
  const ground = H.cs('.d1-plan-ground', 'fill'), floor = H.cs('[data-d1="boundary"]', 'fill');
  const rackLineOpacity = Number(getComputedStyle(document.querySelector('.d1-plan-rackline:not(.is-entrance)')).strokeOpacity || 1);
  const pill = H.over(H.cs('.d1-plan-label', 'stroke'), floor), halo = H.over(H.cs('.d1-plan-dim', 'stroke'), ground);
  return [
    ['plan entrance path', 'graphic', H.ratio(H.cs('[data-d1="entrance-path"]', 'fill'), ground)],
    ['plan gateway posts', 'graphic', H.ratio(H.cs('[data-d1="gateway-post"]', 'fill'), ground)],
    ['plan hedgerow (band or edge)', 'graphic', Math.max(H.ratio(H.cs('[data-d1="hedgerow"]', 'stroke'), ground), H.ratio(H.cs('.d1-plan-hedge-edge', 'stroke'), ground))],
    ['plan boundary on floor', 'graphic', H.ratio(H.cs('[data-d1="boundary"]', 'stroke'), floor)],
    ['plan rack centre line', 'graphic', H.ratio(H.over(H.cs('.d1-plan-rackline:not(.is-entrance)', 'stroke'), floor, rackLineOpacity), floor)],
    ['plan entrance rack line', 'graphic', H.ratio(H.cs('.d1-plan-rackline.is-entrance', 'stroke'), floor)],
    ['plan rack numbers (on pill halo)', 'text', H.ratio(H.cs('.d1-plan-label', 'fill'), pill)],
    ['plan dimension labels (on halo)', 'text', H.ratio(H.cs('.d1-plan-dim', 'fill'), halo)],
  ]; })()`);
const keyContrast = async () => evaluate(`(() => { const H = ${CONTRAST_JS};
  const ring = document.querySelector('.legend-habitat-ring'); const ground = H.parse(getComputedStyle(ring.closest('svg').querySelector('.swatch-ground')).fill);
  const edge = H.parse(getComputedStyle(ring.parentNode.querySelector('.legend-habitat-ring-edge')).stroke);
  const crop = document.querySelector('.legend-candidate-ring.is-crop'), hab = document.querySelector('.legend-candidate-ring.is-habitat');
  return [
    ['Map Key Habitat Tree ring (band or edge)', 'graphic', Math.max(H.ratio(H.parse(getComputedStyle(ring).stroke), ground), H.ratio(edge, ground))],
    ['Map Key Crop candidate ring', 'graphic', crop ? H.ratio(H.parse(getComputedStyle(crop).stroke), ground) : null],
    ['Map Key Habitat candidate ring', 'graphic', hab ? H.ratio(H.parse(getComputedStyle(hab).stroke), ground) : null],
  ]; })()`);
const THEMES = ['mist-ink', 'ink', 'dark-graphite', 'spruce-forest'];
const table = [];
const record = (theme, rows) => {
  for (const [element, kind, ratio] of rows) {
    table.push({ theme, element, kind, ratio });
    ok(ratio !== null && ratio >= (kind === 'text' ? 4.5 : 3), tag + ' N2 ' + theme + ' · ' + element + ': ' + ratio + ':1 (' + kind + ' needs ' + (kind === 'text' ? '4.5' : '3') + ')');
  }
};

try {
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });
  await boot();

  // ---- N2 plan contrast + N4 empty box, in the builder ----------------------------------------------------------------------
  await evaluate("document.getElementById('woodland-open').click()");
  ok(await waitFor("document.getElementById('demo1-builder').open && !document.getElementById('demo1-create').disabled"), tag + ' builder ready (Preset 1)');
  for (const theme of THEMES) {
    await evaluate("document.documentElement.dataset.theme = '" + theme + "'");
    await sleep(250);
    record(theme, await planContrast());
    if (vw === 1920 && (theme === 'mist-ink' || theme === 'ink')) await shot('repair2-plan-' + theme + '-' + tag + '.png');
  }
  await evaluate("document.documentElement.dataset.theme = 'mist-ink'");
  await set('demo1-width', '');
  const typing = await evaluate("({ box: document.getElementById('demo1-width').value, create: document.getElementById('demo1-create').disabled, note: document.getElementById('demo1-note').textContent })");
  ok(typing.box === '' && typing.create === true && /^Width must be a whole number of metres between 30 and 120\./.test(typing.note), tag + ' N4 cleared box stays empty while typing (not "0"), Create waits, range hint shown ' + JSON.stringify(typing));
  await set('demo1-width', '7');
  const partial = await evaluate("({ box: document.getElementById('demo1-width').value, create: document.getElementById('demo1-create').disabled })");
  ok(partial.box === '7' && partial.create === true, tag + ' N4 partial entry "7" left as typed ' + JSON.stringify(partial));
  await evaluate("(() => { const n = document.getElementById('demo1-width'); n.value = ''; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); })()");
  ok(await waitFor("document.getElementById('demo1-width').value === '60' && !document.getElementById('demo1-create').disabled", 8000), tag + ' N4 on change an empty box returns to the last good value (60) and Create re-enables');
  await evaluate("(() => { const n = document.getElementById('demo1-racks'); n.value = '12'; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); })()");
  ok(await waitFor("document.getElementById('demo1-racks').value === '8' && document.getElementById('demo1-racks-range').value === '8'", 4000), tag + ' N4 on change 12 racks settles to 8');
  await evaluate("document.querySelector('[data-d1-preset=\"mixed-showcase-3\"]').click()");
  ok(await waitFor("!document.getElementById('demo1-create').disabled"), tag + ' Preset 1 restored');

  // ---- N1 live sweep through a real Demo 1 workflow ----------------------------------------------------------------------
  await evaluate("document.getElementById('demo1-create').click()");
  await sleep(800);
  if (await evaluate("!document.getElementById('demo1-unsaved').hidden")) await evaluate("document.getElementById('demo1-replace').click()");
  ok(await waitFor("!document.getElementById('demo1-builder').open", 30000), tag + ' Preset 1 woodland created (Money off)');
  await sleep(5000);
  await sweep('woodland view');
  const v0 = await view();
  const fell = await evaluate("fetch('api/multi/pending/add', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fence: " + JSON.stringify(v0.fence) + ", areaId: " + JSON.stringify(v0.firstLiving.areaId) + ", treeId: " + JSON.stringify(v0.firstLiving.treeId) + ", reason: 'Repair 2 sweep' }) }).then(r => r.status)");
  ok(fell === 200, tag + ' one tree added to the Fell plan (HTTP ' + fell + ')');
  await evaluate("document.getElementById('reread').click()");
  await sleep(2500);
  await evaluate("document.getElementById('workplan-open').click()");
  await sleep(1500);
  await sweep('Work Plan with a pending Fell');
  await evaluate("document.getElementById('approve').click()");
  ok(await waitFor("/^Approved · /.test(document.getElementById('plan-commit-status').textContent)", 10000), tag + ' plan approved');
  const status = await evaluate("document.getElementById('plan-commit-status').textContent");
  ok(!/quote/i.test(status), tag + ' N1 approved line: ' + JSON.stringify(status));
  await sweep('approved Work Plan');
  await shot('repair2-approved-workplan-' + tag + '.png');
  await evaluate("document.querySelector('[data-explain=\"work-plan-gate\"]').click()");
  await sleep(600);
  const gate = await evaluate("document.getElementById('explain-popover').innerText");
  ok(/Mark → Review → Approve → Execute → Advance Time/.test(gate), tag + ' N1 Work Plan ? says Mark → Review → Approve → Execute');
  await sweep('Work Plan ? explanation');
  await evaluate("document.getElementById('explain-more').click()");
  await sleep(1200);
  const ency = await evaluate("({ open: !document.getElementById('encyclopedia').hidden, heading: (document.querySelector('#encyclopedia h2, #encyclopedia h3, .ency-article h2') || {}).textContent })");
  ok(ency.open, tag + ' Encyclopedia opened from the explanation ' + JSON.stringify(ency));
  await sweep('Encyclopedia · Work Plans topic');
  await evaluate("(() => { const b = [...document.querySelectorAll('#encyclopedia button')].find((x) => /Show all topics/.test(x.textContent)); if (b) b.click(); })()");
  await sleep(600);
  const titles = await evaluate("[...document.querySelectorAll('#encyclopedia [data-topic-id], #encyclopedia li button')].map((n) => n.textContent.trim()).filter(Boolean)");
  ok(titles.some((t) => /Work Plans \(Mark → Review → Approve → Execute\)/.test(t)) && !titles.some((t) => /Harvesting Lens|Habitat Lens/.test(t)), tag + ' N1 Encyclopedia list: Demo 1 variant, no Harvesting / Habitat lens pages');
  await sweep('Encyclopedia · all topics list');
  for (const topic of ['ccf', 'planting-shelters', 'crown-thinning', 'average-dbh']) {
    await evaluate("(() => { const b = document.querySelector('#encyclopedia [data-topic-id=\"" + topic + "\"]'); if (b) b.click(); })()");
    await sleep(400);
    for (const depth of ['practical', 'technical']) {
      await evaluate("(() => { const b = document.querySelector('#encyclopedia [data-depth=\"" + depth + "\"]'); if (b) b.click(); })()");
      await sleep(250);
      await sweep('Encyclopedia · ' + topic + ' (' + depth + ')');
    }
  }
  await evaluate("document.getElementById('ency-close').click()");
  await sleep(600);
  await evaluate("document.getElementById('shortcuts-open').click()");
  await sleep(600);
  const keys = await evaluate("document.getElementById('shortcuts-dialog').innerText");
  ok(/New Woodland, Load Save\)/.test(keys) && !/Money reset/.test(keys), tag + ' N1 ? card: no Money reset');
  await sweep('? shortcuts card');
  await evaluate("document.getElementById('shortcuts-dialog').close()");
  // Execute the approved plan, advance a year, then History for Year 0 with its detailed records.
  await evaluate("document.getElementById('workplan-open').click()");
  await sleep(500);
  await evaluate("document.getElementById('execute').click()");
  await sleep(800);
  await evaluate("(() => { const b = document.getElementById('execute-confirm'); if (b && !b.closest('[hidden]')) b.click(); })()");
  ok(await waitFor("fetch('api/multi/view').then(r => r.json()).then(p => !p.view.approved && p.view.events.length > 0)", 20000), tag + ' plan executed');
  await sweep('after Execute');
  const v1 = await view();
  await evaluate("fetch('api/multi/year/advance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fence: " + JSON.stringify(v1.fence) + ", consentToCancelWork: false }) }).then(r => r.status)");
  await evaluate("document.getElementById('reread').click()");
  await sleep(2500);
  await evaluate("document.getElementById('history-open').click()");
  await sleep(2500);
  await sweep('History overview');
  await evaluate("(() => { const b = document.querySelector('[data-history-year=\"0\"]'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); })()");
  await sleep(2500);
  await evaluate("document.querySelectorAll('#history-drawer details').forEach((d) => { d.open = true; })");
  await sleep(800);
  const year = await evaluate("document.getElementById('history-drawer').innerText");
  ok(/Year 0/.test(year) && /What History does not record/.test(year) && !/Financial records|Timber and cash/.test(year), tag + ' N1 History Year 0 + detailed records: no Timber and cash, no Financial records');
  await sweep('History · Year 0 with every detail opened');
  await shot('repair2-history-year0-' + tag + '.png');
  await evaluate("document.getElementById('history-close').click()");
  await sleep(500);

  // ---- N2 Map Key contrast in the live woodland ----------------------------------------------------------------------------
  await evaluate("document.getElementById('map-key-toggle').click()");
  await sleep(500);
  await evaluate("(() => { const t = document.getElementById('legend-toggle'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); })()");
  await sleep(600);
  for (const theme of THEMES) {
    await evaluate("document.documentElement.dataset.theme = '" + theme + "'");
    await sleep(250);
    record(theme, await keyContrast());
  }
  await evaluate("document.documentElement.dataset.theme = 'mist-ink'");
  await sweep('Map Key (all symbols)');

  // ---- N3 Replay: Cancel keeps progress; Confirm replays --------------------------------------------------------------------
  await boot();
  await evaluate("document.getElementById('start-guided').click()");
  // The Preset 1 woodland above has unsaved work, so starting the tutorial asks first: confirm to get the starter.
  if (await waitFor("Boolean(document.getElementById('woodland-dialog').open && !document.getElementById('woodland-confirm-box').hidden)", 8000)) {
    await evaluate("document.getElementById('woodland-confirm-discard').click()");
  }
  ok(await waitFor("fetch('api/multi/view').then(r => r.json()).then(p => p.recipe && p.recipe.widthM === 40 && p.view.areas.length === 2 && p.view.source.ecologicalYear === 0)", 30000), tag + ' Scenario 1 starter created');
  for (let i = 0; i < 2; i++) {
    const v = await view();
    await evaluate("fetch('api/multi/year/advance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fence: " + JSON.stringify(v.fence) + ", consentToCancelWork: false }) }).then(r => r.status)");
  }
  await evaluate(`(async () => { const key = 'ccf.multi.tutorial.v1';
    const cur = await import(new URL('multi/tutorial/curriculum.js', location.href).href);
    const p = JSON.parse(localStorage.getItem(key) || '{"schemaVersion":1,"opening":"guided","lessons":{},"simplifyOverride":false}');
    for (const id of cur.scenarioOneLessonIds()) p.lessons[id] = { completedStepIds: cur.lessonById(id).steps.map((s) => s.id), completed: true, activeStepId: null, baselines: {}, thenSnapshot: null };
    p.activeLessonId = 's1-05-fifty-year-woodland'; localStorage.setItem(key, JSON.stringify(p)); return true; })()`);
  await boot();
  await evaluate("if (document.getElementById('start-menu').hidden) document.getElementById('menu-open').click()");
  await sleep(600);
  const before = await view();
  const progressOf = () => evaluate("(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); return { active: p.activeLessonId, completed: Object.entries(p.lessons).filter(([, e]) => e.completed).map(([id]) => id).sort() }; })()");
  const p0 = await progressOf();
  ok(before.year === 2 && p0.completed.length === 5 && (await evaluate("document.getElementById('start-guided-title').textContent")) === 'Replay Scenario 1', tag + ' Replay offered on a Year-2 unsaved starter ' + JSON.stringify(p0));
  await evaluate("document.getElementById('start-guided').click()");
  ok(await waitFor("Boolean(document.getElementById('woodland-dialog').open && !document.getElementById('woodland-confirm-box').hidden)", 15000), tag + ' the unsaved-work guard asks first');
  await evaluate("document.getElementById('woodland-confirm-cancel').click(); document.getElementById('woodland-dialog').close()");
  await sleep(1500);
  const afterCancel = await view();
  const p1 = await progressOf();
  ok(afterCancel.sessionId === before.sessionId && afterCancel.year === 2 && JSON.stringify(p1) === JSON.stringify(p0), tag + ' N3 Cancel keeps the woodland AND the five stage records and the active stage ' + JSON.stringify(p1));
  ok(await evaluate("localStorage.getItem('ccf.multi.demo1.builder-unlock.v1') === 'scenario-1-complete'"), tag + ' N3 unlock kept after Cancel');
  await evaluate("document.getElementById('menu-open').click()");
  await sleep(600);
  await evaluate("document.getElementById('start-guided').click()");
  ok(await waitFor("Boolean(document.getElementById('woodland-dialog').open && !document.getElementById('woodland-confirm-box').hidden)", 15000), tag + ' guard asks again');
  await evaluate("document.getElementById('woodland-confirm-discard').click()");
  ok(await waitFor("fetch('api/multi/view').then(r => r.json()).then(p => p.view.sessionId !== " + JSON.stringify(before.sessionId) + " && p.view.source.ecologicalYear === 0)", 30000), tag + ' Confirm: fresh Year-0 starter');
  await sleep(1500);
  const p2 = await progressOf();
  ok(p2.active === '01-reading-releasing' && p2.completed.length === 0, tag + ' N3 Confirm: Stage 1 active, records reset only now ' + JSON.stringify(p2));
} catch (error) {
  log('FAIL harness ' + (error && error.stack ? error.stack : error)); failed += 1;
} finally {
  // The page socket can close before Browser.close answers: never wait more than 2 s for it.
  try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* closed */ }
  await sleep(500); try { browser.kill(); } catch { /* exited */ }
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* held */ }
}
log('CONTRAST-TABLE ' + JSON.stringify(table));
log('edge-repair2-check ' + tag + ': ' + passed + ' passed, ' + failed + ' failed');
if (logFile) writeFileSync(logFile, lines.join('\n') + '\n');
process.exit(failed === 0 ? 0 : 1);
