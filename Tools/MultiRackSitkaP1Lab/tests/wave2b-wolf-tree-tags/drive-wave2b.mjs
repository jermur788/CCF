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

async function key(p, name) {
  const digit = /^[1-5]$/.test(name);
  const vk = name === 'Enter' ? 13 : name.toUpperCase().charCodeAt(0);
  const code = name === 'Enter' ? name : (digit ? 'Digit' : 'Key') + name.toUpperCase();
  for (const type of ['rawKeyDown', 'keyUp']) await p.cdp.send('Input.dispatchKeyEvent', {
    type, key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await pause(120);
}

async function run(p, pass) {
  const shot = name => p.shot(join(out, p.tag + '-' + name + '.png'));
  await p.wait("document.getElementById('intro-screen').open");
  for (let i = 0; i < 2; i++) await p.click('[data-intro-page="' + i + '"] [data-intro-next]');
  await p.click('[data-intro-page="2"] [data-intro-begin]');
  await p.wait(store('s.view && !s.busy'), 'start menu ready');
  await pause(900);
  await p.click('#woodland-open');
  await p.click('[data-d1-preset="scenario-1-replica"]');
  await p.click('#demo1-create');
  await p.wait(store('m.isScenarioOneReplica() && !s.busy'), 'free play', 90000);
  await p.wait(marks('Boolean(d?.mounted && d.camera)'), 'stand mounted', 90000);
  await p.wait("!document.querySelector('.view25d-veil')", 'uncovered replica', 60000);
  const select = async id => {
    await p.click(pane('tree'));
    await p.click('#quick-id');
    await p.js("document.querySelector('#quick-id').value=" + JSON.stringify(id));
    await key(p, 'Enter');
    await p.wait(store('m.currentReport()?.targetTreeId === ' + JSON.stringify(id) + ' && !s.busy'), 'selected ' + id);
  };
  const target = 'MA-A-0123';
  const map = '.field-tags button', list = '.comp-row';
  const ranks = [1, 2, 3, 4, 5];
  const colours = ['#d94848', '#e66c37', '#f09336', '#f2b84b', '#eed268'];
  const at = (surface, rank) => surface + '[data-rank="' + rank + '"]';
  const layout = async () => {
    const metrics = await p.js(`[document.getElementById('side').offsetWidth,
      ...[document.documentElement, document.body, document.getElementById('side'),
        ...document.querySelectorAll('.side .pane:not([hidden]), .comp-rows, .comp-row label')]
      .filter(el=>el.clientWidth).map(el=>el.scrollWidth-el.clientWidth)]`);
    assert.equal(metrics.shift(), p.width === 1920 ? 380 : 320);
    assert.ok(metrics.every(v => v === 0), 'horizontal overflow ' + metrics);
  };
  const capture = async name => {
    await p.js('document.activeElement?.blur()');
    await shot(name);
    await p.cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' });
    await shot(name + '-grey');
    await p.cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'none' });
  };
  const inspect = async () => {
    await layout();
    const live = await p.js(store(`m.currentReport().topFive.map(n => {
      const t=m.treeIn(s.areaId,n.treeId);
      return {id:n.treeId, quality:t.timberQualityClass, note:t.defectNote, height:t.heightM,
        crop:m.currentArea().cropTreeIds.includes(n.treeId)?'Crop Tree':t.isCropCandidate?'Crop Candidate':null,
        habitat:t.isHabitatTree?'Habitat Tree':t.isHabitatCandidate?'Habitat Candidate':null};
    })`));
    const height = await p.js(store('m.treeIn(s.areaId,m.selectedId()).heightM'));
    assert.equal(await p.js(store('m.selectedId()')), target);
    assert.equal(await p.js(marks('d.camera.overhead && d.camera.elevationDeg > 89.9')), true);
    for (const surface of [map, list]) {
      const tags = await p.js(`[...document.querySelectorAll('${surface}')].map(node=>{
        const tag=node.querySelector('svg.field-tag');
        const parts=[...tag.querySelectorAll('.rank,[data-stem],[data-crown],[data-shield]')];
        const [number,stem,crown,...shields]=parts;
        const r=tag.getBoundingClientRect();
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return {id:node.querySelector('input')?.dataset.draft || node.dataset.focusKey.slice(10),
          rank:+number.textContent, colour:tag.querySelector('rect').getAttribute('stroke'),
          tile:tag.querySelectorAll('rect')[1].getAttribute('fill'),
          stem:stem.dataset.stem, shape:crown.dataset.crown, glyph:crown.getAttribute('d') || crown.tagName,
          shields:shields.map(g=>[g.dataset.shield,g.querySelector('path').getAttribute('stroke'),g.textContent]),
          stroke:+stem.getAttribute('stroke-width'), ordered:parts.every((el,i)=>!i ||
            el.getBoundingClientRect().left>parts[i-1].getBoundingClientRect().right),
          shown:node.contains(hit)&&r.height===${surface === map ? 20 : 26}&&r.top>0&&r.bottom<innerHeight,
          box:[r.left,r.top,r.right,r.bottom]};
      })`);
      assert.deepEqual(tags.map(t=>t.rank), ranks);
      assert.deepEqual(tags.map(t=>t.id), live.map(t=>t.id));
      assert.deepEqual(tags.map(t=>t.colour), colours);
      assert.deepEqual(tags.map(t=>t.tile), colours);
      assert.deepEqual(tags.map(t=>t.stem), ['straight','coarse','straight','straight','straight']);
      assert.deepEqual(tags.map(t=>t.shape), ['upper','level','below','below','upper']);
      tags.forEach((tag, i) => {
        const t = live[i];
        assert.ok(tag.shown && tag.ordered && tag.stroke === 2, JSON.stringify(tag));
        assert.equal(tag.stem === 'coarse' ? 'Coarse branching' : 'Straight bole', t.note);
        assert.equal(tag.shape, t.height-height>1?'upper':t.height-height < -1?'below':'level');
        assert.equal(tag.glyph, {upper:'M42 17l5-9 5 9Z',level:'circle',below:'M42 9h10l-5 9Z'}[tag.shape]);
        assert.deepEqual(tag.shields,[t.crop,t.habitat].filter(Boolean).map(role=>[role,
          role.startsWith('Crop')?'#ffc23d':role==='Habitat Tree'?'#6fbf73':'#3f9b54',role[0]]));
        const [l,top,r,b]=tag.box;
        for (const earlier of tags.slice(0,i)) {
          const [x,y,right,bottom]=earlier.box;
          assert.ok(l>=right || r<=x || top>=bottom || b<=y, 'overlapping tags');
        }
      });
      console.log(p.tag, surface, JSON.stringify(tags));
    }
    console.log(p.tag, 'snapshot', height, JSON.stringify(live));
    assert.ok(await p.js(`[...document.querySelectorAll('.comp-row')].every(row=>{
      const id=row.querySelector('.comp-id'), line=row.querySelector('.comp-line'), bar=row.querySelector('.comp-bar');
      return id.scrollWidth<=id.clientWidth && line.scrollWidth<=line.clientWidth && bar.getBoundingClientRect().width>=54;
    })`), 'labels and share bars fit');
    return live;
  };
  const overhead = async () => {
    // T preserves zoom. Use a working scale at which all five tree anchors have room for a tag.
    await p.click('#zoom-fit');
    for (let i = 0; i < 6; i++) await p.click('#zoom-in');
    await key(p, 't');
    await p.wait(marks('d.camera.overhead && !d.camera.snap.animating && d.camera.elevationDeg > 89.9'), 'Overhead T');
    await p.wait("document.querySelectorAll('.field-tags button').length===5", 'five map tags');
  };
  await select(target);
  assert.ok(await p.js(`document.querySelector('.comp-row [data-shield="Crop Candidate"]') !== null`));
  await p.click('#crop-button');
  await p.wait(store("m.itemOf(s.areaId, m.selectedId())?.isCrop && !s.busy && m.currentReport()"), 'marked');
  await overhead();
  const live = await inspect();
  assert.equal(live[1].habitat, 'Habitat Candidate');
  await capture('tags');
  pass('Overhead and inspector match live ranks, ramp, shapes, candidate and layout');

  const move = async selector => {
    const point = await p.js(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await p.cdp.send('Input.dispatchMouseEvent', {type:'mouseMoved', ...point});
    await pause(100);
  };
  const linked = async rank => {
    for (const surface of [map,list]) {
      const matches = await p.js(`[...document.querySelectorAll('${surface}')].filter(n=>getComputedStyle(n).outlineColor==='rgb(238, 243, 230)' &&
        getComputedStyle(n).outlineWidth==='2px').map(n=>Number(n.dataset.rank))`);
      assert.deepEqual(matches,[rank]);
    }
  };
  for (const [surface, rank] of [[map, 1], [list, 3]]) {
    await move(at(surface,rank));
    await linked(rank);
    await shot('hover-' + rank);
  }
  pass('bidirectional pointer highlight');
  await move('#insp-id');
  for (const [surface, rank] of [[map,4],[list,5]]) {
    await p.js(`document.querySelector('${at(surface, rank)}${surface===list?' input':''}').focus()`);
    await linked(rank);
    await shot('focus-' + rank);
  }
  pass('bidirectional focus highlight');
  const draft = async expected => {
    const state = await p.js(store('[m.selectedId(),m.draftOf(s.areaId),s.view.pending.length]'));
    assert.deepEqual(state,[target,expected.map(i=>live[i-1].id),0]);
    assert.deepEqual(await p.js(`[...document.querySelectorAll('.field-tags button[aria-pressed=true]')].map(b=>+b.dataset.rank)`), expected);
    assert.deepEqual(await p.js(`[...document.querySelectorAll('.comp-row.chosen:has(input:checked)')].map(b=>+b.dataset.rank)`), expected);
  };
  await p.click(at(map, 1));
  await draft([1]);
  await shot('map-selected');
  await p.click(at(list, 1) + ' .field-tag');
  await draft([]);
  await p.click(at(list, 3) + ' input');
  await draft([3]);
  await shot('row-selected');
  await p.click(at(map, 3));
  await draft([]);
  pass('map and row click toggle each other without changing reference or queuing');
  for (const rank of ranks) {
    await key(p,String(rank));
    await draft([rank]);
    await key(p,String(rank));
    await draft([]);
  }
  pass('all five number keys toggle on and off');
  for (const [i, role] of [[0,'crop'],[1,'habitat']]) {
    await select(live[i].id);
    await p.click('#'+role+'-button');
    await p.wait(store('!s.busy && m.currentArea().'+role+'TreeIds.includes(m.selectedId())'), 'marked '+role);
  }
  await select(target);
  await overhead();
  const retained = await inspect();
  assert.equal(retained[0].crop, 'Crop Tree');
  assert.equal(retained[1].habitat, 'Habitat Tree');
  await capture('retained');
  for (const rank of [1,2]) {
    await p.click(at(map,rank));
    await key(p,String(rank));
    await draft([]);
  }
  pass('retained C and H shields, greyscale captures and protected drafts');
  // Extend now auto-previews on entry. Supply a real sample release after testing the protected marks.
  await p.click(at(map, 3));
  await draft([3]);
  await p.click('#add-button');
  await p.wait(store(`s.view.pending.length === 1 && s.view.pending[0].treeId === ${JSON.stringify(retained[2].id)} && !s.busy`), 'sample release');
  await p.click(pane('rack'));
  await layout();
  assert.equal(await p.js("document.querySelectorAll('#rack-selector button').length"), 2);
  assert.ok(await p.js("document.querySelector('#rack-readings').innerText.includes('m²')"));
  await shot('rack');
  await p.click('#extend-tab');
  await p.wait("document.querySelector('#extend-result .rack-snapshot')?.innerText.includes('stems/ha')", 'Extend Treatment');
  assert.equal(await p.js("document.querySelector('#extend-source').options.length"), 2);
  await layout();
  await shot('extend');
  await p.click('#side-more');
  await p.click('#side-more-menu ' + pane('history'));
  await layout();
  assert.equal(await p.js("document.querySelectorAll('[data-recovery]').length"), 2);
  await shot('review');
  pass('Rack, Extend Treatment and Review Snapshot with zero horizontal overflow');
  // A second real reference retains a Crop Candidate in its top five after marking.
  await select('MA-B-0124');
  await p.click('#crop-button');
  await p.wait(store("m.itemOf(s.areaId, m.selectedId())?.isCrop && !s.busy && m.currentReport()"), 'second Crop Tree');
  await overhead();
  const cropId = await p.js(store("m.currentReport().topFive.find(n=>m.treeIn(s.areaId,n.treeId).isCropCandidate)?.treeId"));
  assert.equal(cropId, 'MA-B-0115');
  for (const surface of [map, list]) {
    const shield = await p.js(`(()=>{const n=document.querySelector('${surface} [data-shield="Crop Candidate"]');
      const parent=n?.closest('[data-rank]');
      return n && [parent.querySelector('input')?.dataset.draft || parent.dataset.focusKey.slice(10),
        n.querySelector('path').getAttribute('stroke'),n.textContent,n.checkVisibility()];})()`);
    assert.deepEqual(shield, [cropId, '#ffc23d', 'C', true]);
  }
  await layout();
  await capture('crop-candidate');
  pass('live Crop Candidate shield on both surfaces in Rack 2');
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
        try { await run(p, pass); }
        catch (e) { await p.shot(join(out, size + '-failure.png')); console.error(p.problems()); throw e; }
      }, out, { webgl: true });
    }, (ok, label, details) => { assert.ok(ok, JSON.stringify(details)); pass(label); });
  } catch (error) {
    process.exitCode = 1;
    console.error('FAIL', size, error);
  } finally { await rm(scratch, { recursive: true, force: true }); }
}
