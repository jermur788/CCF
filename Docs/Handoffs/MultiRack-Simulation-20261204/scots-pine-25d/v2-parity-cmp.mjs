// V2 parity evidence for mrk-multi-2d-scots-pine-25d-v1 (disposable; not a repository test, not served).
// Compares buildStandScene output of the base geometry.js (610d9296) and the candidate on identical stands.
// Run outside the repository: make two copies of src/Ui/multi/map/{contract.js,view25d/vendor/} with package.json
// {"type":"module"}, put the base geometry.js in one (git show 610d9296:<path>) and the candidate in the other, then
//   node v2-parity-cmp.mjs file:///<base>/map/view25d/geometry.js file:///<new>/map/view25d/geometry.js
const [baseUrl, newUrl] = process.argv.slice(2);
const B = await import(baseUrl), N = await import(newUrl);
function stand(withPine) {
  const area = { areaId: 'MA-C', extent: { minXM: 0, minZM: 0, sideM: 60 }, polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }],
    groundElevations: [], planted: [], items: [],
    deadwoodLogs: ['sitka-spruce', 'sessile-oak', 'beech', 'downy-birch'].map((sp, i) => ({ deadwoodId: 'DW-' + i, u: 5 + i * 9, v: 55, xM: 5 + i * 9, zM: 5, dbhCm: 30, heightM: 18, windBearing: 40 * i, decayStageIndex: i % 3, speciesId: sp })) };
  const sps = ['sitka-spruce', 'sessile-oak', 'beech', 'downy-birch', 'common-alder', 'mystery'].concat(withPine ? ['scots-pine'] : []);
  let n = 0;
  for (const sp of sps) for (let k = 0; k < 7; k++) { n++; area.items.push({ treeId: 'MA-C-' + String(n).padStart(4, '0'), u: 2 + (n % 9) * 6, v: 2 + Math.floor(n / 9) * 5, xM: 2 + (n % 9) * 6, zM: 58 - Math.floor(n / 9) * 5, elevationM: 0,
    dbhCm: 15 + k * 5, heightM: 10 + k * 2.5, crownBaseM: 3 + k, radiusM: 1.2 + k * 0.5, status: k === 5 ? 'PendingFell' : (k === 6 ? 'ApprovedFell' : 'Living'), isCrop: k === 0, speciesId: sp, standsAsSnag: false, decayStageIndex: -1 }); }
  for (const sp of ['sitka-spruce', 'sessile-oak', 'beech']) { n++; area.items.push({ treeId: 'MA-C-F' + n, u: 30, v: 30, xM: 30 + n % 5, zM: 20, dbhCm: 28, heightM: 16, radiusM: 2, status: 'Felled', speciesId: sp, isCrop: false });
    n++; area.items.push({ treeId: 'MA-C-S' + n, u: 34, v: 30, xM: 34 + n % 5, zM: 24, dbhCm: 26, heightM: 18, radiusM: 2, status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 2, speciesId: sp, isCrop: false }); }
  return { areaId: 'MA-C', visibleAreas: [area], selection: { kind: 'tree', areaId: 'MA-C', id: 'MA-C-0002' }, draftIds: [] };
}
const sumArr = (a, n) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * (1 + (i % 7)); return s.toFixed(5); };
function sceneSig(b, skip) {
  const out = [];
  b.rootGroup.traverse((o) => { if (!o.isInstancedMesh && !o.isMesh && !o.isLineSegments && !o.isLineLoop) return; if (skip(o.name)) return;
    const n = o.isInstancedMesh ? o.count : 1;
    out.push([o.name, o.type, n, o.visible, o.material && o.material.name, o.isInstancedMesh ? sumArr(o.instanceMatrix.array, n * 16) : '', o.instanceColor ? sumArr(o.instanceColor.array, n * 3) : ''].join('|')); });
  return out.sort();
}
const recSig = (b, keep) => (b.assetLayer ? b.assetLayer.records.filter((r) => keep(r.speciesId)) : []).map((r) => JSON.stringify([r.treeId, r.speciesId, r.variant, Array.from(r.trunkMatrix), Array.from(r.crownMatrix), r.barkColor, r.foliageColor, r.dims])).sort();
const pb = B.createSharedPrimitives(), pn = N.createSharedPrimitives();
let fail = 0;
const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
// A. No pine in the stand: the whole scene must be identical.
const fa = stand(false); const ba = B.buildStandScene(fa, pb), na = N.buildStandScene(fa, pn);
const sa = sceneSig(ba, () => false), sn = sceneSig(na, () => false);
check(JSON.stringify(sa) === JSON.stringify(sn), `no-pine stand: all ${sa.length} drawn objects identical (name, type, count, visibility, material, instance matrices, instance colours)`);
check(JSON.stringify(recSig(ba, () => true)) === JSON.stringify(recSig(na, () => true)), `no-pine stand: ${recSig(ba, () => true).length} asset tree records identical`);
check(JSON.stringify(ba.counts) === JSON.stringify(na.counts), 'no-pine stand: counts identical');
const pickSig = (b) => b.pickableTreeMeshes.map((m) => m.name + ':' + m.count + ':' + (m.userData.lookup || []).map((p) => p && p.treeId).join(',')).sort();
check(JSON.stringify(pickSig(ba)) === JSON.stringify(pickSig(na)), `no-pine stand: tree pick list identical (${pickSig(ba).length} meshes, same lookups)`);
check(JSON.stringify(ba.species) === JSON.stringify(na.species), 'no-pine stand: species summaries identical');
check(JSON.stringify(ba.management) === JSON.stringify(na.management), 'no-pine stand: management diagnostics identical');
check(Boolean(ba.management.selectionShade.focal && na.management.selectionShade.focal && na.management.selectionShade.focal.treeId === 'MA-C-0002'), 'selection is exercised: focal selection shade on MA-C-0002 in both builds');
// B. With pine: V2 asset records and every non-pine, non-shared batch identical.
const fb = stand(true); const bb = B.buildStandScene(fb, pb), nb = N.buildStandScene(fb, pn);
const v2 = (sp) => sp !== 'scots-pine';
check(JSON.stringify(recSig(bb, v2)) === JSON.stringify(recSig(nb, v2)), `pine stand: ${recSig(bb, v2).length} sitka/oak/beech asset records identical`);
const skipPine = (name) => /pine|^trunk:spruce/.test(name);
const sb = sceneSig(bb, skipPine), snb = sceneSig(nb, skipPine);
const pickV2 = (b) => pickSig(b).filter((s) => !/pine|^trunk:spruce/.test(s));
check(JSON.stringify(pickV2(bb)) === JSON.stringify(pickV2(nb)), `pine stand: non-pine tree pick batches identical (${pickV2(bb).length})`);
check(JSON.stringify(sb) === JSON.stringify(snb), `pine stand: all ${sb.length} non-pine objects identical (excluding pine batches and the spruce trunk batch pine now joins as a proxy)`);
const spB = bb.species.filter((s) => v2(s.speciesId)), spN = nb.species.filter((s) => v2(s.speciesId));
check(JSON.stringify(spB) === JSON.stringify(spN), 'pine stand: non-pine species summaries identical');
const pineB = bb.species.find((s) => s.speciesId === 'scots-pine'), pineN = nb.species.find((s) => s.speciesId === 'scots-pine');
console.log('INFO base pine renderPath', pineB.renderPath, pineB.crownBuilder, '-> new', pineN.renderPath, pineN.crownBuilder, pineN.assetVariantsUsed);
const v2Mat = (p) => p.assets.diagnostics().materials.filter((m) => !m.includes('scots-pine'));
check(JSON.stringify(v2Mat(pb)) === JSON.stringify(v2Mat(pn)), 'asset material names for V2 species identical and in the same order');
process.exit(fail ? 1 : 0);
