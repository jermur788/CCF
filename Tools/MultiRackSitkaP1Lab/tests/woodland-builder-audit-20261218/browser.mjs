import { standTreePoint } from '../view25d-management-graphics/mg-cdp.mjs';
import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { makeScratch, withPage, withServer, pause } from '../tutorial-flow-fix/harness.mjs';

const scratch = await makeScratch();
const [width, height] = (process.argv[2] || '1366x768').split('x').map(Number);
const tag = width + 'x' + height;
const output = process.env.SHOTS || scratch;
let checks = 0;
function check(value, label) {
  assert.ok(value, label);
  checks++;
  console.log('PASS', label);
}

async function audit(p) {
  const { js, wait, click } = p;
  const shot = name => p.shot(join(output, tag + '-' + name + '.png'));
  await wait("document.getElementById('intro-screen').open");
  for (let i = 0; i < 6 && await js("document.getElementById('intro-screen').open"); i++)
    await click("[data-intro-page]:not([hidden]) :is([data-intro-next],[data-intro-begin])");
  await js(`(async () => {
    window.id = name => document.getElementById(name);
    window.store = await import('./multi/store.js');
    window.s = store.state;
    window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    window.input = (name, value) => {
      const field = id(name);
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    window.layoutFor = (await import('./multi/map/view25d/surround.js')).deriveSurroundLayout;
    window.flashes = [];
    window.covered = new Set();
    function watch() {
      const d = diag();
      for (const tree of d?.species || []) if (tree.renderPath === 'hidden') {
        if (document.querySelector('.view25d-veil:not(.is-ready)')) covered.add(tree.speciesId);
        else flashes.push(tree.speciesId);
      }
      requestAnimationFrame(watch);
    }
    watch();
  })()`);
  const fits = () => js('document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight');
  const species = ['sitka-spruce', 'sessile-oak', 'beech', 'scots-pine', 'downy-birch', 'common-alder'];
  async function create(index, racks, w, length, money = false) {
    const old = await js('s.view.sessionId');
    if (await js("id('start-menu').hidden")) await click('#menu-open');
    await click('#woodland-open');
    await click('#demo1-custom');
    await wait("id('woodland-dialog').open && !id('woodland-create').disabled");
    check(await js("id('cwb-shape-widthM').value === '80' && id('cwb-shape-depthM').value === '60' && id('cwb-mix').checkVisibility()"), 'full builder opens with valid defaults');
    await js(`(() => {
      input('cwb-shape-widthM', ${w}); input('cwb-shape-depthM', ${length});
      input('cwb-lanes', ${racks}); input('cwb-stocking', ${index < 0 ? 1500 : 800});
      if (${index} >= 0) [...document.querySelectorAll('#cwb-mix input')].forEach((el,i) => input(el.id, i === ${index} ? 100 : 0));
      if (id('woodland-economy').checked !== ${money}) id('woodland-economy').click();
    })()`);
    await wait("!id('woodland-create').disabled && document.querySelectorAll('.cwb-rack').length === " + (racks - 1), 'current preview');
    const previewAligned = await js(`(() => {
      const racks = [...document.querySelectorAll('.cwb-lane-outline')].map(e => e.getBBox());
      return [...document.querySelectorAll('.cwb-rack')].every((e,i) => {
        const b = e.getBBox(), y = b.y + b.height / 2;
        return b.x === 0 && b.width === ${w} && Math.abs(b.height - 4) < 0.0001 &&
          Math.abs(y - racks[i].y) < 0.0001 && Math.abs(y - racks[i+1].y - racks[i+1].height) < 0.0001;
      });
    })()`);
    await click('#woodland-create');
    if (await js("!id('woodland-confirm-box').hidden")) await click('#woodland-confirm-discard');
    await wait(`s.view.sessionId !== '${old}' && !id('woodland-dialog').open && id('start-menu').hidden && diag()?.species?.length && !document.querySelector('.view25d-veil')`, 'drawn stand', 60000);
    const result = await js(`(() => {
      const d = diag(), a = s.recipe.surroundAnchors;
      const layout = layoutFor(s.view.areas, undefined, {anchors:a});
      const entrance = layout.perimeter.entrance;
      const outside = layout.trees.every(t=>t.xM<0 || t.zM<0 || t.xM>${w} || t.zM>${length});
      const gatewayClear = entrance.stemsInside === 0 && layout.trees.every(t=>
        Math.abs(t.zM - a.gateway.centre.y) >= entrance.clearWidthM/2 + 0.5 || t.xM>=0 || t.xM <= -(layout.perimeter.offsetM+4));
      const gate = d.surround.perimeterHedge.entrance, strip = a.extractionCorridors[a.gateway.corridorIndex];
      const bankPoints = layout.hedgerowBanks.runs.filter(r => r.group === 'perimeter').flatMap(r => r.line);
      const wrapped = a.rackEnds.every(r => r.west && r.east && bankPoints.some(([x,z]) => x < 0 && Math.abs(z-r.west.y) < 2) &&
        bankPoints.some(([x,z]) => x > a.widthM && Math.abs(z-r.east.y) < 2)) &&
        bankPoints.some(([x,z]) => z < 0 && Math.abs(x-a.widthM/2) < 2) &&
        bankPoints.some(([x,z]) => z > a.lengthM && Math.abs(x-a.widthM/2) < 2);
      return { outside, gatewayClear, wrapped, species: d.species.map(t=>t.speciesId).sort(), paths:d.species.map(t=>t.renderPath),
        racks:s.view.areas.length, money:s.economyEnabled, strips:d.surround.rackStrips,
        aligned:gate.axis.x === -1 && gate.axis.z === 0 && gate.centre.xM < 0 && gate.centre.zM === a.gateway.centre.y &&
          gate.rackEnd.xM === 0 && gate.rackEnd.zM === gate.centre.zM &&
          Math.abs(gate.centre.zM - strip.southZM - 2) < 1e-8 && d.surround.rackStrips.entranceCorridor === strip.corridorId,
        bank:d.hedgerowBanks.groundContact, trees:d.hedgerowTrees.bySpecies, drawn:d.hedgerowBanks.drawn,
        clear:a.extractionCorridors.every((c,i)=> c.widthM === 4 && c.westXM === 0 && c.eastXM === ${w} &&
          Math.abs(c.southZM + 2 - Math.max(...s.view.areas[i].polygon.map(p=>p.zm))) < 1e-8 &&
          Math.abs(c.northZM - 2 - Math.min(...s.view.areas[i+1].polygon.map(p=>p.zm))) < 1e-8 &&
          s.view.areas.every(r=>r.trees.every(t=>t.zm<c.southZM||t.zm>c.northZM))) };
    })()`);
    console.log(JSON.stringify(result));
    check(result.racks === racks && result.money === money && JSON.stringify(result.species) === JSON.stringify(index < 0 ? [...species].sort() : [species[index]]) &&
      !result.paths.includes('hidden'), (species[index] || 'six-species mix') + ' rendered, Money ' + money);
    check(result.strips?.strips === racks - 1 && result.strips.entranceCorridor && result.gatewayClear && result.clear && result.aligned && previewAligned, racks + ' racks clear and gate aligned');
    check(result.wrapped, 'perimeter bank at both ends of every rack and on north and south edges');
    check(result.outside && result.drawn && result.trees.hawthorn > 0 && result.bank.floatMaxM === 0 && result.bank.buryMaxM <= result.bank.skirtDepthM, 'grounded banks and hawthorn');
    check(await fits(), 'page fits');
    if (index < 0 || racks !== 3) await shot(racks + '-racks');
  }

  await create(1, 2, 40, 40);
  for (const money of [true, false]) {
    await click('#menu-open');
    await click('#start-settings');
    await click('#start-economy');
    await click('#economy-toggle-confirm');
    await wait('!s.busy && s.economyEnabled === ' + money);
    check(await js("s.recipe?.speciesMix === 'CustomWoodland' && diag().surround.rackStrips?.strips === 1"), '2-rack Money reset retains recipe and layout');
  }
  for (const i of [0, 2, 3, 4, 5]) await create(i, 3, 45, 50);
  console.log('covered', await js('[...covered]'));
  check(await js('!flashes.length && covered.has("sitka-spruce") && covered.has("scots-pine")'), 'both lazy packs covered on every pending frame');
  for (const n of [3, 5]) {
    await create(-1, n, n * 16, n === 5 ? 70 : 50, n === 5);
    await controls(p, n);
  }
  await create(-1, 8, 40, 112);
  if (process.env.SHOTS) {
    await click('#view25d-overhead');
    await click('#view25d-crown-opacity');
    await wait("id('view25d-overhead').getAttribute('aria-pressed') === 'true'");
    await pause(500);
    await shot('8-racks-overhead');
  }
  await click('#menu-open');
  await click('#woodland-open');
  check(await js("id('demo1-body').checkVisibility()"), 'return from 8 racks');
  await click('#demo1-cancel');
  await js('delete window.chrome.webview');
  await click('#start-guided');
  await click('[data-briefing-begin]');
  await wait("id('opening-veil').hidden && id('tutorial-dock').dataset.tutorialActive === 'true' && !document.querySelector('.view25d-veil')", 'tutorial', 60000);
  check(await fits() && await js("['tutorial-dock','learn-step'].every(name=>{const e=id(name);return e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1})"), 'Scenario 1 opening tutorial fits');
  await shot('tutorial');
  await pause(250);
  assert.deepEqual(p.problems(), []);
  check(await js('!window.csp.length'), '0 console errors, exceptions, CSP violations, 404s or failed loads');
}

async function controls(p, n) {
  const { js, click, wait } = p;
  await click('#overlays-toggle');
  await click('#overlay-moisture');
  check(await js('diag().management.moisture.customCells === 0 && s.moistureHidden'), 'Soil Moisture hidden immediately');
  await click('#overlay-moisture');
  check(await js('diag().management.moisture.customCells > 0 && !s.moistureHidden'), 'Soil Moisture drawn immediately');
  await click('#overlays-toggle');
  await click('#walk-rack');
  await wait("id('walk-result').textContent.includes('desktop app')");
  check(await js("!id('walk-dialog').open"), 'browser explains the desktop requirement');
  await click('#walk-dismiss');
  // Exercise the real walk lease and rack endpoint. Only the native host receiving the message is substituted.
  await js("window.walkMessage = null; window.chrome.webview = {postMessage: m => {window.walkMessage = m}}");
  await click('#walk-rack');
  await wait('window.walkMessage && id("walk-dialog").open');
  check(await js(`(async () => {
    const m = window.walkMessage;
    if (m.type !== 'ccf-walk-rack-3d' || !m.observeOnly || m.walkKind !== 'rack' ||
        m.bridgeUrl !== new URL('api/unity-bridge/',location.href).href) return false;
    const r = await (await fetch(m.bridgeUrl+'rack-snapshot?rack='+m.rackIndex)).json();
    const area = store.currentArea();
    return r.fence.sessionId === s.view.sessionId && r.rack.areaId === area.areaId && r.stand.rackCount === ${n} &&
      r.trees.filter(t=>!t.inBuffer).length === area.trees.length &&
      r.trees.every(t=>store.speciesOf(t.treeId) === t.speciesId);
  })()`), 'unified host handoff and every snapshot species');
  await click('#walk-cancel');
  await wait("!id('walk-dialog').open && !s.busy");
  await click('#walk-dismiss');
  await click('#menu-open');
  await click('#woodland-open');
  check(await js("id('demo1-body').checkVisibility()"), 'return to Builder with WebView attached');
  await click('#demo1-cancel');
  await click('#start-resume');
  await js('delete window.chrome.webview');
  const pick = await js(`(() => {
    const a=store.currentArea(), d=diag();
    for(const tree of a.trees) {
      const point=(${standTreePoint})(d,a.areaId,tree,document);
      if (point) return {point,treeId:tree.treeId};
    }
  })()`);
  assert.ok(pick);
  await p.press(pick.point);
  await wait(`store.selectedId() === '${pick.treeId}' && !s.busy`);
  check(await js("!store.STAND_INSPECTION_ENABLED && id('crop-inspect-open').hidden"), 'owner inspection flag respected');
  for (const type of ['mousePressed','mouseReleased'])
    await p.cdp.send('Input.dispatchMouseEvent', { type, ...pick.point, button:'right', clickCount:1 });
  await wait(`store.currentArea().cropTreeIds.includes('${pick.treeId}') && !s.busy`, 'right-click Crop Tree');
  check(await js('!s.view.pending.length'), 'right click marked the selected tree without felling');
  await click('#workplan-open');
  await click('#quick-mark-open');
  await click('#quick-mark-stage');
  await wait('s.view.pending.length && !s.busy');
  check(await js('s.view.pending.length && !s.view.approved'), 'Quick-Mark staged');
  await click('#extend-tab');
  await click('#extend-accept');
  await wait("s.view.areas.filter(a=>a.cropTreeIds.length).length > 1 && !s.busy");
  check(await js('new Set(s.view.pending.map(t=>t.areaId)).size > 1'), 'Extend Treatment staged in other racks');
  await click('[data-pane-button="plan"]');
  check(await js("id('plan-quote-details').hidden !== s.economyEnabled"), 'Money quote visibility');
  await click('#approve');
  await wait('s.view.approved && !s.busy');
  await click('#execute');
  await wait('!s.view.approved && !s.busy');
  check(await js('s.view.source.ecologicalYear === 0 && s.view.areas.some(a=>a.trees.some(t=>!t.isLiving))'), 'immediate Execute');
  const old = await js('s.view.sessionId');
  const signature = 'JSON.stringify([s.economyEnabled,s.economy?.cashBalanceCents,s.recipe,s.view.areas.flatMap(a=>a.trees.filter(t=>!t.isLiving).map(t=>t.treeId))])';
  const before = await js(signature);
  await click('#menu-open');
  await click('#saves-open');
  check(await js("id('saves-title').textContent === 'Saved games' && id('plan-scope').textContent.includes('all racks')"), 'save and plan labels cover all racks');
  await js("input('save-slot','builder-" + n + "')");
  await click('#save-do');
  await click('[data-load="builder-' + n + '"]');
  await click('#load-do');
  await wait(`s.view.sessionId !== '${old}' && !s.busy && !id('saves-dialog').open`);
  check(before === await js(signature), 'save and reload preserve Money, recipe and felled IDs');
}

try {
  await withServer(scratch, tag, async url => {
    assert(![33767,43649,46593].includes(Number(new URL(url).port)));
    await withPage(scratch, width, height, tag, url + '?unlock=builder', async p => {
      try { await audit(p); }
      catch (error) {
        console.log(p.problems(), await p.js(`[...document.querySelectorAll('dialog[open], #woodland-status, #extend-totals, #quick-mark-result, #alert')].map(e=>[e.id,e.innerText.slice(-260)])`));
        await p.shot(join(output, tag + '-failure.png'));
        throw error;
      }
    }, output, { webgl: true, beforeNavigate: cdp => cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: "window.csp=[]; addEventListener('securitypolicyviolation', e=>csp.push(e.violatedDirective))"
    }) });
  });
  console.log(tag, checks, 'checks passed');
} finally { await rm(scratch, { recursive: true, force: true, maxRetries: 3 }); }
