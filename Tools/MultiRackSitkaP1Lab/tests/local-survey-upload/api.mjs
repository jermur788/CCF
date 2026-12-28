// Import Local Survey / Drone-LiDAR Woodland over HTTP: every accepted format, every kind of refusal, the request guards,
// the read-only rule while a survey is open, and proof that the woodland, saves and disk are untouched. No browser.
//
// Run from the lab after a Release build of the UI:  DOTNET=<dotnet> node tests/local-survey-upload/api.mjs
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LAB_ROOT, withFreshServer } from '../shared/chromium-boot.mjs';
import * as files from './fixtures.mjs';

const LOAD = 'api/multi/woodland/inspection/load';
const LIMIT = 16 * 1024 * 1024;
let passes = 0;
const failures = [];
function check(ok, title, detail) {
  if (ok) { passes++; console.log('PASS ' + title); return; }
  failures.push(title);
  console.log(`FAIL ${title}${detail === undefined ? '' : ' — ' + String(JSON.stringify(detail)).slice(0, 500)}`);
}
const same = (actual, expected, title) => check(JSON.stringify(actual) === JSON.stringify(expected), title, { actual, expected });

await withFreshServer(async ({ baseUrl, scratch }) => {
  const base = new URL(baseUrl);
  same(base.hostname, '127.0.0.1', 'the survey endpoint runs on IPv4 loopback');
  // Plain node:http, so a test can leave out or falsify any header and can send a body of undeclared length.
  const call = (method, path, { body, type, origin = base.origin, cap = base.pathname } = {}) => new Promise((resolve, reject) => {
    const all = {};
    if (origin) all.Origin = origin;
    if (type) all['Content-Type'] = type;
    if (body) all['Content-Length'] = body.length;
    const request = http.request({ host: base.hostname, port: base.port, method, path: cap + path, headers: all, agent: false }, (response) => {
      const parts = [];
      response.on('data', (part) => parts.push(part));
      response.on('end', () => {
        const text = Buffer.concat(parts).toString();
        let json = null;
        try { json = JSON.parse(text); } catch { /* some refusals have no JSON body */ }
        resolve({ status: response.statusCode, text, json });
      });
    });
    let answered = false;
    request.on('response', () => { answered = true; });
    request.on('error', (error) => { if (!answered) reject(error); });
    request.end(body);
  });
  const get = (path) => call('GET', path);
  const post = (path, value) => call('POST', path, { body: Buffer.from(JSON.stringify(value)), type: 'application/json' });
  const upload = (step, name, bytes, plot, more = {}) => call('POST',
    `${LOAD}?step=${step}&fileName=${encodeURIComponent(name)}${plot === undefined ? '' : '&plot=' + encodeURIComponent(plot)}`,
    { body: bytes, type: 'application/octet-stream', ...more });
  const current = async () => (await get('api/multi/woodland/inspection/current')).json;
  const exit = () => post('api/multi/woodland/inspection/exit', {});
  const disk = () => readdirSync(scratch, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => join(f.parentPath ?? f.path, f.name)).sort().map((f) => f.slice(scratch.length) + ' ' + createHash('sha256').update(readFileSync(f)).digest('hex'));
  const everything = async () => JSON.stringify([(await get('api/multi/view')).text, (await get('api/multi/saves')).text, disk()]);

  // ---- a real woodland and a real save to protect
  const fence = async () => {
    const { sessionId, source, planStateRevision } = (await get('api/multi/view')).json.view;
    return { sessionId, source, planStateRevision };
  };
  const made = await post('api/multi/woodland/new', { fence: await fence(), choice: 'scenario-2', economyEnabled: false, confirmDiscardUnsaved: true });
  check(made.status === 200, 'a woodland is open before the test', made.text.slice(0, 200));
  const saved = await post('api/multi/save', { fence: await fence(), slot: 'survey-test', label: 'BeforeImport', replaceExisting: false });
  check(saved.status === 200 && disk().some((line) => line.includes('survey-test')), 'and it is saved on disk', saved.text.slice(0, 200));
  const untouched = await everything();
  const unchanged = async (title) => check(await everything() === untouched, title + ': woodland, saves and disk are byte for byte the same');

  // ---- every accepted format: check describes it, open shows it
  const plot0 = (reply) => reply.json?.plots?.[0];
  for (const [name, bytes, format, trees, living, dead, unknown] of [
    ['trees.csv', files.TREE_LIST_CSV, 'Tree list', 6, null, null, null],
    ['trees.tsv', files.TREE_LIST_TSV, 'Tree list', 2, 0, 0, 2],
    ['trees.txt', files.TREE_LIST_TSV, 'Tree list', 2, 0, 0, 2],
    ['drone.csv', files.DRONE_CSV, 'Drone tree detection', 3, 0, 0, 3],
    ['drone.geojson', files.DRONE_GEOJSON, 'Drone tree detection', 3, 0, 0, 3],
    ['drone.json', files.DRONE_GEOJSON, 'Drone tree detection', 3, 0, 0, 3],
    ['donadea.zip', files.QUALIFIED_DONADEA, 'Integrate+ / TreMs survey archive', 20, null, null, null]]) {
    const checked = await upload('check', name, bytes);
    const plot = plot0(checked);
    check(checked.status === 200 && checked.json.plots.length === 1 && checked.json.file.formatLabel === format && checked.json.file.name === name
      && checked.json.file.bytes === bytes.length && checked.json.file.sha256.toLowerCase() === createHash('sha256').update(bytes).digest('hex'),
      `${name} is accepted as “${format}”`, checked.json ?? checked.status);
    check(plot?.treeCount === trees && plot.livingCount + plot.deadCount + plot.unknownStatusCount === trees
      && (living === null || (plot.livingCount === living && plot.deadCount === dead && plot.unknownStatusCount === unknown)), `${name}: the tree counts are right`, plot);
    check((await current()).inspection.active === false, `${name}: checking opens nothing`);
    const opened = await upload('open', name, bytes);
    check(opened.status === 200 && opened.json.current.view.observedYear0.trees.length === trees && opened.json.upload.file.name === name, `${name} opens with all ${trees} trees`, opened.text.slice(0, 300));
    const now = await current();
    check(now.inspection.active === true && JSON.stringify(now) === JSON.stringify(opened.json), `${name}: a page reload gets the same survey back`);
    check((await exit()).status === 200 && (await current()).inspection.active === false, `${name}: leaving closes it`);
  }
  await unchanged('after every accepted format');

  // ---- estimates and missing values are passed on, never filled in
  const drone = await upload('open', 'drone.geojson', files.DRONE_GEOJSON);
  same(drone.json.upload.plot.estimates.map((e) => [e.label, e.trees]), [['Species', 1], ['Stem diameter (DBH)', 1], ['Crown radius', 1]], 'the drone file’s estimated values are counted');
  check(drone.json.upload.plot.detectedFromAir === true && /0\.25 ha/.test(drone.json.upload.plot.sizeText), 'it is marked as seen from the air, with the size of its boundary', drone.json.upload.plot);
  const view = drone.json.current.view;
  check(view.readiness === 'InventoryOnly' && view.canAdvanceTime === false && drone.json.inspection.canAdvanceTime === false
    && view.blockerChecklist.length > 0, 'an inventory-only file opens with time locked and the reasons listed');
  const l1 = drone.json.current.view.observedYear0.trees.find((t) => t.sourceTreeId === 'L1');
  check(l1.dbhCm.value === null && l1.status?.value !== 'Alive', 'a tree with no diameter or status keeps them blank', l1);
  const marked = plot0(await upload('check', 'trees.csv', files.TREE_LIST_CSV));
  check(marked.estimates.length > 0 && marked.estimates.every((e) => e.trees === 1), 'a field list marks only the one tree whose row says “inferred”', marked.estimates);
  const plain = plot0(await upload('check', 'trees.tsv', files.TREE_LIST_TSV));
  check(plain.estimates.length === 0 && plain.detectedFromAir === false && /^Not recorded/.test(plain.sizeText), 'a field list has no estimate mark and no invented plot size', plain);
  await exit();

  // ---- several plots in one file
  const two = await upload('check', 'two.zip', files.TWO_PLOT_ZIP);
  same(two.json.plots.map((p) => [p.plotId, p.treeCount, p.livingCount, p.deadCount, p.canOpen]),
    [['IPlus_Alderwood', 3, 2, 1, true], ['IPlus_Birchfield', 2, 2, 0, true]], 'both plots are listed with their own counts');
  same(two.json.plots[0].species, [{ name: 'Alnus glutinosa', trees: 2 }, { name: 'Betula pubescens', trees: 1 }], 'with their own species');
  for (const [id, trees] of [['IPlus_Birchfield', 2], ['IPlus_Alderwood', 3]]) {
    const opened = await upload('open', 'two.zip', files.TWO_PLOT_ZIP, id);
    check(opened.status === 200 && opened.json.upload.plot.plotId === id && opened.json.current.view.observedYear0.trees.length === trees
      && opened.json.current.view.observedYear0.trees.every((t) => t.sourceTreeId.endsWith(id)) && opened.json.upload.otherPlotCount === 1, 'plot ' + id + ' opens with only its own trees', opened.text.slice(0, 300));
  }
  const settled = JSON.stringify(await current());
  const unchosen = await upload('open', 'two.zip', files.TWO_PLOT_ZIP);
  check(unchosen.status === 409 && unchosen.json.refusal.code === 'PlotSelectionRequired' && /choose one plot/i.test(unchosen.json.refusal.message), 'opening without choosing a plot is refused', unchosen.json);
  const missing = await upload('open', 'two.zip', files.TWO_PLOT_ZIP, 'IPlus_Nowhere');
  check(missing.status === 409 && /not in this file/.test(missing.json.refusal.title), 'a plot that is not in the file is refused', missing.json);
  const many = await upload('check', 'many.zip', files.manyPlotsArchive(201, 1));
  check(many.status === 409 && /too many plots/.test(many.json.refusal.title), 'more than 200 plots is refused', many.json?.refusal);

  // ---- refused files: plain words, no code, no path, and the open survey stays
  const LEAK = /Exception|\bat SitkaP1|\/home\/|\/tmp\/|\\Users\\|Upload[A-Z]|[a-z]Import[A-Z]|\bnull\b|undefined/;
  for (const [name, bytes, words] of [
    ['empty.csv', Buffer.alloc(0), /empty/], ['picture.csv', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3, 0, 0]), /not a survey file/],
    ['trees.xlsx', files.TREE_LIST_CSV, /not supported/], ['scan.las', files.LAS_BYTES, /raw LiDAR point cloud/], ['scan.csv', files.LAS_BYTES, /raw LiDAR point cloud/],
    ['latin.csv', Buffer.from('tree_id,x_m,z_m,species\nA,1,1,H\xeatre\n', 'latin1'), /text in this file cannot be read/],
    ['no-id.csv', Buffer.from('x_m,z_m\n1,1\n'), /needed column is missing/], ['short.csv', Buffer.from('tree_id,x_m,z_m\nA,1\n'), /row does not match/],
    ['word.csv', Buffer.from('tree_id,x_m,z_m,dbh_cm\nA,1,1,big\n'), /number could not be read/],
    ['minus.csv', Buffer.from('tree_id,x_m,z_m,dbh_cm\nA,1,1,-4\n'), /below zero/], ['unit.csv', Buffer.from('tree_id,x_m,z_m,dbh\nA,1,1,30\n'), /does not say its unit/],
    ['cut.geojson', files.DRONE_GEOJSON.subarray(0, 90), /not valid GeoJSON/], ['units.geojson', files.GEOJSON_NO_UNITS, /does not say its positions are in metres/],
    ['degrees.geojson', files.GEOJSON_DEGREES, /degrees, not metres/], ['cut.zip', files.TWO_PLOT_ZIP.subarray(0, 300), /./]]) {
    for (const step of ['check', 'open']) {
      const reply = await upload(step, name, bytes);
      const refusal = reply.json?.refusal;
      const shown = refusal ? [refusal.title, refusal.message, ...refusal.details].join('\n') : '';
      check(reply.status === 409 && words.test(refusal.title) && refusal.message.length > 20 && !LEAK.test(shown), `${name} (${step}) is refused in plain words`, reply.json ?? reply.text.slice(0, 200));
    }
  }
  check(JSON.stringify(await current()) === settled, 'after all those refusals the open survey is exactly as it was');

  // ---- positions that no map can show are refused with the two places to check; everything a real survey can hold still opens
  const csv = files.positionsCsv;
  const corners = (far) => [[0, 0], [far, 0], [far, 50], [0, 50]];
  for (const [title, name, bytes, words, detail] of [
    ['a damaged large exponent', 'damaged.csv', csv('a,1,1', 'b,1e24,2'), /too far apart/, /^Tree b, recorded at 1e24,2$/],
    ['a damaged negative exponent value', 'damaged.csv', csv('a,1,1', 'b,-1e24,2'), /too far apart/, /^Tree b, recorded at -1e24,2$/],
    ['a damaged north value', 'damaged.csv', csv('a,1,1', 'b,2,1e24', 'c,3,3'), /too far apart/, /^Tree b, recorded at 2,1e24$/],
    ['a finite but far too wide plot', 'wide.csv', csv('a,1,1', 'b,1e9,2'), /too far apart/, /^Tree b, recorded at 1e9,2$/],
    ['1,100 km', 'wide.csv', csv('a,0,0', 'b,1100000,2'), /too far apart/, /^Tree b/],
    ['one zero position among projected ones', 'zero.csv', csv('a,600123,5900456', 'b,0,0', 'c,600125,5900460'), /too far apart/, /^Tree b, recorded at 0,0$/],
    ['a damaged boundary corner', 'corner.geojson', files.boundaryGeoJson(corners(1e24), [5, 5]), /too far apart/, /^A corner of the plot boundary$/],
    ['positions too large to be metres', 'large.csv', csv('a,5e15,5e15', 'b,5e15,5e15'), /too large to be metres/, /^Tree a, recorded at 5e15,5e15$/]]) {
    for (const step of ['check', 'open']) {
      const reply = await upload(step, name, bytes);
      const refusal = reply.json?.refusal;
      check(reply.status === 409 && words.test(refusal?.title) && refusal.details.length <= 2 && refusal.details.some((d) => detail.test(d)) && !LEAK.test(JSON.stringify(refusal)),
        `${title} (${step}) is refused and says where to look`, reply.json ?? reply.text.slice(0, 200));
    }
  }
  check(JSON.stringify(await current()) === settled, 'a refused position leaves the open survey exactly as it was');
  const oneBad = await upload('check', 'one-bad.zip', files.ONE_DAMAGED_PLOT_ZIP);
  same(oneBad.json?.plots?.map((p) => [p.label, p.canOpen]), [['IPlus_Alderwood', true], ['IPlus_Birchfield', false]], 'in an archive only the damaged plot is closed');
  check(/too far apart.*recorded at 12000000000, 10/.test(oneBad.json?.plots?.[1].cannotOpenReason), 'and its line says why', oneBad.json?.plots?.[1]);
  for (const [title, name, bytes, trees] of [
    ['projected metres', 'grid.csv', csv('a,612345.67,5987654.32', 'b,612360.1,5987670.9'), 2],
    ['projected metres with a zone number in front', 'zone.csv', csv('a,32612345.6,5987654.3', 'b,32612360.1,5987670.9'), 2],
    ['positions far below zero', 'minus.csv', csv('a,-2500000,-4100000', 'b,-2499980,-4099990'), 2],
    ['a survey 900 km across', 'region.csv', csv('a,0,0', 'b,900000,2'), 2],
    ['every tree at one point', 'point.csv', csv('a,5,5', 'b,5,5'), 2],
    ['trees a tenth of a millimetre apart', 'tiny.csv', csv('a,5,5', 'b,5.0001,5'), 2],
    ['no positions at all', 'none.csv', csv('a,,', 'b,,'), 2]]) {
    const opened = await upload('open', name, bytes);
    check(opened.status === 200 && opened.json.current.view.observedYear0.trees.length === trees, `${title}: opens with every tree`, opened.text.slice(0, 300));
  }
  for (const [side, words] of [[0.5, /^Less than 1 m²,/], [2, /^4 m²,/], [50, /^0\.25 ha \(2,500 m²\),/]]) {
    const plot = plot0(await upload('check', 'size.geojson', files.boundaryGeoJson([[0, 0], [side, 0], [side, side], [0, side]], [side / 2, side / 2])));
    check(words.test(plot?.sizeText), `a plot ${side} m wide never shows as 0 ha`, plot?.sizeText);
  }
  await upload('open', 'two.zip', files.TWO_PLOT_ZIP, 'IPlus_Alderwood');
  check(JSON.stringify(await current()) === settled, 'the earlier survey is open again for the next checks');

  // The compressed requests fit the HTTP limit. Check both steps independently, including direct open without a preview.
  for (const [name, bytes, code, limit] of [
    ['living.csv', files.manyTreesCsv(3001, 3001), 'CapLivingStemsExceeded', /3,000 living trees/],
    ['records.csv', files.manyTreesCsv(20001), 'CapTotalRecordsExceeded', /20,000 (tree )?records/],
    ['large.zip', files.sizeLimitArchive(true), 'CapUncompressedBytesExceeded', /64 MiB (after unzipping|unzipped)/],
    ['false-size.zip', files.sizeLimitArchive(true, true), 'CapUncompressedBytesExceeded', /64 MiB (after unzipping|unzipped)/]]) {
    for (const step of ['check', 'open']) {
      const reply = await upload(step, name, bytes);
      const refusal = reply.json?.refusal;
      const shown = refusal && [refusal.title, refusal.message, ...refusal.details].join(' ');
      check(reply.status === 409 && refusal?.code === code && limit.test(shown) && /export/i.test(refusal.message)
        && !LEAK.test(shown) && !shown.includes(code), name + ' (' + step + ') gives the typed refusal, limit and remedy', [reply.status, refusal]);
    }
  }
  check(JSON.stringify(await current()) === settled, 'all four limit refusals leave the open survey unchanged');

  // ---- size limits
  const big = Buffer.alloc(LIMIT + 1, 65);
  // The server answers before the request ends, so the request is left unfinished until the answer is in. Sending on
  // regardless would race with the server closing the connection.
  const unfinished = (headers, sent) => new Promise((resolve, reject) => {
    const request = http.request({ host: base.hostname, port: base.port, method: 'POST', path: base.pathname + LOAD + '?step=check&fileName=big.csv', agent: false,
      headers: { Origin: base.origin, 'Content-Type': 'application/octet-stream', ...headers } }, (response) => {
      let text = '';
      response.on('data', (part) => { text += part; });
      response.on('end', () => { resolve({ status: response.statusCode, json: JSON.parse(text) }); request.destroy(); });
    });
    request.on('error', reject);
    if (sent) request.write(sent); else request.flushHeaders();
  });
  for (const [title, reply] of [['says it is too large', await unfinished({ 'Content-Length': LIMIT + 1 }, null)],
    ['does not say its size', await unfinished({ 'Transfer-Encoding': 'chunked' }, big)]]) {
    check(reply.status === 413 && /too large/.test(reply.json.refusal?.title), `a file over 16 MB is refused in plain words when the request ${title}`, reply);
  }
  check((await upload('check', 'full.csv', big.subarray(0, LIMIT))).status === 409, 'a file of exactly 16 MB is read, then refused for its contents');
  const smallLimit = await call('POST', LOAD, { body: Buffer.alloc(40 * 1024, 32), type: 'application/json' });
  check(smallLimit.status === 413, 'the small limit for ordinary requests still holds on the same address', smallLimit.status);

  // ---- request guards run before the file is read
  for (const [title, status, reply] of [
    ['another site’s Origin', 403, upload('open', 'trees.csv', files.TREE_LIST_CSV, undefined, { origin: 'http://evil.example' })],
    ['no Origin', 403, upload('open', 'trees.csv', files.TREE_LIST_CSV, undefined, { origin: null })],
    ['a wrong session token', 404, upload('open', 'trees.csv', files.TREE_LIST_CSV, undefined, { cap: '/s/' + '0'.repeat(64) + '/' })],
    ['a wrong content type', 415, upload('open', 'trees.csv', files.TREE_LIST_CSV, undefined, { type: 'text/csv' })],
    ['an unknown step', 400, upload('save', 'trees.csv', files.TREE_LIST_CSV)],
    ['no file name', 400, upload('check', '', files.TREE_LIST_CSV)],
    ['an unknown extra', 400, call('POST', LOAD + '?step=check&fileName=a.csv&path=x', { body: files.TREE_LIST_CSV, type: 'application/octet-stream' })],
    ['a repeated plot', 400, call('POST', LOAD + '?step=check&fileName=a.csv&plot=a&plot=b', { body: files.TREE_LIST_CSV, type: 'application/octet-stream' })]]) {
    const { status: got, text } = await reply;
    check(got === status, `${title} is refused with ${status}`, [got, text.slice(0, 200)]);
  }
  check(JSON.stringify(await current()) === settled, 'none of those requests touched the open survey');
  for (const path of ['/home/someone/private/trees.csv', 'C:\\Users\\someone\\trees.csv']) {
    const named = await upload('check', path, files.TREE_LIST_CSV);
    check(named.json?.file.name === 'trees.csv' && !named.text.includes('someone'), 'only the file’s name is kept from a full path', named.json?.file);
  }
  const hostile = await upload('check', 'a\u202e\u0007<b>.csv', files.HOSTILE_CSV);
  check(hostile.status === 200 && !/[\u0000-\u001f\u202e]/.test(hostile.json.file.name), 'control and direction characters are removed from a file name', hostile.json?.file);

  // ---- read-only while a survey is open, even for a complete file the engine could simulate
  const complete = await upload('open', 'complete.geojson', files.COMPLETE_CSV_AS_GEOJSON);
  check(complete.status === 200 && complete.json.inspection.canAdvanceTime !== true && complete.json.current.view.canAdvanceTime === false, 'a complete file still opens read-only', complete.json?.inspection);
  const source = (name) => readFileSync(join(LAB_ROOT, 'src/Ui', name), 'utf8');
  const allowedText = source('MultiWoodlandInspection.cs').match(/InspectionAllowedPosts =[\s\S]*?\};/)[0];
  const allowed = new Set([...allowedText.matchAll(/"(api\/[^"]+)"/g)].map((m) => m[1]));
  const posts = readdirSync(join(LAB_ROOT, 'src/Ui')).filter((f) => /^Multi.*\.cs$/.test(f) && f !== 'MultiApi.UnityBridge.cs')
    .flatMap((f) => [...source(f).matchAll(/routes\.Add\("(api\/multi\/[^"]+)", new\("POST"/g)].map((m) => m[1])).filter((route) => !allowed.has(route));
  const open = [];
  for (const route of posts) {
    const reply = await post(route, {});
    if (reply.status !== 409 || reply.json?.refusal?.code !== 'WoodlandInspectionReadOnly') open.push([route, reply.status]);
  }
  check(posts.length >= 30 && posts.includes('api/multi/year/advance') && posts.includes('api/multi/save') && open.length === 0, `all ${posts.length} requests that could change the woodland are refused while a survey is open`, open);
  const builtIn = await post(LOAD, { plotId: 'IPlus_Donadea_MHF_2' });
  check(builtIn.status === 200 && builtIn.json.upload === undefined && (await current()).upload === undefined, 'a built-in plot still loads as before, with no trace of the uploaded file', builtIn.text.slice(0, 200));

  // ---- requests that overlap or are cut off
  const names = Array.from({ length: 6 }, (_, i) => 'file' + i + '.csv');
  const overlap = await Promise.all(names.map((name, i) => upload('open', name, Buffer.from(`tree_id,x_m,z_m\nONLY-${i},${i},1\n`))));
  check(overlap.every((r, i) => r.status === 200 && r.json.upload.file.name === names[i] && r.json.current.view.observedYear0.trees[0].sourceTreeId === 'ONLY-' + i), 'overlapping uploads each get their own file back');
  const last = await current();
  check(last.current.view.observedYear0.trees[0].sourceTreeId === 'ONLY-' + last.upload.file.name.match(/\d/)[0], 'the survey left open matches its file name', last.upload.file.name);
  await exit();
  await new Promise((resolve) => {
    const request = http.request({ host: base.hostname, port: base.port, method: 'POST', path: base.pathname + LOAD + '?step=open&fileName=cut.csv', agent: false,
      headers: { Origin: base.origin, 'Content-Type': 'application/octet-stream', 'Content-Length': files.TREE_LIST_CSV.length } });
    request.on('error', resolve);
    request.write(files.TREE_LIST_CSV.subarray(0, 60));
    setTimeout(() => request.destroy(new Error('cut off')), 150);
  });
  await new Promise((resolve) => setTimeout(resolve, 200));
  check((await current()).inspection.active === false, 'an upload that is cut off opens nothing');

  // Keep the large replies separate and release each survey before opening the next one.
  for (const [name, bytes, count] of [['living.csv', files.manyTreesCsv(3000, 3000), 3000],
    ['records.csv', files.manyTreesCsv(20000), 20000], ['exact.zip', files.sizeLimitArchive(), 1]]) {
    const checked = await upload('check', name, bytes);
    check(checked.status === 200 && plot0(checked)?.treeCount === count && plot0(checked).canOpen,
      name + ' at the limit lists the whole plot', checked.text.slice(0, 250));
    const opened = await upload('open', name, bytes);
    check(opened.status === 200 && opened.json.current.view.observedYear0.trees.length === count
      && opened.json.inspection.canAdvanceTime === false, name + ' at the limit opens read-only without truncation', opened.text.slice(0, 250));
    await exit();
  }

  // ---- large files stay quick enough to use
  const began = Date.now();
  const archive = await upload('check', 'large.zip', files.manyPlotsArchive(60, 300));
  const took = Date.now() - began;
  console.log('INFO 60 plots of 300 trees listed in ' + took + ' ms');
  const waiting = archive.json?.plots.find((p) => !p.described);
  check(archive.status === 200 && archive.json.plots.length === 60 && waiting && took < 30000, 'a large archive lists all 60 plots and leaves some to be counted when picked', took);
  const later = await upload('check', 'large.zip', files.manyPlotsArchive(60, 300), waiting?.plotId);
  check(plot0(later)?.described === true && plot0(later).plotId === waiting.plotId && plot0(later).treeCount === 300, 'one of those is counted when it is picked', plot0(later));
  await unchanged('at the end');
}, { label: 'survey-api' });

console.log(`\nSURVEY-UPLOAD-API ${failures.length === 0 ? 'PASS' : 'FAIL'}: ${passes} passed, ${failures.length} failed`);
for (const failure of failures) console.log('  ' + failure);
process.exit(failures.length === 0 ? 0 : 1);
