// Run against the Release UI with a fresh fixture, process and Chromium profile per viewport.
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromiumVersion, makeScratch, pause, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';

const [directory, ...sizes] = process.argv.slice(2);
assert.ok(directory, 'Supply an external evidence directory');
const out = resolve(directory);
await mkdir(out, { recursive: true });
console.log(chromiumVersion());
const store = expr => "import('./multi/store.js').then(m => { const s=m.state; return " + expr + "; })";
const marks = expr => "import('./multi/map/view25d/adapter.js').then(m => { const d=m.getActiveView25dDiagnostics(); return " + expr + "; })";
const pane = name => '[data-pane-button="' + name + '"]';
const kinds = ['crop', 'habitat', 'removal'];

async function key(p, name) {
  const vk = name.toUpperCase().charCodeAt(0);
  for (const type of ['rawKeyDown', 'keyUp']) await p.cdp.send('Input.dispatchKeyEvent', {
    type, key: name, code: 'Key' + name.toUpperCase(), windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await pause(120);
}

async function layout(p) {
  const sizes = await p.js(`(() => {
    const nav = document.querySelector('.side .view-tabs'), side = document.querySelector('#side');
    const tabs = [...nav.querySelectorAll(':scope > button')];
    const rects = tabs.map(b => b.getBoundingClientRect());
    return [side.offsetWidth, document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight,
      document.body.scrollWidth - innerWidth, nav.scrollWidth - nav.clientWidth, tabs.length,
      new Set(rects.map(r => r.y)).size, rects.every(r => r.right <= side.getBoundingClientRect().right),
      tabs.every(b => b.scrollWidth <= b.clientWidth && getComputedStyle(b).whiteSpace === 'nowrap')];
  })()`);
  assert.deepEqual(sizes, [p.width === 1920 ? 380 : 320, 0, 0, 0, 0, 5, 1, true, true]);
}

// The test prepares a sample through real commands. The page reads it through the ordinary refresh path.
async function prepare(url, id, manual) {
  const call = async (path, body) => {
    const res = await fetch(new URL('api/multi/' + path, url), { method: body ? 'POST' : 'GET',
      headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    assert.equal(res.status, 200, path + ' ' + JSON.stringify(data.refusal));
    return data.view;
  };
  let view = await call('view');
  const command = async (path, body = {}) => {
    const { source, sessionId, planStateRevision } = view;
    view = await call(path, { fence: { source, sessionId, planStateRevision }, ...body });
  };
  const pick = (areaId, n) => ({ areaId, treeId: view.areas.find(a => a.areaId === areaId).trees[n].treeId });
  await command('crop/mark', pick(id, 1));
  await command('habitat/mark', pick(id, 2));
  if (manual) {
    await command('crop/mark', pick(manual, 5));
    await command('habitat/mark', pick(manual, 6));
  }
  for (const n of [3, 4]) await command('pending/add', { ...pick(id, n), reason: 'Sample thinning' });
  await command('plan/approve');
  const { planId, executionKey } = view.approved;
  await command('plan/execute', { planId, executionKey });
  return { view, advance: async () => {
    view = await call('view');
    await command('year/advance', { consentToCancelWork: false });
    return view;
  } };
}

async function run(p, url, pass) {
  const shot = name => p.shot(join(out, p.tag + '-' + name + '.png'));
  const refresh = () => p.js("import('./multi/commands.js').then(m=>m.reread(true))");
  const results = async () => {
    await p.click('#side-more');
    await p.click('#side-more-menu ' + pane('history'));
    await layout(p);
  };
  await p.wait("document.getElementById('intro-screen').open");
  for (let i = 0; i < 2; i++) await p.click('[data-intro-page="' + i + '"] [data-intro-next]');
  await p.click('[data-intro-page="2"] [data-intro-begin]');
  await p.wait(store('s.view && !s.busy'), 'start menu ready');
  await pause(900);
  for (const n of [2, 5]) {
    const preset = n === 2 ? 'scenario-1-replica' : 'sitka-plantation-5';
    if (n > 2) await p.click('#menu-open');
    await p.click('#woodland-open');
    await p.click('[data-d1-preset="' + preset + '"]');
    await p.click('#demo1-create');
    if (n > 2) await p.click('#demo1-replace');
    await p.wait(store((n === 2 ? 'm.isScenarioOneReplica()' : 'm.allAreas().length === 5') + ' && !s.busy'), preset, 90000);
    await p.wait(marks('Boolean(d?.mounted && d.camera)'), 'stand mounted', 90000);
    await p.wait("!document.querySelector('.view25d-veil')", 'uncovered stand', 60000);
    const ids = await p.js(store('m.allAreas().map(a=>a.areaId)'));
    assert.equal(ids.length, n);
    await p.click(pane('rack'));
    const focus = async i => {
      await p.wait(store('s.activeRackId === ' + JSON.stringify(ids[i]) + ' && !s.busy'), 'focus ' + i);
      assert.equal(await p.js("document.querySelector('#rack-selector [aria-pressed=true]').dataset.rackFocus"), ids[i]);
      assert.equal(await p.js(marks('d.standMarks().border')), 'rack-border:' + ids[i]);
      assert.equal(await p.js("document.querySelector('#active-rack').innerText"), 'Active Rack ' + (i + 1));
    };
    await focus(0);
    await key(p, 'q'); await focus(n - 1);
    await key(p, 'e'); await focus(0);
    await p.click('#rack-selector button:nth-child(2)'); await focus(1);
    await key(p, 'q'); await focus(0);
    await layout(p);
    const a = await p.js(store('m.currentArea()'));
    const cover = await p.js(store('m.s4Area(s.areaId).canopy.geometricCoverFraction'));
    const text = await p.js("document.querySelector('#rack-readings').innerText");
    for (const value of [a.areaHa.toFixed(3), a.stand.livingCount, a.stand.stemsPerHa.toFixed(0),
      a.stand.basalAreaM2PerHa.toFixed(1), a.stand.quadraticMeanDbhCm.toFixed(1), ((1 - cover) * 100).toFixed(1) + '%'])
      assert.ok(text.includes(String(value)), text + ' expected ' + value);
    pass(n + ' racks, width, tabs, no page overflow, selector, Q/E wrap, inventory and condition');
    const filters = async (crop, habitat) => {
      // The halos redraw after the rack switch or candidate read settles, so compare until they agree (at most ~10 s).
      const read = async () => [await p.js(store(`['crop','habitat'].map((k,i)=>[${crop},${habitat}][i] ? s.candidates[k].filter(c=>c.areaId===s.areaId).map(c=>c.treeId).sort() : [])`)),
        await p.js(marks("['crop','habitat'].map(k=>d.management.candidates[k].map(c=>c.treeId).sort())"))];
      let [expected, drawn] = await read();
      for (let i = 0; i < 50 && JSON.stringify(drawn) !== JSON.stringify(expected); i++) { await pause(200); [expected, drawn] = await read(); }
      assert.deepEqual(drawn, expected, JSON.stringify(await p.js(store('({ filter: s.candidateFilter, active: s.activeRackId, area: s.areaId, et: Boolean(s.extendTreatment?.open), key: s.candidates?.key === m.rootKey(), pending: s.candidates?.pending })'))));
      for (const [k, on] of Object.entries({ crop, habitat })) {
        assert.equal(await p.js("document.getElementById('cand-" + k + "-toggle').getAttribute('aria-pressed')"), String(on));
      }
    };
    // Wave 4 review cleanup (F-01): the Rack tab has no candidate switches any more. They live only in Overlays, where they
    // are mutually exclusive (turning one on turns the other off), and the halos always follow the active rack.
    assert.equal(await p.js("document.querySelectorAll('#rack-crop, #rack-habitat, #pane-rack button.cand-crop, #pane-rack button.cand-habitat').length"), 0);
    await p.click('#overlays-toggle');
    await p.click('#cand-crop-toggle');
    await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidate lists');
    await filters(true, false);
    await p.click('#cand-habitat-toggle');
    await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidate lists');
    await filters(false, true);
    await p.click('#cand-crop-toggle');
    await p.click('#overlays-close');
    await filters(true, false);
    // The switches follow the player across racks. Only the active rack gets the selected rings.
    await key(p, 'e'); await focus(1); await filters(true, false);
    await p.click('#overlays-toggle');
    await p.click('#cand-habitat-toggle');
    await p.click('#overlays-close');
    await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidate lists');
    await filters(false, true);
    await key(p, 'q'); await focus(0); await filters(false, true);
    await p.click('#overlays-toggle');
    await p.click('#cand-crop-toggle');
    await p.click('#overlays-close');
    await filters(true, false);
    await shot('rack-' + n);
    pass(n + ' racks, shared exclusive Overlays switches and actual halos scoped to the active rack');
    await results();
    assert.equal(await p.js("document.querySelectorAll('[data-recovery]').length"), n);
    assert.ok(await p.js("document.querySelector('#recovery').innerText.includes('No thinning cut recorded yet')"));
    const sample = await prepare(url, ids[0], n > 2 ? ids[1] : null);
    await refresh();
    await p.wait(store('s.view.events.length > 0 && s.candidates?.key === m.rootKey()'), 'executed sample');
    pass(n + ' racks, no cut state and successful real thinning');
    const preview = async () => {
      await p.click('#extend-tab');
      assert.deepEqual(await p.js(marks('[d.management.candidates.crop.length,d.management.candidates.habitat.length]')), [0, 0]);
      assert.equal(await p.js("document.querySelector('#pane-plan #extend-treatment, #pane-extend :is(#execute, #plan-metrics, #pending-areas)')"), null);
      // Wave 4: opening Extend reads the engine's proposal at once (no Preview click; #extend-preview is only Try again).
      assert.equal(await p.js("document.getElementById('extend-preview').hidden"), true);
      await p.wait(store('s.extendTreatment?.preview && !s.extendTreatment.pending'), 'automatic preview');
      await layout(p);
      assert.equal(await p.js("document.querySelectorAll('[data-extend-rack]').length"), n - 1);
      const copy = await p.js("document.querySelector('#extend-result').innerText");
      for (const term of ['Live mix', 'stems/ha', 'Mean DBH', 'Soil moisture', 'Unclassified']) assert.ok(copy.includes(term), copy);
    };
    const compare = async () => {
      await p.wait(store('!s.extendTreatment.pending'), 'keyed selection');
      const et = await p.js(store('s.extendTreatment'));
      const targets = et.preview?.targets ?? [];
      assert.deepEqual(targets.map(t => t.rackId), et.ids);
      const drawn = await p.js(marks('d.management.extendPreview'));
      const counts = [];
      for (const kind of kinds) {
        const expected = targets.flatMap(t => (kind === 'removal' ? t.removals.map(r=>r.treeId) : t[kind+'TreeIds']).map(id=>t.rackId+'|'+id)).sort();
        assert.deepEqual(drawn[kind].map(c=>c.areaId+'|'+c.treeId).sort(), expected);
        assert.equal(await p.js("parseInt(document.querySelector('[data-subtotal=" + kind + "]').textContent)"), expected.length);
        counts.push(expected.length);
      }
      console.log('Selected', et.ids.length, 'Crop/Habitat/removal', counts);
      assert.equal(await p.js("document.querySelector('#extend-accept').disabled"), !counts.some(Boolean));
      return et;
    };
    await preview();
    const initial = await compare();
    assert.ok(kinds.every(k => initial.preview['proposed' + (k === 'removal' ? 'Removal' : k === 'crop' ? 'CropTree' : 'HabitatTree') + 'Count'] > 0));
    await shot('extend-' + n);
    const exclude = n === 2 ? '[data-include-rack]:checked' : '.extend-target:nth-child(2) [data-include-rack]:checked';
    await p.click(exclude);
    const partial = await compare();
    assert.equal(partial.ids.length, initial.ids.length - 1);
    if (n > 2) {
      for (const field of ['proposedCropTreeCount', 'proposedHabitatTreeCount', 'proposedRemovalCount'])
        assert.ok(partial.preview[field] < initial.preview[field], field + ' reduced');
    }
    await p.click('#extend-dismiss');
    await filters(true, false);
    await preview();
    await p.click(pane('rack'));
    await filters(true, false);
    pass(n + ' racks, real proposals, totals, exclusion and candidate restoration on Dismiss and leave');
    if (n === 2) {
      await sample.advance();
      const now = await sample.advance();
      await refresh();
      await results();
      const cut = now.events[0].areas.find(a => a.areaId === ids[0]);
      const current = now.areas.find(a=>a.areaId === ids[0]).stand;
      const annual = now.annualHistory[0].areas.find(a=>a.areaId === ids[0]).after;
      const values = await p.js("[...document.querySelectorAll('#recovery circle')].map(c=>Number(c.dataset.value))");
      assert.deepEqual(values, [cut.before.basalAreaM2PerHa, cut.after.basalAreaM2PerHa, annual.basalAreaM2PerHa, current.basalAreaM2PerHa]);
      console.log('Before, post-cut, annual, now', values);
      const html = await p.js("document.querySelector('#pane-history').innerHTML");
      const tiles = await p.js("[...document.querySelectorAll('#recovery .rack-tiles strong')].map(e=>e.textContent)");
      assert.equal(tiles[1], String(cut.fells.length));
      const open = await p.js(store('(1-m.s4Area(s.areaId).canopy.geometricCoverFraction)*100'));
      assert.equal(await p.js("document.querySelector('#recovery .crown-space strong').textContent"), open.toFixed(1) + '%');
      assert.doesNotMatch(html, /Executed work events|MA-[A-Z]-\d+|R\d+-\d+/);
      for (const item of ['Stems removed', 'Crown space open now', (current.quadraticMeanDbhCm - cut.before.quadraticMeanDbhCm).toFixed(2) + ' cm'])
        assert.ok(html.includes(item), item);
      await shot('results');
      pass('exact event, annual and current chart, tiles and no serial codes in Results DOM');
    } else {
      await preview();
      await p.click(exclude);
      await p.wait(store('!s.extendTreatment.pending'), 'target deselected');
      const et = await compare();
      assert.deepEqual(et.ids, partial.ids);
      await p.click('#extend-accept');
      await p.wait(store('s.view.pending.length > 0 && !s.busy'), 'applied proposals', 60000);
      const after = await p.js(store('s.view'));
      const requests = p.cdp.events.filter(e => e.method === 'Network.requestWillBeSent' && e.params.request.url.includes('/extend-treatment/'));
      const [prev, accept] = requests.slice(-2).map(e => JSON.parse(e.params.request.postData));
      assert.deepEqual(prev.targetRackIds, et.ids);
      assert.deepEqual(accept, { ...prev, previewKey: et.preview.previewKey });
      assert.deepEqual(accept.fence, et.preview.fence);
      assert.equal(after.approved, null);
      assert.equal(after.source.ecologicalYear, sample.view.source.ecologicalYear);
      assert.equal(after.events.length, sample.view.events.length);
      assert.deepEqual(after.pending.map(o=>o.treeId).sort(), et.preview.targets.flatMap(t=>t.removals.map(r=>r.treeId)).sort());
      for (const a of after.areas) {
        const before = sample.view.areas.find(b=>b.areaId === a.areaId);
        const t = et.preview.targets.find(b=>b.rackId === a.areaId);
        for (const k of ['cropTreeIds','habitatTreeIds']) assert.deepEqual(a[k].sort(), [...before[k], ...(t?.[k] ?? [])].sort());
      }
      await layout(p);
      pass('selected key and fence, manual marks preserved, only selected marks and pending Fells, no approval or execution');
    }
  }
  assert.deepEqual(p.problems(), []);
  pass('zero console, page and load errors');
}

for (const size of sizes.length ? sizes : ['1280x720', '1920x1080']) {
  const [width, height] = size.split('x').map(Number);
  const scratch = await makeScratch();
  let passed = 0;
  const pass = label => console.log('PASS', size, ++passed, label);
  try {
    await withServer(scratch, size, async url => {
      assert.ok(!['33767','43649','46593'].includes(new URL(url).port));
      await withPage(scratch, width, height, size, url + '?unlock=builder', async p => {
        try { await run(p, url, pass); }
        catch (e) { await p.shot(join(out, size + '-failure.png')); console.error(p.problems()); throw e; }
      }, out, { webgl: true });
    }, (ok, label, details) => { assert.ok(ok, JSON.stringify(details)); pass(label); });
  } catch (error) {
    process.exitCode = 1;
    console.error('FAIL', size, error);
  } finally { await rm(scratch, { recursive: true, force: true }); }
}
