// Wave 4 Stage 1 playtest fixes: one headless Chromium journey per viewport, from the opening screen to Stage 1 complete.
// Build the Release UI first. Usage (from the lab):
//   CCF_ANGLE=gl node tests/wave4-stage1-fixes/drive-wave4.mjs OUT 1920x1080 1280x720
// Reuses the shared tutorial harness (fresh server, fresh browser profile, page-problem capture) that the Stage 1 ladder
// driver uses. Screenshots and the page-problem logs go to OUT (an external evidence folder, never the repository).
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { LESSON, FAST_RHYTHM } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { chromiumVersion, makeScratch, until, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';

const [directory, ...requested] = process.argv.slice(2);
assert.ok(directory, 'provide a directory for screenshots and browser logs');
const sizes = requested.length ? requested : ['1920x1080', '1280x720'];
const json = JSON.stringify;
const moduleAt = (name) => `await import(new URL(${json('multi/' + name)}, location.href))`;
const readStore = (body) => `(async () => { const m = ${moduleAt('store.js')}; const s = m.state; return ${body}; })()`;
const diag = (body) => `(async () => { const a = ${moduleAt('map/view25d/adapter.js')}; const d = a.getActiveView25dDiagnostics(); return ${body}; })()`;
const stepSelector = '#learn-step [data-tutorial-step-id]';

async function play(p, check, output) {
  const { click, js, wait, idle, cdp } = p;
  const shot = (label) => p.shot(join(output, p.tag + '-' + label + '.png'));
  const step = () => js(`document.querySelector(${json(stepSelector)})?.dataset.tutorialStepId`);
  const waitStep = (id) => wait(`document.querySelector(${json(stepSelector)})?.dataset.tutorialStepId === ${json(id)}`, 'tutorial step ' + id, 40000);
  const shown = (selector) => `Boolean(document.querySelector(${json(selector)})?.checkVisibility())`;
  const selected = () => js(readStore('m.selectedId()'));
  const pending = () => js(readStore('s.view.pending'));
  const rev = () => js(readStore('s.view.source.workRevision'));
  const zoom = () => js(diag('d.camera.zoom'));
  async function key(name, shift = false) {
    const code = name === ' ' ? 'Space' : name.length > 1 ? name : /^\d$/.test(name) ? 'Digit' + name : 'Key' + name.toUpperCase();
    const vk = { Tab: 9, Escape: 27, ' ': 32 }[name] ?? name.toUpperCase().charCodeAt(0);
    const event = { key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: shift ? 8 : 0 };
    await cdp.send('Input.dispatchKeyEvent', { ...event, type: 'rawKeyDown' });
    await cdp.send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
  }
  async function noOverflow(label) {
    const d = await js(`({ width: innerWidth, doc: document.documentElement.scrollWidth, body: document.body.scrollWidth, scroll: scrollX,
      dock: [...document.querySelectorAll('#tutorial-dock .tutorial-step, #tutorial-dock .tutorial-rhythm, #tutorial-dock .tutorial-tag-key')]
        .filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1).map(n => n.className) })`);
    assert.deepEqual(d, { width: p.width, doc: p.width, body: p.width, scroll: 0, dock: [] }, label + ' overflow');
  }
  // Every control badge in the dock is a 20 px cut-corner icon with a text label; no raw key names are left undecorated.
  async function auditIcons(label) {
    const r = await js(`(() => {
      const dock = document.querySelector('#tutorial-dock');
      const icons = [...dock.querySelectorAll('svg[data-tutorial-icon]')];
      const broken = icons.filter(i => i.getAttribute('aria-hidden') !== 'true' || i.getAttribute('height') !== '20' ||
        !i.parentElement.querySelector('span')?.textContent.trim() || (i.checkVisibility() && i.getBoundingClientRect().height !== 20));
      const raw = [];
      const walker = document.createTreeWalker(dock, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement.closest('svg, .tutorial-control, [data-no-controls], .tutorial-lesson-name, summary')) continue;
        if (/(?<=^|\\s)[+−](?=\\s|$)|\\barrow keys\\b|\\b(Tab|Spacebar|W A S D|[TQE])\\b/.test(node.data)) raw.push(node.data);
      }
      return { names: icons.map(i => i.dataset.tutorialIcon), broken: broken.map(i => i.outerHTML.slice(0, 80)), raw };
    })()`);
    assert.deepEqual(r.broken, [], label + ' broken icons');
    assert.deepEqual(r.raw, [], label + ' undecorated control names');
    return r.names;
  }
  async function tabTo() {
    await idle();
    await wait(readStore('!s.busy && !s.batch && !s.queueRunning && (!(s.candidateFilter.crop || s.candidateFilter.habitat) || s.candidates?.key === m.rootKey())'), 'ready for Tab', 45000);
    const before = await selected();
    await key('Tab');
    return until(async () => { const now = await selected(); return now && now !== before ? now : null; }, 'Tab selected the next tree', 35000);
  }
  const focusInDock = () => js(`Boolean(document.activeElement?.closest('#tutorial-dock, #side'))`);
  async function overlaysSwitch(kind) {
    if (await js(`document.getElementById('overlays-panel').hidden`)) await click('#overlays-toggle');
    await click('#cand-' + kind + '-toggle');
  }

  // ---- opening screen -> Stage 1 ----
  await wait(`document.getElementById('intro-screen').open`, 'opening introduction');
  for (let page = 0; page < 2; page++) await click(`[data-intro-page="${page}"] [data-intro-next]`);
  await click('[data-intro-page="2"] [data-intro-begin]');
  await click('#start-guided');
  await click('[data-briefing-begin]');
  await waitStep('camera');
  await wait(`document.querySelector('#view25d-host canvas')`, 'live stand canvas', 90000);
  await wait("!document.querySelector('.view25d-veil') && document.getElementById('opening-veil').hidden", 'uncovered stand', 60000);
  await wait(readStore('s.scenarioOneWoodland && s.view.areas.length === 2'), 'two-rack starter', 40000);
  const [rack1, rack2] = await js(readStore('m.allAreas().map((rack) => rack.areaId)'));

  // ---- 1. Step 1 + / − icons; zero missing icons; 13 steps ----
  const total = await js(`+document.querySelector('#learn-step .tutorial-progress').dataset.stepTotal`);
  assert.equal(total, 13);
  assert.equal(LESSON.steps.length, 13);
  const step1 = await auditIcons('Step 1');
  for (const name of ['plus', 'minus', 'arrow-up', 'arrow-left', 'arrow-down', 'arrow-right', 'w', 'a', 's', 'd', 't', 'q', 'e']) {
    assert.ok(step1.includes(name), 'Step 1 draws the ' + name + ' key');
  }
  const plusGlyph = await js(`document.querySelector('#tutorial-dock svg[data-tutorial-icon="plus"] text').textContent`);
  assert.equal(plusGlyph, '+');
  assert.match(await js(`document.querySelector('#tutorial-dock svg[data-tutorial-icon="plus"] path').getAttribute('d')`), /^M1 6 6 1H/, 'cut-corner outline');
  await noOverflow('Step 1');
  await shot('1-step1-icons');
  check('1 Step 1 draws + and − (and the arrow keys) as cut-corner key icons; zero missing or undecorated icons; 13 steps');
  const allNames = new Set(step1);
  for (const id of ['observe', 'trees', 'crop']) {
    await click('#tutorial-continue');
    await waitStep(id);
    (await auditIcons(id)).forEach((n) => allNames.add(n));
  }

  // ---- 2. Overlays cue, active-rack label and border, no Rack-tab switches, exclusive Overlays switches ----
  await wait(`document.querySelector('#overlays-toggle.tutorial-spotlight')`, 'Overlays carries the Crop cue');
  assert.equal(await js("document.querySelectorAll('.tutorial-spotlight').length"), 1);
  assert.equal(await js(`document.querySelector('[data-pane-button="tree"]').matches('.next-action, .tutorial-spotlight')`), false, 'Tree tab is not highlighted');
  await shot('2a-overlays-cue');
  await click('[data-pane-button="rack"]');
  async function checkRack(id, number) {
    await wait(diag(`d.standMarks().border === 'rack-border:' + ${json(id)}`), 'active rack border');
    assert.equal(await js("document.getElementById('active-rack').innerText"), 'Active Rack ' + number);
    assert.equal(await js("document.querySelector('#rack-selector [aria-pressed=true]').dataset.rackFocus"), id);
  }
  await checkRack(rack1, 1);
  assert.equal(await js(`document.querySelectorAll('#pane-rack button.cand-crop, #pane-rack button.cand-habitat, #rack-crop, #rack-habitat').length`), 0, 'no candidate switches in the Rack tab');
  assert.doesNotMatch(await js(`document.getElementById('pane-rack').innerText`), /Crop Candidates|Habitat Candidates/);
  await shot('2b-rack1-boundary');
  await key('e');
  await wait(readStore('s.areaId === ' + json(rack2)), 'Rack 2 active');
  await checkRack(rack2, 2);
  await shot('2c-rack2-boundary');
  await key('q');
  await wait(readStore('s.areaId === ' + json(rack1)) , 'Rack 1 again');
  await checkRack(rack1, 1);
  await overlaysSwitch('crop');
  await wait(readStore('s.candidateFilter.crop && !s.candidateFilter.habitat'), 'crop on');
  await click('#cand-habitat-toggle');
  await wait(readStore('!s.candidateFilter.crop && s.candidateFilter.habitat'), 'Habitat on turns Crop off');
  assert.equal(await js(`document.getElementById('cand-crop-toggle').getAttribute('aria-pressed')`), 'false');
  await shot('2d-overlays-exclusive');
  await click('#cand-crop-toggle');
  await wait(readStore('s.candidateFilter.crop && !s.candidateFilter.habitat && s.candidates?.key === m.rootKey()'), 'Crop on turns Habitat off');
  assert.equal(await js(`document.getElementById('cand-habitat-toggle').getAttribute('aria-pressed')`), 'false');
  await click('#overlays-close');
  check('2 Overlays cued; Rack 1 and Rack 2 labels, selectors and borders agree; no Rack-tab switches; Overlays Crop/Habitat exclusive');

  // ---- 4b. Tab moves through the card until focus returns to the map ----
  await click('#tutorial-show-how');
  assert.equal(await js(`document.activeElement?.id`), 'tutorial-show-how');
  const beforeTab = await selected();
  await key('Tab');
  assert.equal(await selected(), beforeTab);
  assert.equal(await focusInDock(), true, 'Tab from a tutorial button moves through the card');
  await js("document.getElementById('view25d-host').focus()");
  const firstTab = await tabTo();
  assert.equal(await js(`Boolean(document.activeElement?.closest('#view25d-host'))`), true, 'the map holds focus');
  const second = await tabTo();
  assert.notEqual(second, firstTab);
  assert.equal(await focusInDock(), false);
  await key('Tab', true);
  await until(async () => (await selected()) === firstTab ? true : null, 'Shift+Tab steps back', 20000);
  assert.equal(await focusInDock(), false);
  // A text field keeps normal Tab.
  await js(`document.getElementById('tree-search')?.focus()`);
  if (await js(`document.activeElement?.id === 'tree-search'`)) {
    const sel = await selected();
    await key('Tab');
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(await selected(), sel, 'Tab from a text field moves focus, not the tree');
    assert.notEqual(await js(`document.activeElement?.id`), 'tree-search');
  }
  await shot('4b-tab-guard');

  // ---- Retain a Rack 1 candidate (Tree tab) -> competitors -> Step 6 ----
  await click('[data-pane-button="tree"]');
  await wait(readStore('m.livingIn(s.areaId, m.selectedId())'), 'a selected Rack 1 tree');
  await wait("Boolean(document.getElementById('tutorial-example'))", 'release example ready', 45000);
  await click('#crop-button');
  await waitStep('competitors');
  await waitStep('mark');
  (await auditIcons('mark')).forEach((n) => allNames.add(n));

  // ---- 3. Step 6 copy and the field-tag key ----
  const card6 = await js(`document.querySelector(${json(stepSelector)}).innerText`);
  assert.doesNotMatch(card6, /style one|Style 1/i);
  assert.match(card6, /Read the field tags/);
  assert.equal(await js(`+document.querySelector('#learn-step .tutorial-progress').dataset.stepIndex`), 6);
  const key6 = await js(`(() => { const k = document.querySelector('[data-tutorial-tag-key]'); return k && k.checkVisibility() ? {
    ranks: k.querySelectorAll('.tutorial-tag-rank').length, stems: [...k.querySelectorAll('[data-tag-item] svg path[d]')].length,
    crowns: ['upper','level','below'].filter(c => k.querySelector('[data-tag-item="' + c + '"] svg')).length,
    shields: k.querySelectorAll('[data-tag-item="Crop Candidate"] svg, [data-tag-item="Habitat Candidate"] svg').length,
    sample: Boolean(k.querySelector('svg.field-tag')), text: k.innerText } : null; })()`);
  assert.ok(key6, 'the field-tag key is shown');
  assert.equal(key6.ranks, 5);
  assert.equal(key6.crowns, 3);
  assert.equal(key6.shields, 2);
  assert.ok(key6.sample);
  assert.match(key6.text, /Red → Orange → Yellow/);
  assert.match(key6.text, /A · straight[\s\S]*B · sweep[\s\S]*C · coarse wolf/);
  await noOverflow('Step 6');
  await shot('3a-step6-tag-key');

  // ---- 4a/8. T keeps the exact zoom and centres the selected tree ----
  await wait(diag('!d.camera.snap.animating'), 'camera settled');
  await click('#zoom-in');
  const zoomBefore = await zoom();
  await key('t');
  await wait(diag('d.camera.overhead && !d.camera.snap.animating && d.camera.elevationDeg > 89.9'), 'overhead settled');
  const zoomAfter = await zoom();
  assert.equal(zoomAfter, zoomBefore, 'T keeps the zoom');
  const centred = await js(`(async () => { const m = ${moduleAt('store.js')}; const g = ${moduleAt('map/view25d/geometry.js')};
    const a = ${moduleAt('map/view25d/adapter.js')}; const t = m.treeIn(m.state.areaId, m.selectedId()); const c = a.getActiveView25dDiagnostics().camera;
    return { dx: Math.abs(c.target[0] - t.xm), dz: Math.abs(c.target[2] - g.sceneZFromWorldZ(t.zm)) }; })()`);
  assert.ok(centred.dx < 0.05 && centred.dz < 0.05, 'overhead centres the selected tree ' + json(centred));
  check(`4 T keeps the zoom (${zoomBefore} → ${zoomAfter}) and centres the selected tree`);

  // ---- 5. Map field tags: one fixed compact size at every zoom, anchored to their tree ----
  await wait(`document.querySelectorAll('.field-tags button:not([hidden])').length > 0`, 'overhead field tags', 30000);
  const measure = () => js(`[...document.querySelectorAll('.field-tags button')].filter(b => !b.hidden).map(b => {
    const r = b.getBoundingClientRect(), host = document.getElementById('view25d-host').getBoundingClientRect();
    return { rank: +b.dataset.rank, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
      off: Math.max(Math.abs(r.left - host.left + r.width / 2 - +b.dataset.anchorX), Math.abs(r.top - host.top + r.height / 2 - +b.dataset.anchorY)) }; })`);
  const levels = [];
  const record = async (label) => { await new Promise((r) => setTimeout(r, 400)); levels.push({ label, zoom: await zoom(), tags: await measure() }); };
  await record('start');
  await shot('3b-tags-zoom-start');
  await click('#zoom-in'); await record('in-1');
  await click('#zoom-in'); await record('in-2');
  await shot('3c-tags-zoom-in');
  for (let i = 0; i < 4; i++) await click('#zoom-out');
  await record('out-2');
  await click('#zoom-out'); await record('out-3');
  await shot('3d-tags-zoom-out');
  const zooms = new Set(levels.map((l) => l.zoom));
  assert.ok(zooms.size >= 4, 'measured at four or more zoom levels ' + json([...zooms]));
  const sizeByRank = new Map();
  for (const { tags } of levels) {
    assert.ok(tags.length > 0);
    for (const t of tags) {
      assert.equal(t.h, 20, 'compact 20 px tag height');
      if (!sizeByRank.has(t.rank)) sizeByRank.set(t.rank, t.w);
      assert.equal(t.w, sizeByRank.get(t.rank), 'tag ' + t.rank + ' keeps its width at every zoom');
      assert.ok(t.off <= 1, 'tag ' + t.rank + ' sits on its own tree (offset ' + t.off + ' px)');
    }
  }
  check(`3 Step 6 field-tag key; map tags 20 px high, constant width and on their tree at zoom ${[...zooms].join(', ')}`);
  levels.forEach((l) => console.log(`  [${p.tag}] zoom ${l.zoom}: ` + l.tags.map((t) => `#${t.rank} ${t.w}x${t.h} off ${t.off}`).join(' · ')));

  // ---- first release, Habitat Tree, straight on to Finish Rack 1 ----
  await click('.comp-rows input[data-draft]:not(:disabled)');
  await click('#add-button');
  await waitStep('habitat');
  (await auditIcons('habitat')).forEach((n) => allNames.add(n));
  await overlaysSwitch('habitat');
  await wait(readStore('s.candidateFilter.habitat && !s.candidateFilter.crop && s.candidates?.key === m.rootKey()'), 'habitat candidates');
  await click('#overlays-close');
  await wait(readStore('s.candidates?.key === m.rootKey() && s.candidates.habitat.length > 0'), 'habitat ready');
  if (!await js(readStore('s.candidates.habitat.some(t => t.treeId === m.selectedId())'))) await tabTo();
  await key('h');
  await waitStep('rack1-framework');
  assert.equal(await js(`+document.querySelector('#learn-step .tutorial-progress').dataset.stepIndex`), 8, 'Finish Rack 1 is Step 8 of 13');
  assert.equal(await js(readStore('s.standInspection?.open || false')), false, 'no Stand Inspection on the way');

  // ---- 7. Fast rhythm: Option 1 numbered rows, once ----
  async function rhythm() {
    return js(`(() => {
      const blocks = [...document.querySelectorAll('#tutorial-dock [data-tutorial-rhythm]')];
      const b = blocks[0];
      if (!b) return { count: 0 };
      const card = b.closest('#tutorial-dock').getBoundingClientRect();
      const rows = [...b.querySelectorAll('.tutorial-rhythm-step')].map(li => {
        const keys = li.querySelector('.tutorial-rhythm-keys'), kr = keys.getBoundingClientRect(), act = li.querySelector('.tutorial-rhythm-action').getBoundingClientRect();
        const lr = li.getBoundingClientRect();
        return { n: li.querySelector('.tutorial-rhythm-num').textContent, action: li.querySelector('.tutorial-rhythm-action').textContent,
          badges: [...keys.querySelectorAll('[data-control]')].map(c => c.dataset.control), text: keys.innerText.replace(/\\s+/g, ' ').trim(), or: keys.querySelectorAll('.tutorial-rhythm-or').length,
          keysRight: Math.round(lr.right - kr.right), keysTop: Math.round(kr.top), keysBottom: Math.round(kr.bottom),
          keysLines: Math.round(kr.height), actionLeft: act.left < kr.left, inside: kr.left >= lr.left && kr.right <= lr.right + 0.5 };
      });
      return { count: blocks.length, rows, pills: b.querySelectorAll('svg[data-tutorial-icon="1–5"]').length,
        singleDigits: b.querySelectorAll('svg[data-tutorial-icon="1"], svg[data-tutorial-icon="2"]').length,
        inline: [b, ...b.querySelectorAll('*')].filter(n => n.hasAttribute('style')).length,
        cardWidth: Math.round(card.width), overflow: b.scrollWidth > b.clientWidth + 1,
        hint: b.querySelector('.tutorial-rhythm-hint').textContent };
    })()`);
  }
  (await auditIcons('rack1-framework')).forEach((n) => allNames.add(n));
  let r = await rhythm();
  assert.equal(r.count, 1, 'one fast-rhythm block');
  assert.deepEqual(r.rows.map((row) => [row.n, row.action, row.badges]), [
    ['1', 'Step to next candidate', ['Tab']], ['2', 'Retain as Crop Tree', ['C', 'right-click']],
    ['3', 'Pick rivals to fell', ['1–5']], ['4', 'Add rivals to draft Work Plan', ['Spacebar']]]);
  assert.deepEqual(FAST_RHYTHM.rows.map((row) => row.action), r.rows.map((row) => row.action));
  assert.equal(r.rows[1].or, 1, 'C or Right-click');
  assert.match(r.rows[1].text, /\bor\b.*Right-click/);
  assert.equal(r.pills, 1, 'a single 1–5 pill');
  assert.equal(r.singleDigits, 0, 'no separate 1, 2 … badges');
  assert.equal(r.inline, 0, 'no inline style attributes in the block');
  assert.equal(r.overflow, false);
  for (const row of r.rows) {
    assert.ok(row.inside && row.actionLeft, 'row ' + row.n + ' keys stay right of the action inside the row');
    assert.ok(row.keysRight <= 1, 'row ' + row.n + ' keys are right-aligned (' + row.keysRight + ' px)');
    assert.ok(row.keysLines <= 22, 'row ' + row.n + ' keeps its shortcut group on one line');
  }
  assert.match(r.hint, /Fast rhythm\s*Go back with Shift\+Tab/);
  await noOverflow('fast rhythm');
  await shot('7a-fast-rhythm');
  await click('#tutorial-show-how');
  await wait(shown('#tutorial-how'), 'Show me how open');
  r = await rhythm();
  assert.equal(r.count, 1, 'no second shortcut list with Show me how open');
  assert.doesNotMatch(await js(`document.getElementById('tutorial-how').innerText`), /Tab|Spacebar|1–5/, 'Show me how repeats no shortcut');
  await noOverflow('fast rhythm + how');
  await shot('7b-fast-rhythm-how-open');
  const stage1Text = JSON.stringify(LESSON);
  assert.equal(LESSON.steps.filter((s) => s.fastRhythm).length, 1);
  assert.doesNotMatch(stage1Text, /Tab → C|Right-click → 1–5/);
  check(`7 Option 1 rows once (card ${r.cardWidth} px): four ordered rows, one 1–5 pill, none in Show me how, no inline styles, no overflow`);

  // ---- Finish Rack 1 with the rhythm (Overhead, candidates, Tab / C / 1–5 / Spacebar) ----
  if (!await js(readStore('s.overheadView'))) await key('t');
  await wait(readStore('s.overheadView'), 'overhead');
  if (!await js(readStore('s.candidateFilter.crop'))) { await overlaysSwitch('crop'); await click('#overlays-close'); }
  await wait(readStore('s.candidateFilter.crop && !s.candidateFilter.habitat'), 'crop candidates on');
  const startRevision = await rev();
  for (let i = 0; i < 6 && (await step()) === 'rack1-framework'; i++) {
    await click('#tutorial-show-how');
    assert.equal(await focusInDock(), true, 'Show me how keeps focus in the tutorial dock');
    await js("document.getElementById('view25d-host').focus()");
    const crop = await tabTo();
    assert.equal(await focusInDock(), false, 'Tab on the map steps the map');
    await key('c');
    await wait(readStore(`s.view.areas[0].cropTreeIds.includes(${json(crop)})`), 'Crop Tree marked', 30000);
    await wait(`document.querySelector('.comp-rows input[data-draft]:not(:disabled)')`, 'selectable rivals', 30000);
    const rank = await js(`[...document.querySelectorAll('.comp-rows input[data-draft]')].findIndex((i) => !i.disabled) + 1`);
    await key(String(rank));
    const count = (await pending()).length;
    await key(' ');
    await wait(readStore(`!s.batch && !s.busy && s.view.pending.length === ${count + 1}`), 'Spacebar drafted the rival', 30000);
  }
  await waitStep('rack2-thinning');
  assert.equal(await rev(), startRevision, 'nothing executed while drafting');

  // ---- 10. Extend: tab cue, card stays, Rack 1 source, auto-preview graphic Target Cards, Mean DBH ----
  (await auditIcons('rack2-thinning')).forEach((n) => allNames.add(n));
  await wait(`document.getElementById('extend-tab').dataset.nextAction === 'tab'`, 'Extend tab carries the cue');
  assert.equal(await js(`Boolean(document.getElementById('tutorial-extend'))`), false, 'no Open Extend Treatment button on the card');
  await shot('10a-extend-cue');
  await click('#extend-tab');
  await wait(`document.getElementById('side').dataset.pane === 'extend'`, 'Extend open');
  assert.equal(await js(`document.getElementById('tutorial-dock').dataset.tutorialActive`), 'true', 'the tutorial card stays');
  assert.equal(await step(), 'rack2-thinning');
  assert.equal(await js(`document.getElementById('extend-source').value`), rack1, 'source sample defaults to Rack 1');
  await wait(`document.querySelector('[data-target-card="graphic"] .extend-stats') && !document.getElementById('extend-accept').disabled`, 'target cards without a Preview click', 45000);
  assert.equal(await js(`document.getElementById('extend-preview').hidden`), true, 'no manual Preview needed');
  const cards = await js(`[...document.querySelectorAll('[data-target-card="graphic"]')].map(c => ({ rack: c.dataset.extendRack,
    stats: [...c.querySelectorAll('[data-extend-stat]')].map(s => s.dataset.extendStat), bar: Boolean(c.querySelector('svg.extend-ba-bar rect.extend-ba-cut')),
    visible: c.checkVisibility() }))`);
  assert.ok(cards.length >= 1 && cards.every((c) => c.visible && c.bar && json(c.stats) === json(['crop', 'habitat', 'removal'])), json(cards));
  const sideText = await js(`document.getElementById('side').innerText`);
  assert.match(sideText, /Mean DBH/);
  assert.doesNotMatch(await js(`document.body.innerText`), /quadratic/i);
  assert.doesNotMatch(await js(`document.getElementById('side').textContent + document.getElementById('learn-step').textContent`), /quadratic/i);
  await noOverflow('Extend');
  await shot('10b-extend-target-cards');
  await wait(`document.getElementById('extend-accept').dataset.nextAction === 'action'`, 'Apply carries the cue');
  await click('#extend-accept');
  await wait(readStore(`s.view.pending.some((o) => o.areaId === ${json(rack2)})`), 'Rack 2 orders accepted', 30000);
  await waitStep('prune');
  await click('#tutorial-continue');
  await waitStep('thinning-execute');
  (await auditIcons('thinning-execute')).forEach((n) => allNames.add(n));
  assert.equal(await rev(), startRevision, 'Extend only drafts');
  check('5/10 Extend tab cued, card stays, Rack 1 source, graphic Target Cards without Preview, Mean DBH, no "Quadratic"');

  // ---- 6/11. Approve then Execute runs directly ----
  if (!await js(shown('#approve'))) await click('#workplan-open');
  await click('#approve');
  await wait(shown('#execute'), 'Execute available');
  assert.equal(await js(`document.getElementById('execute-dialog')`), null, 'no confirmation dialog in the page');
  await shot('6a-approved');
  const before = await rev();
  await click('#execute');
  assert.equal(await js(`document.querySelector('dialog[open]')`), null, 'no modal opens');
  await wait(readStore(`!s.busy && s.view.source.workRevision === ${before + 1}`), 'executed directly', 40000);
  // The Execute button keeps the engine's own label; only the second confirmation (its "Confirm felling" button) is gone.
  assert.doesNotMatch(await js(`document.body.innerText`), /Confirm felling|exact-ID confirmation/);
  await waitStep('advance1');
  (await auditIcons('advance1')).forEach((n) => allNames.add(n));
  check('6 Execute on an approved plan executes directly: no Confirm felling dialog, one execution');

  // ---- final step: Why does this matter? explains the snapshot ----
  await click('#advance-more');
  await click('#skip-review');
  await click('#skip-confirm');
  await waitStep('growthResponse');
  (await auditIcons('growthResponse')).forEach((n) => allNames.add(n));
  await wait(shown('#history .recovery-line'), 'Results chart');
  await click('#learn-step .tutorial-why > summary');
  const why = await js(`document.querySelector('#learn-step .tutorial-why').innerText`);
  assert.match(why, /Recovery Line \(before cut → low point → now\)/);
  assert.match(why, /flat line means the stand is still recovering/);
  assert.match(why, /Mean DBH gain \(\+cm\)/);
  assert.match(why, /Removing smaller stems also nudges the mean up/);
  assert.match(why, /Crown-space opening and stems removed/);
  assert.match(why, /another light thinning or needs more growing seasons/);
  assert.doesNotMatch(await js(`document.body.innerText`), /quadratic/i);
  await noOverflow('final step');
  await shot('11-final-why');
  await click('#tutorial-continue');
  await wait(shown('.tutorial-complete'), 'Stage 1 complete');
  await shot('12-complete');
  // Every Stage 1 key the brief lists is drawn as a cut-corner icon somewhere in the stage (zero missing icons).
  const missing = ['arrow-up', 'arrow-left', 'arrow-down', 'arrow-right', 'plus', 'minus', 't', 'q', 'e', 'tab', 'c', '1–5', 'spacebar']
    .filter((name) => !allNames.has(name));
  assert.deepEqual(missing, [], 'Stage 1 icons missing: ' + missing.join(', '));
  assert.deepEqual(p.problems(), []);
  await noOverflow('complete');
  check('7 final "Why does this matter?" covers Recovery Line, Mean DBH gain and crown-space opening; zero page or console errors; no horizontal overflow');
}

export async function drive(output = resolve(directory)) {
  await mkdir(output, { recursive: true });
  console.log(chromiumVersion());
  let failures = 0;
  for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    const scratch = await makeScratch();
    let passed = 0;
    let failed = 0;
    const check = (message) => { passed++; console.log(`PASS [${size}] ${message}`); };
    try {
      await withServer(scratch, size, (url) => withPage(scratch, width, height, size, url, async (p) => {
        try { await play(p, check, output); }
        catch (error) {
          await p.shot(join(output, size + '-failure.png'));
          console.error(await p.js("document.querySelector('#learn-step')?.innerText").catch(() => ''), p.problems());
          throw error;
        }
      }, output, { webgl: true }),
      (ok, message, detail) => { if (ok) check(message); else { failed++; console.error(`FAIL [${size}] ${message}`, detail); } });
    } catch (error) {
      failed++;
      console.error(`FAIL [${size}] ${error.stack || error}`);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
    failures += failed;
    console.log(`${size}: ${passed} checks passed, ${failed} failed`);
  }
  if (failures) process.exitCode = 1;
}

if (import.meta.main) await drive();
