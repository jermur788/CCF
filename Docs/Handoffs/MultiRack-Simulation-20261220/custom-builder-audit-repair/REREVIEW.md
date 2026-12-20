# Independent re-review of the Custom Woodland Builder audit and browser harness

**Two required checks still pass with a visible failure.** At 1280×720 the full suite returned 117 passes, zero failures and exit 0 while the player could see bare ground during the pine switch and scroll the Work Plan sideways by hundreds of pixels. Both failures were introduced in the browser for this test. The result concerns the reliability of the test suite.

| G2 acceptance and G3 measurement integrity | Revision |
|---|---|
| Reviewed branch | `feat/multi-2d-custom-builder-audit-repair-20261220` |
| Reviewed commit | `c5f097cfeb1cba4ca5eb1ce9009968d90d4d8c66` |
| Previous candidate | `02b049891fc2332c8fe57a83eef508bae08f2b64` |
| [Prior review](REVIEW.md) | `22e2aaedf8695d20d0a246ba395652d960cb9c50` |
| Integration target and base | `integration/2d-sim` at `04d98d117fdd85c71f767c7abbb0830246081281` |
| Context in the reviewed checkout | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |

I reviewed the four repair commits since the previous candidate. Their six files stay within the tests and handoff directories. This report is the only review change. No integration was performed.

## Findings

### 1 · BLOCKING — Both detectors still skip the visible stand under a transparent CSS filter

The original `display:none` case now fails correctly. With my independent injection the switch recorded 57 hidden and 57 odd frames with zero veil coverage. In the 1280×720 control pages, removing the veil, hiding it with `display:none` and setting `opacity:0` produced respectively 59, 57 and 59 visible hidden-pine frames. The pixel detector counted the same consecutive runs.

In `tests/custom-woodland-builder-e2e/e2e.mjs:133–169`, the test treats hit testing, background colour and the CSS `opacity` property as proof of coverage. A veil with `filter:opacity(0)` still wins hit testing at all nine points and retains its opaque computed background. Chromium makes the entire painted layer transparent. With the normal 900 ms pack delay, an independent animation-frame observer counted **60 frames spanning 974 ms** with hidden Scots pine and that filter. I inspected the screenshot taken during the hold. It showed the empty planted area, strips and hedge with no loading screen. CWB-02 credited **64 covered veil frames, zero visible hidden frames and zero odd frames**. The frame sampler skipped both measurements.

Treat a filter that can make the layer transparent as unproven coverage, including on ancestors. Add this case to the existing negative controls and require both detectors to fire. The first browser probe below also captures the rendered evidence.

### 2 · BLOCKING — The Work Plan check misses overflow in its scrollable body

The new checkpoints run with the builder previews, dialogs, Quick-Mark, Extend and Work Plan open. The save and load checks now catch direct dialog overflow. A wide child in Save produced 1,208 px of excess width before and after saving. Widening the title in Load produced 1,008 px before and during confirmation. All four assertions failed as expected. But the selector at `e2e.mjs:178–185` measures `#pane-plan` while the scrolling element is **`#plan-sheet-body`**. The two have separate overflow rules in `src/Ui/multi/multi.css:1827–1845`.

Immediately before the Work Plan check at line 565, I set the visible quote summary's minimum width to 900 px. The body reported **922 px of content in 288 px**, accepted a 200 px horizontal scroll and had computed `overflow-x:auto`. I restored scroll position before the assertion, leaving the excessive width in place. The screenshot showed the cut-off summary. The page and document remained 1280 px wide. Both the open and approved checks passed. Include this body in the measurement and add a control where the body alone scrolls horizontally.

### 3 · Fixed — Five-rack geometry and controls

The layout matrix at lines 469–484 now checks the 75 × 85 m five-rack plot, including four 4 m strips, gate alignment, clearance, bank contact and hawthorn. Lines 524–574 toggle moisture cells off and on, select a crown, require hidden Inspect, mark a crop tree, stage and extend work and verify felling in multiple racks. Inspect staying hidden matches the owner decision. A 1 m gate mismatch failed CWB-03b. Blocking the clicks left 1,020 moisture cells on screen, prevented Extend opening, confined work to MA-A and felled just 22 trees in one rack. CWB-06a/g/h/j all failed. A one-time attempt to show Inspect did not persist through the check in the combined run. A separate observer kept it visible after selection. Chromium confirmed visibility changed from false to true and CWB-06d failed.

### 4 · Fixed — The runner earns the unlock from lesson progress

Page B starts locked with no testing parameter. Lines 591–615 store five completed lesson records, verify the key is still absent and reload. The runner must write the unlock. The test then checks the tile, reloads the v3 slot and reopens the builder. Denying only storage calls with `recordScenarioOneUnlock` on the stack failed CWB-07d/e/h while the save still loaded correctly. This qualifies the transition from completed lessons, without playing the full tutorial.

### 5 · Fixed — Lost evaluation replies are bounded in both dedicated drivers

Both drivers now call `boundedCdpCall` and delete the timed-out request. The new unit check passed 2/2. With the environment default set to 30 ms and no per-call override, both real driver evaluation functions rejected in **31 ms**, leaving zero pending entries. On a silent socket, 1,100 ms waits ended after 1,201 ms (custom) and 1,352 ms (parity), also with zero pending entries. The poll sleep and the 1 s minimum per evaluation allow some deadline overrun. Other CDP methods are outside the evaluation timeout contract.

### NOTE — Money switch recovery

The 150 s allowance in `tests/custom-woodland-ui/drive-custom.mjs:542–555` is reasonable for this functional recovery test under forced SwiftShader. The driver deliberately corrupts a reply for a heavy woodland. The check still requires an idle page, removal of the read error and Money On, and a missed deadline sets a failure. The former 15 s loop could wait forever inside a single evaluation. This change puts a real limit on the wait.

I measured one **91,631 ms** DevTools reply after a sequence of 0–3 ms replies. My 420 s outer guard then stopped the entire run before its final verdict. The retry with an 850 s outer guard measured a **91,441 ms** reply, then passed the recovery assertion and the restart-load checks. Both attempts used the unchanged 150 s inner limit. The delay is a real responsiveness concern. A green result here establishes eventual recovery only. Record elapsed recovery time separately and check it on target hardware before drawing player performance conclusions. I did not independently time the base or establish whether GPU rendering has the same delay.

### NOTE — The five-rack approval caption still says two racks

With 106 pending orders in the five-rack journey, the heading said “Work Plan · All racks” but the button said “Approve whole two-rack Work Plan”. The same screenshot used for finding 2 shows the mismatch. The fixed “two-area” wording comes from `src/Core/MultiArea/MultiAreaContracts.cs:170`, converted to “two-rack” by `src/Ui/multi/store.js:784` and used in `src/Ui/multi/panels/work-plan.js:1076`. This wording predates the repair. Execution did affect multiple racks. A count-neutral caption would remove the ambiguity.

## Verification and reproduction

Commands start in `Tools/MultiRackSitkaP1Lab` on the reviewed commit with the supplied read-only P0 reference, Node 22.22.1 and SDK 8.0.134 on PATH. The runs were serial. Each browser probe below starts in the lab directory. The probes stream the pinned code through Node with extra browser actions. They leave the source files and pass criteria unchanged. I used independent injections with `CWB_E2E_FAULTS` unset.

```bash
export W="$(mktemp -d "$HOME/ccfrereview.XXXXXXXX")"
export TMPDIR="$W" NODE_OPTIONS=--no-warnings CCF_ANGLE=gl CHROMIUM=/usr/bin/chromium-browser
export DOTNET="$(command -v dotnet)" NODE="$(command -v node)" BROWSER="$CHROMIUM" EDGE="$CHROMIUM"
node tests/shared/cdp-builder-drivers-bounded.test.mjs
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
```

| Check | Result |
|---|---|
| Builder driver unit test | 2/2 |
| Release UI build | 0 warnings, 0 errors |
| Independent filter and nested overflow, 1280×720 | **117 passed, 0 failed, exit 0** despite both faults |
| Independent original faults plus geometry and Inspect, 1280×720 | 101 passed, 16 failed as expected, exit 1 |
| Unmodified E2E, 1920×1080 | 117 passed, 0 failed, exit 0 |
| Focused Inspect probe, 1280×720 | 10 passed, 1 failed as expected, exit 1 |
| Debug UI build | 0 warnings, 0 errors |
| Timed custom driver, 1280×720 | 35 passes logged before outer timeout, exit 124. Retry 42/42 (1 static, 36 full, 5 restart), exit 0 |

<details>
<summary>Missed flash and Work Plan overflow together</summary>

```bash
(cd tests/custom-woodland-builder-e2e
{ head -n 410 e2e.mjs
cat <<'JS'
  await js(`(() => {
    window.exposed = [];
    new MutationObserver(() => {
      const v = document.querySelector('.view25d-veil');
      if (v) v.style.filter = 'opacity(0)';
    }).observe(id('view25d-host'), {childList:true});
    function sample() {
      const v = document.querySelector('.view25d-veil');
      if (v && getComputedStyle(v).filter === 'opacity(0)' &&
          diag()?.species?.some(x=>x.speciesId==='scots-pine' && x.renderPath==='hidden')) exposed.push(performance.now());
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  })()`);
JS
sed -n '411,432p' e2e.mjs
cat <<'JS'
    if (label.includes('Scots pine')) p.wait('exposed.length>2','exposed',9000).then(()=>p.shot(join(output,'flash.png'))).catch(console.error);
JS
sed -n '433,439p' e2e.mjs
cat <<'JS'
  console.log('EXPOSED',await js('[exposed.length,exposed.at(-1)-exposed[0]]'));
JS
sed -n '440,564p' e2e.mjs
cat <<'JS'
  console.log('PLAN',await js(`(() => {
    const b=id('plan-sheet-body'), m=id('plan-metrics');
    m.style.minWidth='900px';
    b.scrollLeft=200;
    const r=[m.checkVisibility(),b.clientWidth,b.scrollWidth,b.scrollLeft,getComputedStyle(b).overflowX,${NO_OVERFLOW}];
    b.scrollLeft=0;
    return r;
  })()`));
  await p.shot(join(output,'plan.png'));
JS
tail -n +565 e2e.mjs
} | CWB_E2E_OUT="$W/blind" timeout 300s node --input-type=module - 1280x720)
```

</details>

<details>
<summary>Independent mutations for the prior review cases, including denial only on the runner's storage call stack</summary>

```bash
(cd tests/custom-woodland-builder-e2e
{ head -n 410 e2e.mjs
cat <<'JS'
  await js(`(() => {
    new MutationObserver(() => {
      const v = document.querySelector('.view25d-veil');
      if (v) v.style.display='none';
    }).observe(id('view25d-host'), {childList:true});
    for (const n of ['overlay-moisture','extend-tab']) id(n).addEventListener('click',e=>{
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
  })()`);
JS
sed -n '411,474p' e2e.mjs
echo "    if(racks===5) await js('s.recipe.surroundAnchors.gateway.centre.y+=1');"
sed -n '475,543p' e2e.mjs
echo "  await js(\"id('crop-inspect-open').hidden=false\");"
sed -n '544,577p' e2e.mjs
echo "  await js(\"const extra=document.createElement('div');extra.style.cssText='width:2000px;height:10px';id('saves-dialog').append(extra);true\");"
sed -n '578,608p' e2e.mjs
cat <<'JS'
  await p.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(new Error().stack.includes('recordScenarioOneUnlock')) throw Error('runner denied');
      return original.call(this,k,v);
    };`});
JS
sed -n '609,617p' e2e.mjs
echo "  await js(\"id('saves-title').style.minWidth='1800px'\");"
tail -n +618 e2e.mjs
} | timeout 300s node --input-type=module - 1280x720)
```

</details>

<details>
<summary>Persistent Inspect fault after selection</summary>

```bash
(cd tests/custom-woodland-builder-e2e
{ sed -n '1,411p;507,543p' e2e.mjs
cat <<'JS'
  console.log('before',await js("[id('crop-inspect-open').hidden,id('crop-inspect-open').checkVisibility()]"));
  await js(`(() => {
    const b=id('crop-inspect-open');
    new MutationObserver(()=>b.removeAttribute('hidden')).observe(b,{attributes:true,attributeFilter:['hidden']});
    b.removeAttribute('hidden');
    b.scrollIntoView();
  })()`);
  await pause(250);
  console.log('after',await js("[id('crop-inspect-open').hidden,id('crop-inspect-open').checkVisibility()]"));
JS
sed -n '544,545p;587p;706,722p;741,$p' e2e.mjs
} | timeout 120s node --input-type=module - 1280x720)
```

</details>

<details>
<summary>Silent socket and polling deadlines</summary>

```bash
{ echo "import {boundedCdpCall} from './tests/shared/cdp-evaluate-timeout.mjs';"
sed -n '41,74p;119,134p' tests/custom-woodland-ui/drive-custom.mjs
cat <<'JS'
const ws={send(){}}, pending=new Map(), sleep=ms=>new Promise(r=>setTimeout(r,ms)); let seq=0;
const probe=async (fn,map)=>{const t=Date.now(); let result;
try{result=await fn()}catch(e){result=e.message}
console.log(result,Date.now()-t,map.size)};
const c=new Cdp(ws);
await probe(()=>evaluate(c,'1'),c.pending);
await probe(()=>waitFor(c,'1','silent',1100),c.pending);
{
JS
sed -n '98,116p' tests/woodland-builder-parity-unlock/browser-check.mjs
echo "await probe(()=>evaluate('1'),pending);await probe(()=>waitFor('1',1100),pending);}"
} | CDP_EVALUATE_TIMEOUT_MS=30 timeout 6s node --input-type=module
```

</details>

<details>
<summary>Unmodified E2E and custom driver with reply timing</summary>

```bash
timeout 300s node tests/custom-woodland-builder-e2e/e2e.mjs 1920x1080
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug -p:UseSharedCompilation=false
cat >"$W/timing.cjs" <<'JS'
const send = WebSocket.prototype.send;
WebSocket.prototype.send = function(data) {
  const {id,method,params}=JSON.parse(data);
  if(method==='Runtime.evaluate' && params.expression.includes('window.__cwbStore.state.economyEnabled === true')) {
    const start=Date.now();
    const receive = e=>{
      if(JSON.parse(e.data).id!==id) return;
      this.removeEventListener('message',receive);
      console.log('Re-read poll ms',Date.now()-start);
    };
    this.addEventListener('message',receive);
  }
  return send.call(this,data);
};
JS
CWB_VIEWPORTS="1280 720 vp1280" NODE_OPTIONS="--no-warnings --require=$W/timing.cjs" timeout 420s bash tests/custom-woodland-ui/run-custom-edge.sh "$W/edge"
CWB_VIEWPORTS="1280 720 vp1280" NODE_OPTIONS="--no-warnings --require=$W/timing.cjs" timeout 850s bash tests/custom-woodland-ui/run-custom-edge.sh "$W/retry"
```

</details>

This was a focused browser and harness re-review. I did not repeat the original product audit, unrelated UI controls, full parity journey, Unity, desktop or integrated qualification. I stopped the review processes and removed their profiles and scratch files. The existing server was left alone. Dashboard publication remains unverified by this review.

INTEGRATION DECISION: NEEDS CHANGES
