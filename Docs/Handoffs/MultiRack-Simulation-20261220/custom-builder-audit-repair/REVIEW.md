# Independent review of the Custom Woodland Builder audit and browser harness

Reviewed `02b049891fc2332c8fe57a83eef508bae08f2b64` against `04d98d117fdd85c71f767c7abbb0830246081281`. The 13 files in the feature diff are inside the permitted test and handoff paths. Only this review is added on `review/multi-2d-custom-builder-audit-repair-20261220`.

**The clean runs passed, but the suite also passed 61/61 with a visible stand-switch failure and 1,208 px of horizontal overflow.** I found no new product defect in the unmodified browser journeys. The blocking findings concern the required checks. All line numbers below refer to the reviewed commit.

## Findings

### BLOCKING 1 — An invisible loading veil suppresses both flash detectors

In `tests/custom-woodland-builder-e2e/e2e.mjs` lines 89–111, the presence of a veil without `is-ready` is enough to skip canvas sampling and mark the frame covered. Lines 134–150 then discard those frames from both checks. The pack check at line 370 counts even a non-rendered veil.

Reproduce with the fault run below. Keep the veil node in place on page A, set its display to none on insertion, then switch from oak to Scots pine with the normal 900 ms hold. A separate animation-frame observer found **57 frames spanning 924 ms** with hidden pine, an invisible veil and the canvas directly under the centre point. CWB-02 reported **74 veil frames, zero hidden and zero odd frames**. Page C still passed its node-removal control. This is a player-visible regression that the test labels clean.

Check whether the veil actually covers the visible canvas, including computed visibility, opacity, bounds and stacking. Keep the removal control and add a control with a present but invisible veil.

### BLOCKING 2 — Save dialog overflow passes unnoticed

In the same run, append a 2,000 px wide child to the open `#saves-dialog` immediately after line 467. The suite's own `NO_OVERFLOW` returned `ok: false`, with document and body both 1,280 px wide and the dialog **1,208 px** wider inside than its client area. The suite never calls `fits` in that state. It also skips the open load dialog, many builder previews, and the work plan. The 400 px page control only exercises document overflow.

Assert fit while the dialogs and panes are actually open, including save and load, and exercise an overflowing dialog independently of the page width. A failure at any of these checkpoints must affect the process exit code.

### BLOCKING 3 — Required mixed-stand controls are absent from the new run

Run `run.sh` with clicks intercepted on `#overlay-moisture` and `#extend-tab` as below. All 61 checks still pass. Journey A goes from Quick-Mark straight to approval at lines 454–462. No journey toggles Soil Moisture, extends treatment across racks or selects a tree and checks the owner-required hidden Inspect control. The older `tests/woodland-builder-audit-20261218/browser.mjs` has relevant checks but the new entry point never runs it. The five-rack case also skips the gate, cleared strips and bank checks because the layouts at line 399 omit five.

Include these assertions in the repeatable two-viewport command. Check moisture cells off and back on, staged work in another rack, Inspect hidden after selection, and five-rack geometry. Keep Stand Inspection hidden as decided.

### BLOCKING 4 — The tutorial unlock test supplies its own expected result

At lines 560–567, page B starts a new profile and writes the unlock key directly. CWB-07a then reads it back. If `recordScenarioOneUnlock` in `src/Ui/multi/tutorial/runner.js` never writes the key, this test still passes. To reproduce the coverage gap, inspect the fresh profile before any app script runs. The test has already set the key even though that profile has no completed lessons. Instead, start with no unlock key, store completed Scenario 1 lessons only, and reload without the testing parameter. Verify the runner writes the key and the unlocked builder opens from the loaded stand. The existing parity driver at lines 233–250 shows this approach. The handoff discloses the shortcut, but the test result claims the unlock was earned.

### BLOCKING 5 — Two builder drivers still wait indefinitely on a lost DevTools reply

The new timeout works in the two shared clients used by the new suite and UI controls. The dedicated builder drivers still own unbounded sends in `tests/custom-woodland-ui/drive-custom.mjs` lines 62–68 and 115–125 and `tests/woodland-builder-parity-unlock/browser-check.mjs` lines 95–101. A polling deadline cannot expire while awaiting an unresolved evaluation. With a silent socket and a 30 ms limit, both evaluations were still pending after 250 ms. The management client rejected at 30 ms. Route these builder evaluations through the bounded helper and remove timed-out pending entries. The exact no-reply probe is below.

## Verification on the reviewed commit

All commands below start in `Tools/MultiRackSitkaP1Lab` with Node 22.22.1 and SDK 8.0.134 on PATH. The ignored P0 DLL matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the review. The first launch without DOTNET produced two setup failures per viewport because the default executable was absent. No browser ran in that attempt. I reran with the installed SDK selected explicitly.

```bash
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl CHROMIUM=/usr/bin/chromium-browser
export DOTNET="$(command -v dotnet)"
sha256sum .p0ref/SitkaLab.Core.dll
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node tests/shared/cdp-evaluate-timeout.test.mjs
timeout 1850s tests/custom-woodland-builder-e2e/run.sh
git diff --check 04d98d11...HEAD
```

| Check | Result |
|---|---|
| UI Release build and whitespace | 0 warnings, 0 errors, clean diff check |
| Timeout helper | 5/5. Both live 1.5 s hangs in the new suite also timed out |
| 1920×1080 | 61/61. Six switches clean. Removed-veil control caught 58 visible hidden-pine frames and 58 consecutive odd frames |
| 1280×720 | 61/61. Six switches clean. Control caught 59 and 59 respectively |
| Fault run at 1280×720 | **61/61 despite the faults** in findings 1–3 |
| UI controls at 1280×720 | 39/39 including UC-07i, UC-07i2 and UC-11c. The label held on the same tree overhead, released after movement and reset to 40 degrees. The diff adds two-frame waits before the four tested hover reads and preserves the assertion |
| Independent API matrix | First 192 draws with 133 edge trees yielded 96 previews and 96 rejected inputs, including edge-capacity refusals. Second 192 draws with 71 edge trees, whole-metre depth and square rectangle corners yielded 192 previews, 270,173 stems, 24 cleared layouts and zero refusals. No reproduced “cannot seat tree” failure in the valid set |
| Independent browser journey at 1280×720 | Two clean page checks and two clean server stops, then one expected negative health result. The detector identified all four injected signals, including a real WebGL INVALID_ENUM (1280), a WebGL console warning, console.error and an uncaught page exception |
| Interactive browser at 1280×800 | One 54 × 92 m, six-rack stand with Money Off, 1,800 stems/ha, seed 751 and default mix. Preview and actual both 695 trees, five strips, six visible species, cash hidden, 52 hawthorn, west gate clear on ER-003 at z = 46 m. Reopened the builder with the testing unlock and resumed |

The independent five-rack run used a 75 × 85 m plot, seed 73517, mix 23/18/17/15/14/13 and Money Off. All 780 living trees drew. Four strips were clear, the gate lined up, the bank wrapped the plot with zero float and 0.0818 m maximum burial against a 0.12 m skirt, and the renderer reported 53 hawthorn. I toggled moisture off and on, selected a tree, checked hidden Inspect, marked a crop tree, staged Quick-Mark, extended and executed 106 fells across all five racks. After a server restart, the initially locked profile received all five completed tutorial lesson records. The runner wrote its own unlock. Loading the v3 slot restored the recipe, Money Off, species map, crop marks, tree IDs, positions and living flags exactly. Cancel and resume from the permanently unlocked builder retained this state.

This was a browser review. I did not play all 50 tutorial years, requalify Unity or desktop hosts, repeat the coordinator's full Core suite or rerun the entire historical fuzz campaign. The interactive preview used its own browser settings. The automated Chromium runs used ANGLE GL. All review servers and browser sessions were closed. The pre-existing server was left alone.

## Reproduction commands

Run each block independently from the lab directory with the environment above. The probes feed source to Node on stdin. They leave the working files unchanged.

<details>
<summary>UI controls, fresh server</summary>

```bash
timeout 210s node --input-type=module <<'JS'
import {makeScratch,withServer} from './tests/tutorial-flow-fix/harness.mjs';
import {spawn} from 'node:child_process';
import {rm} from 'node:fs/promises';
const dir=await makeScratch();
try { await withServer(dir,'review',async url=>{
 if ([33767,43649,46593].includes(+new URL(url).port)) throw Error('port');
 process.exitCode=await new Promise(r=>spawn('timeout',['180s','node','tests/view25d-management-graphics/drive-ui-controls.mjs','--url',url,'--chrome',process.env.CHROMIUM,'--viewport','1280x720'],{stdio:'inherit'}).on('exit',r));
}, console.log); } finally {await rm(dir,{recursive:true,force:true})}
JS
```

</details>

<details>
<summary>Invisible veil, intercepted controls and save dialog overflow</summary>

```bash
cd tests/custom-woodland-builder-e2e
{ head -n 340 e2e.mjs
cat <<'JS'
  await js(`(() => {
    window.exposed = [];
    new MutationObserver(() => {
      const v = document.querySelector('.view25d-veil');
      if (v) v.style.display = 'none';
    }).observe(id('view25d-host'), { childList: true });
    function sample() {
      const c = document.querySelector('canvas.view25d-canvas'), v = document.querySelector('.view25d-veil');
      if (c && v && !v.checkVisibility() && diag()?.species?.some(x=>x.speciesId==='scots-pine' && x.renderPath==='hidden')) {
        const r = c.getBoundingClientRect();
        if (document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===c) exposed.push(performance.now());
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
    document.addEventListener('click',e=>{if(e.target.closest('#overlay-moisture,#extend-tab')){e.preventDefault();e.stopImmediatePropagation()}},true);
  })()`);
JS
sed -n '341,467p' e2e.mjs
cat <<'JS'
  console.log('EXPOSED',await js('[exposed.length,exposed.at(-1)-exposed[0]]'));
  await js("const extra = document.createElement('div');extra.style.width='2000px';extra.style.height='10px';id('saves-dialog').append(extra);true");
  console.log('OVERFLOW',await js(NO_OVERFLOW));
JS
tail -n +468 e2e.mjs
} | timeout 180s node --input-type=module - 1280x720
```

</details>

<details>
<summary>Lost reply in the two builder drivers and the management client</summary>

```bash
{ sed -n '40,70p;115,119p' tests/custom-woodland-ui/drive-custom.mjs
cat <<'JS'
import {Cdp as Mg} from './tests/view25d-management-graphics/mg-cdp.mjs';
const ws={send(){}},pending=new Map();let seq=0;
const probe=call=>Promise.race([call.catch(e=>e.message),new Promise(r=>setTimeout(()=>r('still pending'),250))]);
console.log(await probe(evaluate(new Cdp(ws),'1')),await probe(evaluate(new Mg(ws),'1')));
{
JS
sed -n '95,100p' tests/woodland-builder-parity-unlock/browser-check.mjs
echo "console.log(await probe(evaluate('1')));}"
} | CDP_EVALUATE_TIMEOUT_MS=30 node --input-type=module
```

</details>

<details>
<summary>API matrix, first pass</summary>

```bash
timeout 180s node --input-type=module <<'JS'
import {makeScratch,withServer} from './tests/tutorial-flow-fix/harness.mjs';
import {rm} from 'node:fs/promises';
const dir=await makeScratch();
try { await withServer(dir,'matrix',async url=>{
 const {origin,port}=new URL(url);
 if ([33767,43649,46593].includes(+port)) throw Error('port');
 const api=async(path,body)=>{const r=await fetch(new URL('api/multi/'+path,url),{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json()};
 const defaults=(await api('woodland/options')).builder.defaultRecipe;
 console.log(defaults);
 let ok=0,bad=0,stems=0,cleared=0,errors=new Set;
 for(let laneCount=3;laneCount<=8;laneCount++) for(const seed of [1,97,42037,99999999]) for(const clearRacks of [false,true]) for(const change of [{},{template:'LShape',armWidthM:31,armDepthM:24},{template:'TaperedWedge',widthM:null,southWidthM:71,northWidthM:33},{template:'AngledStreamEdge',streamSlantM:-17.5}]) {
 const builder={...defaults,widthM:71,depthM:laneCount*14+0.5,southWest:2.5,northEast:3.5,laneCount,seed,clearRacks,edgeSeedTreeCount:133,stockingStemsPerHectare:3000,...change};
 const r=await api('woodland/preview',{builder});
 if(r.custom?.livingStems){ok++;stems+=r.custom.livingStems;if(r.custom.extractionCorridors?.length)cleared++}
 else {bad++;errors.add(JSON.stringify(r).slice(0,200))}
 }
 console.log({ok,bad,stems,cleared,errors:[...errors].slice(0,5)});
},console.log) }finally{await rm(dir,{recursive:true,force:true})}
JS
```

</details>

<details>
<summary>API matrix, second pass</summary>

```bash
timeout 180s node --input-type=module <<'JS'
import {makeScratch,withServer} from './tests/tutorial-flow-fix/harness.mjs';
import {rm} from 'node:fs/promises';
const dir=await makeScratch();
try { await withServer(dir,'matrix',async url=>{
 const {origin,port}=new URL(url);
 if ([33767,43649,46593].includes(+port)) throw Error('port');
 const api=async(path,body)=>{const r=await fetch(new URL('api/multi/'+path,url),{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json()};
 const defaults=(await api('woodland/options')).builder.defaultRecipe;
 console.log(defaults);
 let ok=0,bad=0,stems=0,cleared=0,errors=new Set;
 for(let laneCount=3;laneCount<=8;laneCount++) for(const seed of [1,97,42037,99999999]) for(const clearRacks of [false,true]) for(const change of [{southWest:0,northEast:0},{template:'LShape',armWidthM:31,armDepthM:24},{template:'TaperedWedge',widthM:null,southWidthM:71,northWidthM:33},{template:'AngledStreamEdge',streamSlantM:-17.5}]) {
 const builder={...defaults,widthM:71,depthM:laneCount*14+1,southWest:2.5,northEast:3.5,laneCount,seed,clearRacks,edgeSeedTreeCount:71,stockingStemsPerHectare:3000,...change};
 const r=await api('woodland/preview',{builder});
 if(r.custom?.livingStems){ok++;stems+=r.custom.livingStems;if(r.custom.extractionCorridors?.length)cleared++}
 else {bad++;errors.add(JSON.stringify(r).slice(0,200))}
 }
 console.log({ok,bad,stems,cleared,errors:[...errors].slice(0,5)});
},console.log) }finally{await rm(dir,{recursive:true,force:true})}
JS
```

</details>

<details>
<summary>Independent five-rack game, restart, tutorial unlock and error injection</summary>

```bash
cd tests/custom-woodland-builder-e2e
{ head -n 330 e2e.mjs
cat <<'JS'
import {standTreePoint} from '../view25d-management-graphics/mg-cdp.mjs';
const seedProgress = `(async()=>{const c=await import('./multi/tutorial/curriculum.js'); const ids=c.scenarioOneLessonIds();
localStorage.setItem('ccf.multi.tutorial.v1',JSON.stringify({schemaVersion:1,opening:'guided',lessons:Object.fromEntries(ids.map(i=>[i,{completed:true,completedStepIds:c.lessonById(i).steps.map(s=>s.id),activeStepId:null,baselines:{},thenSnapshot:null}]))}));return ids.length})()`;
let expected;
const sig = "JSON.stringify([s.economyEnabled,s.recipe,s.ecology.speciesByTreeId,s.view.areas.map(a=>[a.areaId,a.cropTreeIds,a.trees.map(t=>[t.treeId,t.xm,t.zm,t.isLiving])])])";
try {
for(const phase of [1,2]) await withServer(scratch,'review',async url=>{
 assert(!PROTECTED_PORTS.includes(+new URL(url).port));
 await withPage(scratch,width,height,'review-'+phase,url+(phase===1?'?unlock=builder':''),async p=>{
 const {click,js,wait}=p;
 await dismissIntro(p);
 if(phase===1){
 await createCustom(p,{label:'review',dims:{widthM:75,depthM:85},racks:5,mix:[23,18,17,15,14,13],money:false,stocking:1500,seed:73517});
 await settled(p,'review');
 const geo=await js(RACK_GEOMETRY(75,85)),sum=await js(STAND_SUMMARY);console.log(geo,sum);
 assert(!sum.money&&!sum.cashShown&&sum.drawn.length===6&&geo.strips===4&&geo.aligned&&geo.gatewayClear&&geo.clear&&geo.outside&&geo.wrapped&&geo.hawthorn>0&&geo.banksDrawn);
 await click('#menu-open');await click('#woodland-open');assert(await js("id('demo1-body').checkVisibility()"));await click('#demo1-cancel');await click('#start-resume');
 await click('#overlays-toggle');await click('#overlay-moisture');assert(await js('s.moistureHidden&&diag().management.moisture.customCells===0'));await click('#overlay-moisture');assert(await js('!s.moistureHidden&&diag().management.moisture.customCells>0'));await click('#overlays-toggle');
 const pick=await js(`(()=>{const a=store.currentArea(),d=diag();for(const t of a.trees){const pt=(${standTreePoint})(d,a.areaId,t,document);if(pt)return {pt,id:t.treeId}}})()`);
 await p.press(pick.pt);await wait(`store.selectedId()==='${pick.id}'&&!s.busy`);
 assert(await js("!store.STAND_INSPECTION_ENABLED && id('crop-inspect-open').hidden"));
 for(const type of ['mousePressed','mouseReleased'])await p.cdp.send('Input.dispatchMouseEvent',{type,...pick.pt,button:'right',clickCount:1});
 await wait(`store.currentArea().cropTreeIds.includes('${pick.id}')&&!s.busy`);
 for(const selector of ['#workplan-open','#quick-mark-open','#quick-mark-stage'])await click(selector);
 await wait('s.view.pending.length&&!s.busy');await click('#extend-tab');await click('#extend-accept');await wait('new Set(s.view.pending.map(x=>x.areaId)).size>1&&!s.busy','extend');
 console.log('pending',await js('[s.view.pending.length,new Set(s.view.pending.map(x=>x.areaId)).size]'));
 await click('[data-pane-button="plan"]');assert(await js("id('plan-quote-details').hidden"));await click('#approve');await wait('s.view.approved&&!s.busy');await click('#execute');await wait('!s.view.approved&&!s.busy');
 console.log('felled',await js("s.view.areas.flatMap(a=>a.trees.filter(t=>!t.isLiving)).length"));
 expected=await js(sig);
 await click('#menu-open');await click('#saves-open');await js("input('save-slot','review5')");await click('#save-do');await wait("!!document.querySelector('[data-load=review5]')&&!s.busy");
 const slot=await js("(async()=>(await(await fetch('api/multi/saves')).json()).slots.find(x=>x.slot==='review5'))()");assert(slot.schemaVersion===3&&slot.canLoad&&!slot.economyEnabled);
 await pageHealth(p,'review A');
 }else{
 assert(await js("!localStorage.getItem('ccf.multi.demo1.builder-unlock.v1')"));assert.equal(await js(seedProgress),5);
 await p.cdp.send('Page.reload'); await pause(800);await dismissIntro(p);
 await wait("localStorage.getItem('ccf.multi.demo1.builder-unlock.v1')==='scenario-1-complete'","runner unlock");
 await click('#saves-open');const old=await js('s.view.sessionId');await click('[data-load=review5]');await click('#load-do');await wait(`s.view.sessionId!=='${old}'&&!s.busy&&id('start-menu').hidden`);await settled(p,'loaded');assert((await js(sig))===expected);
 await click('#menu-open');await click('#woodland-open');assert(await js("id('demo1-body').checkVisibility()&&id('demo1-unlock-chip').textContent==='Unlocked for good'"));await click('#demo1-cancel');await click('#start-resume');assert(await js(sig)===expected);await pageHealth(p,'review B');
 console.log('restored and unlocked');
 const glCode=await js("(()=>{const g=document.querySelector('canvas.view25d-canvas').getContext('webgl2');g.enable(0xffffffff);return g.getError()})()");await pause(400);console.log('GL injected',glCode,glWarnings(p.cdp.events),p.problems());
 await js("console.error('test');setTimeout(()=>{throw Error('test page')},0);console.warn('WebGL: test warning');true");await pause(300);await pageHealth(p,'expected failure');
 }
 },output,{webgl:true,beforeNavigate:cdp=>cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:BEFORE_NAVIGATE})});
},check);
console.log({passed,failed});assert.deepEqual(failed.length,1);assert(failed[0].startsWith('expected failure'));
}finally{await rm(scratch,{recursive:true,force:true,maxRetries:3})}
JS
} | timeout 180s node --input-type=module - 1280x720
```

</details>

<details>
<summary>Interactive server, open the printed local URL in a fresh profile and press Return then EOF after closing the tab</summary>

```bash
timeout 180s node --input-type=module -e "
import {makeScratch,withServer} from './tests/tutorial-flow-fix/harness.mjs';
import {rm} from 'node:fs/promises';
const dir=await makeScratch();
try { await withServer(dir,'manual',async url=>{
 if ([33767,43649,46593].includes(+new URL(url).port)) throw Error('port');
 console.log(url+'?unlock=builder');await new Promise(r=>process.stdin.once('data',r))
},console.log) }finally{await rm(dir,{recursive:true,force:true})}
"
```

</details>

INTEGRATION DECISION: NEEDS CHANGES
