// CCF Multi 2D — Wave 2 Repair 1 (review F-06): measures the all-racks 2.5D read for custom woodlands near the
// 3,000 living-tree cap. Wave 2 makes the page ask for every rack in one C-FENCE lane read (store.js visibleLaneIds), and
// custom woodlands keep the unscaled 512 KiB soft target (MultiViewBudget.ForCustomLaneFiltered) with a 4 MiB hard ceiling.
// This starts a real Release UI server (tests/tutorial-flow-fix/harness.mjs, imported, not modified), creates each
// woodland through the same POST the New Woodland dialog sends, then makes the page's own two reads:
//   GET api/multi/stand                (overview)
//   GET api/multi/stand?lanes=<all>&…  (the lane read with every rack, as Wave 2 sends it)
// (the POST carries the page's own Origin, as the browser would send it) and reports the HTTP status and the exact response size against 512 KiB. A 503 MultiViewPayloadBudgetExceeded reply, or a
// lane reply above 512 KiB, fails the check. No browser, no frame rate (that needs a real GPU).
// Repair 1 result (recorded in the Wave 2 HANDOFF as open risk F-06): near the cap the all-racks read is about 1.9 MiB,
// over the soft target but under the 4 MiB ceiling; the pre-Wave 2 three-rack read was already over the soft target there.
//
// Usage: node tests/wave2-stand-inspection/measure-all-racks-payload.mjs [<out.json>]
// Build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release.
import { writeFile } from 'node:fs/promises';

const { makeScratch, maskUrl, withServer } = await import('../tutorial-flow-fix/harness.mjs');

const SOFT_TARGET_BYTES = 512 * 1024;
const HARD_CEILING_BYTES = 4 * 1024 * 1024;
// Near the cap: 3,000 stems/ha is the recipe maximum and 3,000 living stems the woodland maximum (ForestMakerBounds).
// 8 racks is the maximum rack count. Sizes are chosen so planted stems + edge broadleaves stay just under 3,000.
const CASES = [
  { name: '8 racks, 120 x 100 m, 2,450 stems/ha (dense young Sitka)', recipe: { widthM: 120, lengthM: 100, laneCount: 8, startAgeYears: 15, stemsPerHa: 2450, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 } },
  { name: '8 racks, 100 x 100 m, 2,900 stems/ha (mixed)', recipe: { widthM: 100, lengthM: 100, laneCount: 8, startAgeYears: 22, stemsPerHa: 2900, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 } },
  { name: '5 racks, 120 x 84 m, 2,900 stems/ha (adult Sitka)', recipe: { widthM: 120, lengthM: 84, laneCount: 5, startAgeYears: 40, stemsPerHa: 2900, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 } },
];

const out = process.argv[2] || null;
const results = [];
let failed = 0;
const scratch = await makeScratch();
await withServer(scratch, 'payload', async (pageUrl) => {
  const base = pageUrl.replace(/multi$/, '');
  const get = async (path) => { const r = await fetch(base + path, { cache: 'no-store' }); const text = await r.text(); return { status: r.status, bytes: Buffer.byteLength(text, 'utf8'), text }; };
  for (const c of CASES) {
    const view = JSON.parse((await get('api/multi/view')).text).view;
    const fence = { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision };
    const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, seed: 20261211, ...c.recipe };
    const made = await fetch(base + 'api/multi/woodland/new', { method: 'POST', headers: { 'content-type': 'application/json', origin: new URL(base).origin, referer: pageUrl, 'sec-fetch-site': 'same-origin' },
      body: JSON.stringify({ choice: 'custom', recipe, economyEnabled: false, fence, confirmDiscardUnsaved: true }) });
    const madeText = await made.text();
    if (made.status !== 200) { failed += 1; results.push({ case: c.name, error: 'woodland/new HTTP ' + made.status + ' ' + madeText.slice(0, 300) }); continue; }
    const ov = await get('api/multi/stand');
    const overview = JSON.parse(ov.text);
    const f = overview.fence;
    const lanes = overview.areas.map((a) => a.areaId);
    const laneRead = (ids) => get('api/multi/stand?lanes=' + encodeURIComponent(ids.join(',')) + '&sessionId=' + encodeURIComponent(f.sessionId) +
      '&planStateRevision=' + f.planStateRevision + '&ecologicalYear=' + f.source.ecologicalYear +
      '&annualRevision=' + f.source.annualRevision + '&workRevision=' + f.source.workRevision);
    const ln = await laneRead(lanes);
    // For comparison: three neighbouring racks, the most the page asked for before Wave 2 (active rack + neighbours).
    const three = await laneRead(lanes.slice(0, 3));
    let living = null; let encoding = null;
    try {
      const p = JSON.parse(ln.text);
      encoding = { projectionCompacted: p.projectionCompacted ?? null, stage4Compacted: p.stage4Compacted ?? null };
      // A column-table reply (tablesCompacted) may carry view.areas itself as a table, and has no plain tree arrays.
      const areas = Array.isArray(p.view?.areas) ? p.view.areas : [];
      living = areas.reduce((n, a) => n + (Array.isArray(a.trees) ? a.trees.filter((t) => t.isLiving).length : 0), 0) || null;
      // Then the overview's per-rack stand counts, which cover every rack, give the living count instead.
      if (living === null) living = overview.areas.reduce((n, a) => n + (a.stand?.livingCount ?? 0), 0) || null;
    } catch { /* reported through status/bytes */ }
    const ok = ov.status === 200 && ln.status === 200 && ln.bytes <= SOFT_TARGET_BYTES;
    if (!ok) failed += 1;
    const r = { case: c.name, racks: lanes.length, livingTrees: living, overview: { status: ov.status, bytes: ov.bytes },
      allRacksLaneRead: { status: ln.status, bytes: ln.bytes, kib: Number((ln.bytes / 1024).toFixed(1)), ofSoftTarget: Number((ln.bytes / SOFT_TARGET_BYTES * 100).toFixed(1)) + '%',
        ofHardCeiling: Number((ln.bytes / HARD_CEILING_BYTES * 100).toFixed(1)) + '%', compaction: encoding },
      threeRacksLaneRead: { status: three.status, bytes: three.bytes, kib: Number((three.bytes / 1024).toFixed(1)) },
      code: ln.status === 200 ? null : (() => { try { return JSON.parse(ln.text).code; } catch { return null; } })() };
    results.push(r);
    console.log(`${ok ? 'PASS' : 'FAIL'} ${c.name}: ${lanes.length} racks, living ${living}, lane read HTTP ${ln.status} ${r.allRacksLaneRead.kib} KiB (${r.allRacksLaneRead.ofSoftTarget} of 512 KiB, ${r.allRacksLaneRead.ofHardCeiling} of the 4 MiB ceiling); 3 racks ${r.threeRacksLaneRead.kib} KiB; overview ${ov.bytes} B`);
  }
}, (ok, label) => { if (!ok) { failed += 1; console.log('FAIL ' + label); } });
console.log(`ALL-RACKS-PAYLOAD ${failed === 0 ? 'PASS' : 'FAIL'}: ${results.length - failed} of ${CASES.length} under the 512 KiB soft target`);
if (out) await writeFile(out, maskUrl(JSON.stringify({ softTargetBytes: SOFT_TARGET_BYTES, results }, null, 2)) + '\n');
process.exitCode = failed === 0 ? 0 : 1;
