# Independent review of Sitka spruce Pass 3

- **Task** — `multi-2d-sitka-pass3-assets-v1`
- **Reviewer** — Codex `gpt-6.2-sol`, high reasoning effort, independent of the builder
- **Candidate** — `d4e275dd77891ef0686047ad4d45e7f8af29587d`
- **Base and sole parent** — `503556ee737b166789fbb439a58581877d40197c`
- **Review lane** — `review/multi-2d-sitka-pass3-assets-v1`

INTEGRATION DECISION: NEEDS CHANGES

## Findings

1. **R1 — major — the far-detail budget exposes the slot-prone impostor on large, on-screen trees.** `geometry.js:3962`, `geometry.js:3982`, `geometry.js:3994`. The two LOD1 pools retain 28 + 360 trees, then every remaining candidate goes straight to the 120-triangle LOD2 even if its crown exceeds the LOD1 or LOD0 size threshold. With 432 interior Sitka and a coherent orthographic view, all crown centres are on-screen and **44 trees at 200 px** receive LOD2. At 100 px, 72 receive LOD2 and the scene submits **811,440 tree triangles vs 310,176 on base (2.62×)**. At 200 px the totals are **870,520 vs 368,080 (2.37×)**. The prior 718-triangle model provided a much cheaper intermediate visual than the current LOD1 while avoiding the new impostor. The renderer also requests a shadow update on rebucketing (`adapter.js:398`). These are submitted triangle counts, with frame time, fill and GPU memory unmeasured. The acceptance gap is to keep the 120-triangle impostor out of large on-screen crowns when the budget fills and qualify the resulting cost on a representative dense stand.
2. **R2 — major — one optional Sitka atlas can downgrade the whole CORE scene.** `geometry.js:2342`, `geometry.js:2584`, `geometry.js:2622`, `geometry.js:5973`. Fail just the edge impostor image while every other image succeeds. CORE settles `false`, while Sitka, oak and beech all become unready. The adapter rebuilds the procedural safety net, losing the realistic tree and CORE ground paths even in a scene with zero edge Sitka. Pass 1 is unavailable as a texture-failure fallback. A delayed image likewise holds the shared group pending. Separate Pass 3 readiness from legacy CORE readiness or otherwise preserve the unaffected assets and use the Pass 1 Sitka fallback when the new pack fails.
3. **R3 — minor — a recovered mount can use Pass 3 geometry with the Pass 1 needle atlas.** `geometry.js:2119`, `geometry.js:2212`, `geometry.js:2232`, `geometry.js:2585`. Inject a SITKA3 geometry decode failure on the first mount and let the Pass 1 textures finish. Then dispose and remount in the same page after restoring the decoder. SITKA3 reports decoded, but the live crown material receives the cached Pass 1 image under the shared logical key. The attached image digest remains `1407c527…01fdbd`, where the clean control attaches `c10de6b0…feb27`. Key the decoded-image cache by the selected texture source so retry and remount select matching geometry and atlas bytes.
4. **R4 — major — new opaque crown branches extend the area where clicking a visible tree misses.** `geometry.js:3775`, `geometry.js:3832`, `geometry.js:6366`, `geometry.js:7233`, `adapter.js:693`, `adapter.js:767`. With a single edge Sitka and the normal 40° polar / 22° azimuth, the ray through the sample plane at scene `[55.700, 13.200, -30.000]` first hits an opaque branch at `[56.060, 14.346, -29.108]` among all drawn tree primitives, while the adapter's tree pick list has zero hits. The same ray grid found **648 of 6,045** opaque-bark rays outside the pick targets on the candidate and **315 of 5,457** on base. The proxy limitation predates the patch, and the new art exposes more of it. The numbers describe this grid, with actual screen coverage dependent on foliage occlusion. The Scots pine path already registers solid branch meshes alongside its proxies. Cover this Sitka failure case while keeping alpha-cutout cards out of hit testing.
5. **R5 — minor — the provenance embeds a machine-specific account path.** `pack-sitka3.py:399`, `sitka3-provenance.json:577`, `BUILD-HANDOFF.md:14`. Packing from another machine still stamps the original local account path into the new provenance. Skimming the commit and added prose found no spelled-out personal name. The local account component still appears in the hard-coded path. A workshop-relative source identifier would preserve provenance across machines.

Paths in the findings refer to the candidate. `geometry.js` and `adapter.js` are under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/`. The packer and JSON are in its `assets/` subdirectory.

## Source and test assessment

- All ten changed paths are within the packet fence. The feature is one commit. No changed path belongs to Core, the turntable, surround, Unity assets or settings, packages, project context, or `.p0ref`. Both candidate Git identities are `CCF Agent <agent@ccf.local>`.
- The nine GLBs match the workshop report, manifest and checksums. Only these interactive meshes feed the new payload. Its bark colour and pine normal share existing texture objects. The cold success path attached one needle atlas and three impostor atlases. U25 released all 36 observed Sitka resources exactly once across two dispose calls. The standalone SITKA3 and TREES geometry-failure tests reach Pass 1 and V2 respectively. R2 and R3 cover separate image failure and repeat-mount paths.
- Per-form reference heights, DBH, crown bases and visible p95 radii match the workshop. The runtime keeps the existing independent trunk / crown transforms, the engine-driven dimensions and the existing display lean and footprint variation. U25 verified matrix scaling across all three forms with maximum error `2.4e-6`. The form selection is display-only. The yaw sign is correct with scene Z flipped: local +X maps to world `(cos(yaw), sin(yaw))`. The four stand-edge checks pass with worst outward cosine `0.9685`. The stand's central extraction track can share a rack boundary, so this is a useful directional cue there. The rule treats every polygon boundary as an edge, including a stocked adjoining plot or a blocked track module. It measures the rack boundary rather than canopy openness.
- The packer preserves the RGB vertex data, and the Lambert foliage multiplies it by the instance colour and atlas. The instance-colour path retains deterministic variation, selection/competitor shading and the exact existing pending/approved override values. U25 confirms cutoffs and material sharing, that alpha-to-coverage is on for opaque Sitka cutouts, and that the transparency toggle disables it during blending then restores it. Actual needle edges, tone, tint legibility and the transparency result in WebGL are unverified.
- Two updated tests change expected counts tied to the new models and readiness group. The realistic-tree test splits the old joint material assertion, preserves oak/beech checks and independently checks the geometry block. Its Sitka replacement assertions move to U25. The transform oracle uses runtime-selected references, while U25 separately pins their dimensions. U25 genuinely exercises the synthetic budget, hysteresis, texture readiness, fallback and disposal assertions it labels. It does not test texture rejection or retry, actual picking, or rendered performance. The U25 budget assertions expressly permit visible 100 and 200 px impostors.
- Turntable `30/30`, competitor badges `22/22` and camera controls `48/48` passed. The existing management-graphics gate still has the four base failures below. Its other 115 assertions passed on both revisions. Browser interaction and rendered Work Plan highlights were outside the run.

## Required gates and outputs

Candidate commands ran in `Tools/MultiRackSitkaP1Lab` unless indicated otherwise. The detached base used the Files CCF worktree area. The Node tests on base ran without a second copy of `.p0ref`. Dashboard synchronization remains an outstanding operational item after the branch handoff.

| Gate | Command | Result |
|---|---|---|
| Fetch and identity | `git fetch origin`<br>`git rev-parse origin/integration/2d-sim origin/feat/multi-2d-sitka-pass3-assets-v1 origin/main`<br>`git checkout -b review/multi-2d-sitka-pass3-assets-v1 d4e275dd77891ef0686047ad4d45e7f8af29587d`<br>`git rev-parse HEAD`<br>`git show -s --format='%H %P %aN <%aE> %cN <%cE>%n%B' d4e275dd` | **PASS**. Exact candidate/base above. Protected main `bdeb6a324acaf4129c10fb0846faac8b64974360`. |
| Toolchain and build | `/usr/bin/dotnet --version`<br>`/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**. SDK `8.0.133`. `Build succeeded. 0 Warning(s) 0 Error(s)`, `00:00:20.56`. |
| Module graph | `export NODE_OPTIONS=--no-warnings`<br>`"$HOME/.local/share/vite-plus/bin/node" --version`<br>`"$HOME/.local/share/vite-plus/bin/node" build/2d-gate/module-graph.mjs` | **PASS**. `v26.14.0`. `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag`. |
| Packer | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-sitka3.py --workshop "$workshop" --check` | **PASS**. Generated block reproducible and provenance matches. `5194192` bytes, SHA-256 `87044739a0ce334635f2c7defd04bae1406fa12d4ca7cd3c59cdb02adccce334`. |
| Legacy payloads | Python block comparison below | **PASS**. All seven blocks identical against base. |
| Source provenance | Python GLB check below, plus workshop report and handoff readback | **PASS**. Nine source file digests, node triangle counts and reference dimensions match. |
| Targeted Node suites | Same loop below on both checkouts | Candidate **27 PASS, 3 FAIL**. Base **26 PASS, 3 FAIL**. Identical failure locations and messages. U25 adds **30/30 PASS**. Updated realistic-trees **23/23**, Scots pine assets **32/32**, adapter readiness **27/27**. |
| Turntable | `NODE_OPTIONS=--no-warnings "$HOME/.local/share/vite-plus/bin/node" tests/crop-turntable/turntable.test.mjs \| tail -n 3` on both revisions | **PASS**. Both report `crop-turntable: 30 checks PASS`. |
| Write fence and whitespace | `git diff --name-status 503556ee d4e275dd`<br>`git diff --check 503556ee d4e275dd`<br>`git diff --check`<br>`git status --short --branch` | **PASS**. Ten in-fence paths, both whitespace checks silent, candidate clean before the report. |
| Core reference | `git check-ignore Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` and the copy and SHA-256 commands below. The hash was repeated after testing. | **PASS**. `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` both times. |
| Listeners | `ss -H -ltn '( sport = :33767 or sport = :43649 or sport = :46593 )'` | **PASS**. Empty before and after the checks. |
| R1–R4 supplementary probes | Node stdin commands below | **FAIL** on the behavior in the findings. Controls ran on base where applicable. |
| Excluded gates | Full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity, `build-p0-core-ref.sh` | **NOT RUN** per packet. Browser visuals, frame time, fill and GPU memory **NOT RUN**. |

### Three repeated failures

- `tests/view25d-assets/test-asset-geometry.mjs:237`, exit 1. “Sitka/oak/beech report the asset render path; Scots pine, Downy birch, Common alder and the unknown species keep the procedural fallback”. The test asserts an outdated procedural Scots pine expectation. Earlier transform and tint assertions ran.
- `tests/view25d-assets/test-asset-log-orientation.mjs:37`, exit 1. `TypeError: Cannot read properties of null (reading 'reference')`, after the same three species log checks pass.
- `tests/view25d-management-graphics/test-mg-units.mjs`, exit 1. `MG-UNITS FAIL: 4 of 119 assertions failed`. Same failures for **GR-U01** (GROUND ends the file), asset crowns never rise above H (same worst `1.7e+0 m`), **SP-U14** (old quick-mark source contract), and **UC-U10** (T shortcut source guard).

The dormant external DEADWOOD/REGEN workshop comparisons in `test-workshop-payload.mjs` reported missing workshop paths and skipped that subcheck on both lanes.

### Existing payload fingerprints

| Block | Bytes | SHA-256 on both revisions |
|---|---:|---|
| ASSET | 3359718 | `a6cc013cd73d69545c36d3a3c3ade6278a2940203a1cc798d6cec3d4d66384b0` |
| GROUND | 3767686 | `027ab0af8f6abafa4c3a9931880f269c45bea23e8d661b8ea775b6dd092a91cc` |
| PINE | 5734231 | `da4c31385bdff2693da78bea8b645a61f4b82dd266747a525bfe72af409a5892` |
| TREES | 8849311 | `1e23823b21f49c0d4c1e92894588086ec225f5395146a0d7477cd00f31ddc1a3` |
| HEDGEROW | 2863586 | `7ae67e8a10fad1358ee41f22a140065530662a2644c968c643510edd7ded1c4a` |
| DEADWOOD | 4145506 | `c74beb35904766bfbdd7acf134c9d0cf05d620212564974fce507f3ed4d78cd7` |
| REGEN | 3442050 | `863f72b6a20cf08981f613fd2ba68c2fd4cb19d0986023c58d556a35d5e1dc4e` |

### Workshop GLBs read independently

| File | Triangles | Bytes | SHA-256 |
|---|---:|---:|---|
| `sitka-spruce-mature-lod0.glb` | 8118 | 3516300 | `c032a4c9a36c2f6e7c8df63dd36a2d2601243678a06013f91af42945875d1ff3` |
| `sitka-spruce-mature-lod1.glb` | 2230 | 3058728 | `e73912c874795983c39f6f76ce1e19d67df3f30be7002a8b4380f7d996da091b` |
| `sitka-spruce-mature-lod2.glb` | 120 | 2208748 | `074e4f56580c7199bf850c725c1af15e4224954de6c845a32c28d58fba073632` |
| `sitka-spruce-mature-edge-lod0.glb` | 10276 | 3690464 | `4ac172b73da7f6434c7a7340ee073dc0941ef9b0273d5c9bda3da3dc6603813c` |
| `sitka-spruce-mature-edge-lod1.glb` | 2726 | 3097068 | `bfe0a990f1b5a04e0e8e3aa6834cf03c9ff89923b148113c7d4ca27bffb4f8f8` |
| `sitka-spruce-mature-edge-lod2.glb` | 120 | 2847680 | `132a868523efe06df87d4488f6c145240befb7d55daaded4055faae1f9c5056f` |
| `sitka-spruce-mature-open-lod0.glb` | 10600 | 3656756 | `20e1d98080a256bb1b6bc355e8a65640d8b74ceca22a9401a3015995443e59a5` |
| `sitka-spruce-mature-open-lod1.glb` | 2862 | 3099428 | `e1479f8a1929eb18b612ed69ffd6131c12849caa156698933f61ad77d117b662` |
| `sitka-spruce-mature-open-lod2.glb` | 120 | 2598624 | `3aae53d59f0a8a9a7e6a51fec05890ecf133e57b8a5bd058a3713acf022ec05d` |

Manifest reference `H / DBH / B / visible p95 radius` in metres is interior `22 / 0.34 / 8.0 / 2.63`, edge `22 / 0.38 / 1.7 / 3.42`, open `20 / 0.50 / 1.1 / 3.94`. Workshop report status is still pilot candidate pending owner visual sign-off.

## Reproduction commands

### Setup and test loop

Run setup at the repository root. Read the workshop files in place. The temporary base worktree was removed after testing.

```bash
ref_src="$HOME/.t3/worktrees/CCF-Primary/hedgerow-deblob-v1/Tools/MultiRackSitkaP1Lab/.p0ref"
cp -a "$ref_src" Tools/MultiRackSitkaP1Lab/
sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
BASE_LANE=$(mktemp -d "/media/$(id -un)/Files/CCF/Worktrees/CCF-Sitka-Pass3-Review-Base.XXXXXX")
git worktree add --quiet --detach "$BASE_LANE" 503556ee737b166789fbb439a58581877d40197c
git -C "$BASE_LANE" rev-parse HEAD
workshop="/media/$(id -un)/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202"
cat "$workshop/reports/SITKA-PASS3-REPORT.md"
```

Run the following inside `Tools/MultiRackSitkaP1Lab` on each revision.

```bash
export NODE_OPTIONS=--no-warnings
node_bin="$HOME/.local/share/vite-plus/bin/node"
for test in tests/view25d-slice/test-*.mjs tests/view25d-assets/test-*.mjs tests/view25d-management-graphics/test-mg-units.mjs tests/view25d-hedgerows/test-*.mjs; do
  result=$("$node_bin" "$test" 2>&1)
  status=$?
  printf '\n%s exit=%d\n' "$test" "$status"
  if (( status )); then printf '%s\n' "$result"; else printf '%s\n' "$result" | tail -n 2; fi
done
```

### Block identity and GLB provenance

Run the first command at the candidate root. The second uses the same workshop path from setup.

```bash
python3 -I -B - <<'PY'
import hashlib, pathlib, re, subprocess
p = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js'
before = subprocess.check_output(['git', 'show', '503556ee:' + p])
after = pathlib.Path(p).read_bytes()
for key in ('ASSET','GROUND','PINE','TREES','HEDGEROW','DEADWOOD','REGEN'):
    pattern = rb'^// ==== BEGIN GENERATED ' + key.encode() + rb' PAYLOAD.*?^// ==== END GENERATED ' + key.encode() + rb' PAYLOAD ==== //\n'
    left, = re.findall(pattern, before, re.M | re.S)
    right, = re.findall(pattern, after, re.M | re.S)
    assert left == right, key
    print(key, len(right), hashlib.sha256(left).hexdigest(), hashlib.sha256(right).hexdigest(), 'IDENTICAL')
PY

python3 -I -B - "$workshop" <<'PY'
from pathlib import Path
from hashlib import sha256
from struct import unpack_from
import json
import sys
from itertools import product
root = Path(sys.argv[1]) / 'exports'
manifest = json.loads((root / 'asset-manifest.json').read_bytes())
entries = {e['file']: e for e in manifest['assets']}
sums = {name: h for h, name in (line.split(maxsplit=1) for line in (root / 'SHA256SUMS.txt').read_text().splitlines() if line.strip())}
assert len(sums) >= 9
for form, lod in product(('', '-edge', '-open'), range(3)):
    name = f'sitka-spruce-mature{form}-lod{lod}.glb'
    raw = (root / name).read_bytes()
    magic, version, file_size, json_size, chunk_type = unpack_from('<4sIII4s', raw)
    assert (magic, version, file_size, chunk_type) == (b'glTF', 2, len(raw), b'JSON')
    g = json.loads(raw[20:20+json_size]); e = entries[name]; h = sha256(raw).hexdigest()
    assert h == sums[name] == e['sha256']
    tris = {}
    for node in g['nodes']:
        ps = g['meshes'][node['mesh']]['primitives']
        assert all(p.get('mode', 4) == 4 for p in ps)
        tris[node['name']] = sum(g['accessors'][p['indices']]['count'] // 3 for p in ps)
    assert set(tris) == {'Trunk', 'Crown'}
    tris['Total'] = sum(tris.values())
    assert tris == e['triangles']
    print(name, len(raw), tris['Total'], h)
for form, g in manifest['sitkaPass3']['growthForms'].items():
    print(form, g['heightM'], g['dbhM'], g['crownBaseM'], g['visibleCrownRadiusMaster']['p95'])
PY
```

### Supplementary Node probes

Each block runs separately from the simulator directory. R1 gives LOD0/1/2 counts `[0,360,72]` and `[0,388,44]` on the candidate at 100 and 200 px, vs `[0,0,432]` and `[0,28,404]` on base.

```bash
NODE_OPTIONS=--no-warnings "$HOME/.local/share/vite-plus/bin/node" --input-type=module <<'JS'
import { buildStandScene, createSharedPrimitives } from './src/Ui/multi/map/view25d/geometry.js';
import { OrthographicCamera, Matrix4, Vector3 } from './src/Ui/multi/map/view25d/vendor/three.module.min.js';
const area = { areaId:'MA-D', extent:{minXM:0,minZM:0,sideM:80},
  polygon:[[0,0],[80,0],[80,80],[0,80]].map(([xm,zm]) => ({xm,zm})), groundElevations:[], planted:[], items:[] };
for (let i=0;i<432;i++) {
  const x = 10 + (i % 24) * 2.5, z = 10 + Math.floor(i / 24) * 2.5;
  area.items.push({treeId:'MA-D-' + i,u:x,v:z,xM:x,zM:z,elevationM:0,dbhCm:30,heightM:20,crownBaseM:8,radiusM:2.5,status:'Living',speciesId:'sitka-spruce'});
}
const p = createSharedPrimitives();
const b = buildStandScene({areaId:area.areaId,mapMode:'tree',selection:null,draftIds:[],visibleAreas:[area]},p);
const camera = new OrthographicCamera(-48,48,27,-27,-400,1600);
camera.position.copy(new Vector3(55,88,24));
camera.lookAt(38.75,10,-31.25);
camera.updateMatrixWorld();
const centres = area.items.map(i => new Vector3(i.xM,14,-i.zM).project(camera));
console.log({onScreenCentres:centres.filter(v=>Math.abs(v.x)<=1&&Math.abs(v.y)<=1).length});
const viewProjection = new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
for (const scale of [1,2]) {
  b.assetLayer.updateLod({viewProjection,pxPerM:20*scale,viewportWidthPx:1920*scale,viewportHeightPx:1080*scale});
  const { lodCounts, trianglesByLod, farDetailTrees } = b.assetLayer.stats();
  console.log({crownPx:100*scale,lodCounts,trianglesByLod,farDetailTrees,triangles:trianglesByLod.reduce((a,b)=>a+b,0)});
}
b.dispose();
p.dispose();
JS
```

R2 forces exactly the new edge impostor to fail on the candidate. Candidate reports `rejected=1`, `core=false`, and readiness `[false,false,false,true]` in Sitka/oak/beech/pine order. Base reports `rejected=0`, `core=true`, and four ready species.

```bash
NODE_OPTIONS=--no-warnings "$HOME/.local/share/vite-plus/bin/node" --input-type=module <<'JS'
import { createHash } from 'node:crypto';
import * as G from './src/Ui/multi/map/view25d/geometry.js';
const key = 'sitka-spruce-impostor-edge';
const target = '37f4fb5b';
let rejected = 0;
globalThis.document = {};
globalThis.Image = class {
  set src(uri) {
    const hash = createHash('sha256').update(Buffer.from(uri.split(',')[1], 'base64')).digest('hex');
    queueMicrotask(() => { if (hash.startsWith(target)) { rejected++; this.onerror(); } else this.onload(); });
  }
};
const p = G.createAssetPrimitives();
const core = await p.whenCoreReady;
await p.whenReady;
console.log({ rejected, core, error: p.error, ready: ['sitka-spruce','sessile-oak','beech','scots-pine'].map(s => p.speciesReady(s)), sitkaLod0: p.modelFor('sitka-spruce','mature',0).triangles });
if (G.decodeSitka3Payload && (rejected !== 1 || core || !p.error.includes(key))) throw Error('unexpected injection result');
p.dispose();
JS
```

R3 runs on the candidate. The clean control repeats the command with `rejectGeometry` initialized to `false` and matches the Pass 3 digest on both mounts. The injected run retains the Pass 1 digest on both mounts.

```bash
NODE_OPTIONS=--no-warnings "$HOME/.local/share/vite-plus/bin/node" --input-type=module <<'JS'
import { createHash } from 'node:crypto';
import * as G from './src/Ui/multi/map/view25d/geometry.js';
const key = 'sitka-spruce-foliage';
const packed = 'c10de6b0610385696bd8d5e8580ae9e50ca6e223ffaca54d5d1d831065ffeb27';
const realAtob = globalThis.atob;
let rejectGeometry = true;
globalThis.atob = s => {
  if (rejectGeometry && s.length === 4 * Math.ceil(1323664 / 3)) throw Error('injected SITKA3 atob');
  return realAtob(s);
};
globalThis.document = {};
globalThis.Image = class {
  set src(uri) {
    this.hash = createHash('sha256').update(Buffer.from(uri.split(',')[1], 'base64')).digest('hex');
    queueMicrotask(() => this.onload());
  }
};
for (const stage of ['initial mount','retry']) {
  const p = G.createAssetPrimitives();
  await p.whenReady;
  const texture = p.modelFor('sitka-spruce','mature',0).primitives.find(x => x.role === 'foliage').material.map;
  console.log({stage, sitka3:p.diagnostics().sitka3.state, actual:texture.image.hash, matchesPass3:texture.image.hash === packed});
  p.dispose();
  rejectGeometry = false;
}
JS
```

R4 runs on both revisions with the same ray grid and logs the first miss and aggregate counts.

```bash
NODE_OPTIONS=--no-warnings "$HOME/.local/share/vite-plus/bin/node" --input-type=module <<'JS'
import { buildStandScene, createSharedPrimitives } from './src/Ui/multi/map/view25d/geometry.js';
import { Raycaster, Spherical, Vector3 } from './src/Ui/multi/map/view25d/vendor/three.module.min.js';
const polygon = [[0,0],[60,0],[60,60],[0,60]].map(([xm,zm]) => ({xm,zm}));
const area = { areaId:'MA-R', extent:{minXM:0,minZM:0,sideM:60}, polygon, groundElevations:[], planted:[], items:[
  { treeId:'MA-R-0001', u:59, v:30, xM:59, zM:30, elevationM:0, dbhCm:38, heightM:22, crownBaseM:8, radiusM:3.42, status:'Living', speciesId:'sitka-spruce' }
]};
const p = createSharedPrimitives();
const b = buildStandScene({areaId:area.areaId,mapMode:'tree',selection:null,draftIds:[],visibleAreas:[area]},p);
b.assetLayer.setUniformLod(0);
b.rootGroup.updateMatrixWorld(true);
const dir = new Vector3().setFromSpherical(new Spherical(1,40*Math.PI/180,22*Math.PI/180));
const bark = b.assetLayer.meshes.filter(m => m.visible && m.userData.primitiveRole === 'bark');
const r = new Raycaster();
let visibleBarkHits = 0, missedBark = 0, first;
for (let dx = -4; dx <= 4; dx += .05) for (let y = -1; y <= 24; y += .05) {
  const aim = new Vector3(59+dx,y,-30);
  r.set(aim.clone().addScaledVector(dir,60),dir.clone().negate());
  const hit = r.intersectObjects(bark,false)[0];
  if (!hit) continue;
  visibleBarkHits++;
  if (r.intersectObjects(b.pickableTreeMeshes,false).length) continue;
  missedBark++;
  first ??= { aim: aim.toArray().map(n=>+n.toFixed(3)), hit:hit.point.toArray().map(n=>+n.toFixed(3)), primitive: hit.object.name };
}
console.log({ form:b.assetLayer.records[0].growthForm ?? 'base', visibleBarkHits, missedBark, first });
const aim = new Vector3(55.7,13.2,-30);
r.set(aim.clone().addScaledVector(dir,60),dir.clone().negate());
const all = b.assetLayer.meshes.filter(m => m.visible);
console.log({ first: r.intersectObjects(all,false)[0]?.object.name, treeHits: r.intersectObjects(b.pickableTreeMeshes,false).length });
b.dispose();
p.dispose();
JS
```

## Delta re-review of Repair 1 (7c33255e)

- **Task** — `multi-2d-sitka-pass3-assets-v1`
- **Reviewer** — Codex `gpt-6.2-sol`, high reasoning effort, independent of the builder
- **Candidate** — `7c33255e02f14d843293734da1bb64abb98c2be5`, sole parent `d4e275dd77891ef0686047ad4d45e7f8af29587d`
- **Base** — `503556ee737b166789fbb439a58581877d40197c`
- **Target** — `origin/integration/2d-sim`. This technical review decision supersedes the first review for the repaired head.

INTEGRATION DECISION: NEEDS CHANGES

### Original findings

| Finding | Verdict | Independent result |
|---|---|---|
| R1 — budget overflow and cost | **PASS** for the reported budget defect | With all 432 centres on-screen, at 100 px the base submits `310176` triangles, LOD counts `[0,0,432]`. Repair 1 submits `331776` (1.07×), counts `[0,0,432,0]`. At 200 px the base submits `368080`, counts `[0,28,404]`. Repair 1 submits `372712` (1.01×), counts `[0,28,404,0]`. The last slot stays empty in both cases. R7 covers a separate route to the impostor at the viewport edge. |
| R2 — optional image poisons CORE | **PASS** for the reported failure | Rejected exactly one edge-impostor image. `whenCoreReady === true`, CORE error `null`, readiness `[true,true,true,true]` in Sitka/oak/beech/pine order, SITKA3 state `failed` with its own image error, Sitka LOD0 `10414` triangles. Base rejects zero images, reports the same four ready species and `10414` Sitka triangles. With CORE released first in the mounted probe, oak/beech and `asset:forest-floor` appear during SITKA3 pending. Releasing SITKA3 draws the correct living Sitka after one more rebuild on either success or failure. R6 covers the deadwood fallback during the pending interval. |
| R3 — remount attaches Pass 1 atlas to Pass 3 | **PASS** | Injected the SITKA3 geometry decode failure before the first mount and restored the decoder before remount. First mount uses `sitka-spruce-foliage` with digest `1407c527852b16018364517fd97e7071d398272fd08a2c7f235516ea9ca1fdbd`. Remount uses `sitka-spruce-pass3-foliage` with digest `c10de6b0610385696bd8d5e8580ae9e50ca6e223ffaca54d5d1d831065ffeb27`. Both clean-control mounts use the Pass 3 key and digest. |
| R4 — opaque branch rays miss the picker | **PASS** | The original 0.05 m ray grid yields 6,045 bark hits and zero misses on Repair 1, versus 5,457 hits and 315 misses on base. The original ray first hits the edge crown bark and now has one tree-pick hit. Pickable Sitka meshes use the same per-instance lookup as pine, and the tests check alignment and exclusion of cut-out cards. |
| R5 — local workshop path in provenance | **PASS** | The regenerated JSON reports `<CCF-Asset-Workshop>/Realistic-Tree-Pilot-20261202` and the packer uses the same identifier. The packer and JSON have no absolute account path. Both candidate commits use `CCF Agent <agent@ccf.local>` for author and committer. The builder handoff's toolchain paragraph still mentions its local checkout directory. |

### New findings

Paths below refer to the candidate under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/`.

- **R6 — minor — pending living Sitka textures also downgrade its existing deadwood.** `geometry.js:5970`, `geometry.js:5985`, `geometry.js:6220`, `geometry.js:6258`, `geometry.js:6604`. Mount a scene containing a Sitka stump, standing snag and fallen log and an oak of each as control. Park the workshop deadwood images and the SITKA3 images, then settle CORE. Repair 1 reports `assetStumps=1, assetSnags=1, assetLogs=1` for the oak alone, with the three Sitka features drawn procedurally. Base reports `2,2,2` at the same point. Settling just SITKA3 on either success or failure restores `2,2,2`. A stalled optional living-tree atlas can therefore keep these ready deadwood assets downgraded while the workshop pack is also pending or unavailable. Gate the retained deadwood path on its existing CORE readiness and available model.
- **R7 — major — the off-screen shortcut can switch a large, partly visible crown to the tiny impostor.** `geometry.js:3954`, `geometry.js:3956`, `geometry.js:3991`. The shortcut uses the engine crown radius plus 1 m around the crown centre. The derived cards can extend beyond that margin. For the edge tree and orthographic view below, the nominal crown is 410.4 px, automatic selection returns LOD3, and all its vertices are left of the viewport (largest clip-space X after division `-1.00592`). Forced far LOD2 crosses the viewport (largest X `-0.95362`). Of 46 sampled in-view foliage points, three sample atlas alpha above the 0.45 cutoff, including a sample about 9 px inside the view with alpha `228/255`. This establishes a panning boundary where the shortcut removes foliage from a large crown that the far model still draws. Use conservative projected bounds for the shortcut, or apply the tiny size requirement to the off-screen path as well. This is a geometry and texture-sampling reproduction.
- **R8 — minor — the diagnostic reports Pass 3 in use while a mount draws hidden or procedural Sitka.** `geometry.js:2588`, `geometry.js:2720`, `geometry.js:2742`. During the CORE-first probe, `sitka3.inUse=true` while the living Sitka is hidden and the SITKA3 state is `pending`. When CORE fails and the SITKA3 images succeed, `inUse` stays true while Sitka is procedural. On successful mounts the generic `trianglesPerTree.sitka-spruce.mature` reports the retained Pass 1 counts `[10414,2786,718]` alongside the four Pass 3 counts in `sitka3.trianglesByForm.interior`. Make active-use diagnostics reflect what can actually draw and identify counts that describe the fallback table.

### Test and runtime assessment

- The four edited existing suites retain their relevant checks. The realistic-tree test still checks the TREES block byte for byte and pins the oak/beech material and batch behavior. It uses the chosen model reference for transform checks, with U25 independently pinning all three Pass 3 references and transforms. The Scots pine assets suite checks the replacement Sitka bark material and model while keeping the pine expectations. The picking suite adds Sitka bark batches, preserves the 27-batch pine expectation and checks lookup alignment for both species.
- The edited adapter readiness suite keeps its pine, CORE, paths and stale-callback checks. Its fixture puts the four SITKA3 images in the CORE release bucket. Its `27/27` result cannot exercise the new SITKA3-only transition. The separate mounted probe here released those images independently and checked success, failure, SITKA3-first, same-tick settlement, CORE failure, and unmount. It observed one actual build for both groups settling together, zero SITKA3-triggered builds after CORE failure, and zero draws after unmount. R6 and R8 were visible during that probe.
- U25's 39 assertions cover the relevant mesh/material and transform replacements, cutoff and hysteresis, the isolated texture rejection and remount, and disposal. All 49 observed Pass 1 and Pass 3 Sitka resources emitted exactly one dispose event. The LOD3 force and stats paths correctly route a mixed stand to `[0,0,3,1]` for three other species and one Sitka. A force override is lost across scene rebuilds, including SITKA3 settlement. Base already loses a forced LOD0 on a pine rebuild (counts `[3,0,0]` then `[0,0,4]`). U25's off-screen matrix puts the whole fixture far outside the viewport, so it leaves the panning case in R7 uncovered.
- **D-1 — owner confirmation pending.** The offline LOD1-derived intermediate is a sound way to recover the budget's original cost profile. It uses the nine pinned interactive sources and yields 768/832/736 triangles for interior/edge/open. Applying the previously approved Pass 1 method to Pass 3, with every third card at ×1.5, is the builder's decision for owner confirmation. That confirmation item is independent of the defects above.

### Commands and results

Run from `Tools/MultiRackSitkaP1Lab` in the detached candidate, except Git setup and whitespace checks from the repository root. The base Node run used a separate detached checkout. `workshop` points to the supplied read-only `Realistic-Tree-Pilot-20261202` root and `ref_src` to the supplied `.p0ref` donor. Both detached worktrees used the Files CCF volume.

| Check | Command | Result |
|---|---|---|
| Git identity and setup | `git fetch origin`; `git rev-parse origin/integration/2d-sim origin/main origin/review/multi-2d-sitka-pass3-assets-v1 origin/feat/multi-2d-sitka-pass3-assets-v1`; `git switch --create review-r1-work origin/review/multi-2d-sitka-pass3-assets-v1`; `git worktree add --detach "$candidate" 7c33255e02f14d843293734da1bb64abb98c2be5`; `git worktree add --detach "$base" 503556ee737b166789fbb439a58581877d40197c` | **PASS**. Exact candidate and base above. Review parent `b55997d20366a455dcf2ad5b49330b00fd52cc72`; protected main `bdeb6a324acaf4129c10fb0846faac8b64974360`. |
| Build | `cp -a "$ref_src" .`; `/usr/bin/dotnet --version`; `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**. SDK `8.0.133`, build succeeded in 23.80 s, 0 warnings, 0 errors. |
| Module graph | `export NODE_OPTIONS=--no-warnings`; `node_bin="$HOME/.local/share/vite-plus/bin/node"`; `"$node_bin" --version`; `"$node_bin" build/2d-gate/module-graph.mjs` | **PASS**. Node `v26.14.0`. 41 modules, acyclic, all reachable from `main.js`, one module script tag. |
| Workshop packer | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-sitka3.py --workshop "$workshop" --check` | **PASS**. Generated block reproducible and provenance matches. 5,292,259 bytes, SHA-256 `2b56ef287907273c06c14263f7ef20df7fae468a86102162af1e29a5e87947b9`. |
| Legacy blocks | First Python block comparison above via `python3 -I -B -` | **PASS**. ASSET, GROUND, PINE, TREES, HEDGEROW, DEADWOOD and REGEN are each byte-identical to base and match the fingerprints above. |
| Required Node suites | Original Node loop above, with `tests/crop-turntable/turntable.test.mjs` added to the glob list on both revisions | Candidate **28 PASS, 3 FAIL**. Base **27 PASS, 3 FAIL**. Failures match by assertion and message. U25 **39/39**, realistic trees **23/23**, Scots pine assets **32/32**, adapter readiness **27/27**, picking **13/13**, turntable **30/30**, badges **22/22**, camera **48/48**. |
| Fence and whitespace | `git diff --name-status 503556ee 7c33255e`; `git diff --check 503556ee 7c33255e`; `git diff --check`; `git status --short --branch` | **PASS**. All 11 paths inside the fence, whitespace checks silent, both test worktrees clean. |
| Core reference | `git check-ignore .p0ref/SitkaLab.Core.dll`; `sha256sum .p0ref/SitkaLab.Core.dll` before and after the checks; `diff -qr "$ref_src" .p0ref` afterward | **PASS**. SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` both times. Directory comparison silent. |
| Ports | `ss -H -ltn '( sport = :33767 or sport = :43649 or sport = :46593 )'` before and after | **PASS**. Empty output both times. |
| Supplementary probes | Original R1–R4 Node stdin probes above with the adaptations below | **PASS** against the original failure cases. Mounted, viewport and diagnostic follow-up probes **FAIL** for R6–R8. |
| Excluded gates | Full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity, `build-p0-core-ref.sh` | **NOT RUN** per packet. Browser visuals, rendered Work Plan highlights, real frame time, fill and GPU memory **NOT RUN**. Dashboard synchronization remains an outstanding operational item after the branch handoff. |

The three repeated failures were `test-asset-geometry.mjs:237` (the stale procedural Scots pine expectation), `test-asset-log-orientation.mjs:37` (null model reference after the three legacy log assertions), and `test-mg-units.mjs` (4/119: GR-U01, crown height envelope at the same worst 1.7 m, SP-U14, UC-U10). The DEADWOOD/REGEN external-workshop comparisons in `test-workshop-payload.mjs` skipped on both revisions with the default workshop directories absent.

### Probe adaptations

Use the `NODE_OPTIONS=--no-warnings "$HOME/.local/share/vite-plus/bin/node" --input-type=module` commands in the first review.

- R1 and R4 ran on both revisions. R1 drops the former `farDetailTrees` diagnostic and reports all entries returned by `lodCounts` and `trianglesByLod`. R4 uses the same camera direction and grid as before.
- R2 ran on both revisions. It rejects the same edge hash prefix `37f4fb5b`. On the repaired head the fault assertion expects one rejection, CORE true, CORE error null, `p.sitka3State === 'failed'`, and the failing key in `p.diagnostics().sitka3.error`.
- R3 ran on the candidate with the geometry blob length guard updated to `4 * Math.ceil(1390808 / 3)`. It prints the selected foliage primitive's texture key with each SHA-256. A fresh process with `rejectGeometry = false` gives the clean control.
- The mounted probe used the first half of `tests/view25d-slice/test-scots-pine-adapter-readiness.mjs` through `mountCase`, evaluated via Node stdin with `import.meta.url` set to the original test file URL. It added a parked SITKA3 group ahead of the existing classifier using the PNG data URI lengths `'data:image/png;base64,'.length + 4 * Math.ceil(t.embeddedBytes / 3)` from the four embedded provenance records. The test frame adds live oak and beech, paired Sitka/oak Felled and standing NaturalDead stems, and one decay-stage `-1` log per species. Release `core` while `packs` and `sitka3` are parked, and read `assets.sitka3`, `counts.assetStumps`, `counts.assetSnags`, `counts.assetLogs` and drawn ground. Release SITKA3 alone and repeat, with a second run rejecting the edge-impostor image. The base control uses the same added frame records and keeps `packs` parked.
- For R7, use the R4 scene and node imports, with `crownBaseM: 1.7` and the same edge tree ID/position. Use an orthographic camera with planes `[-16, 16, 9, -9, -500, 500]` at 1920×1080 with `pxPerM: 60`. Let `dir` be the original R4 view direction and `right = normalize(up × dir)`. Set the camera target to the asset record crown centre shifted along `right` by `16 + rec.crownRadiusM + 1.01` metres, and put the camera 60 m along `dir` from that target. Call `updateLod` with the camera's projection times view matrix. Compare slots 2 and 3 by projecting vertices with each mesh's instance transform. For the in-view parts of the far foliage, use barycentric steps of 0.05 per triangle and sample the unmodified Pass 3 needle atlas alpha at the interpolated UV. The sample quoted in R7 is at projected `(-0.990559, -0.528182)`, UV `(0.675005, 0.050001)`.


## Delta re-review of Repair 2 (2f010315)

- **Task** — `multi-2d-sitka-pass3-assets-v1`
- **Candidate** — `2f01031579dc495ad61ee13d7167cb8f427c5efc`, sole parent `7c33255e02f14d843293734da1bb64abb98c2be5`
- **Base and integration target** — `origin/integration/2d-sim` at `503556ee737b166789fbb439a58581877d40197c`
- **Review parent** — `0bf9b9273b7938a81e501415cda416fd8293d29f`
- **Project context** — `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`. Independent, read-only review of the implementation.

### Findings from Repair 1

Source and test paths below are relative to `Tools/MultiRackSitkaP1Lab/`.

| Finding | Verdict | Independent evidence |
|---|---|---|
| R6 — minor, pending SITKA3 downgrades deadwood | **PASS** | Mounted the real adapter with the fake renderer from the earlier review. The frame contained a living tree, stump, snag and log for each of Sitka and oak. Released all 16 CORE images with the four SITKA3 and 12 workshop-pack images still parked. Asset stump/snag/log/living-tree counts were **[2,2,2,1]** on Repair 2, **[1,1,1,1]** on Repair 1 and **[2,2,2,2]** on base. Living Sitka remained hidden on the feature revisions. Releasing SITKA3 alone brought Repair 2 to **[2,2,2,2]** with one additional rebuild. Rejecting only the edge-impostor image also gave **[2,2,2,2]**, with Pass 1 materials and CORE ready. The deadwood call follows CORE readiness at `src/Ui/multi/map/view25d/geometry.js:5983` and `:6010`. |
| R7 — major, panning briefly replaces a large crown with the tiny impostor | **PASS** | Reused the original 40° polar / 22° azimuth camera and 410.4 px edge Sitka. Move the camera target right by 16 m half-width + 3.42 m crown radius + 1.01 m, placing the centre 0.01 m beyond the full off-screen margin. The far and tiny models have maximum NDC X **−0.95362** and **−1.00592**, respectively, against the left clip edge at −1. The on-screen → just past the margin → fully off-screen → return sequence was **[0,2,2,0]** on Repair 2 and base, and **[0,3,3,0]** on Repair 1. A fully off-screen crown tested at **39, 44, 49, 44, 39, 44, 49 px** took **[3,3,2,2,3,3,2]** on Repair 2, confirming entry and exit hysteresis at `src/Ui/multi/map/view25d/geometry.js:4010`. |
| R8 — minor, active-use diagnostic and stale triangle table | **PASS** for the reported readiness cases | At cold startup and with CORE alone ready, the mounted mixed scene showed living Sitka hidden and reported **hidden / inUse false / selected true**. Both groups ready gave **pass3 / true / true** and visible Pass 3 material. Rejecting one SITKA3 image gave **pass1 / false / false** and visible Pass 1 material. CORE failure followed by SITKA3 success gave **procedural / false / true** and still one rebuild. The selected `mature` triangle arrays are **[8118,2230,768,120]** under `sitka3` and **[10414,2786,718]** under `models`, with the fallback counts separately exposed. Repair 1 reports `inUse: true` in both the hidden and procedural cases and always reports the Pass 1 generic table. See `src/Ui/multi/map/view25d/geometry.js:2594`, `:2711` and `:2759`. |

**D-1 is owner-confirmed.** The 2026-12-09 Repair 2 authorisation confirms applying the 2026-12-06 derived far-LOD method to Pass 3. The Pass 3 variant keeps the trunk, drops crown branch tubes and retains every third LOD1 foliage card at ×1.5, yielding 768 / 832 / 736 triangles for interior / edge / open. Verified the confirmation in `BUILD-HANDOFF.md:38` and `src/Ui/multi/map/view25d/assets/sitka3-provenance.json:3` and its generation at `src/Ui/multi/map/view25d/assets/pack-sitka3.py:442`.

### New review notes

- **Minor, non-blocking — asset diagnostics describe readiness even in a scene with zero living Sitka.** `src/Ui/multi/map/view25d/geometry.js:2594`, `:2763`, `:2786` and `src/Ui/multi/map/view25d/adapter.js:1721`. Mount an oak-only frame and release CORE and SITKA3. The asset diagnostic returns `inUse: true` and `draws: 'pass3'` with zero Sitka records or materials drawn. The `inUse` result for this empty-Sitka case predates the delta. The new `draws` field also goes absent if the SITKA3 geometry payload fails to decode, even when the stand visibly draws Pass 1 and the triangle table correctly says `models`. Reproduce by throwing from `atob` on the SITKA3 geometry blob of base64 length `4 * ceil(1390808 / 3)` in a cold mount, then release CORE. The asset diagnostic reports `state: 'unavailable'` with no `draws` value. These limits affect the diagnostic contract only. Both scenes render the expected trees.
- **Nit — the U25 pan distance description is 1 m too large.** `tests/view25d-slice/test-sitka-pass3-assets.mjs:258` and `:283`. The fixture adds 0.01 m beyond its `crownRadiusM + 1` test margin. The log describes 1.01 m beyond that margin. The assertion drives a valid boundary case.

### Regression and cost checks

- The Repair 2 U25 source was run against the exact Repair 1 modules and provenance using a Node stdin wrapper. The wrapper logged failed assertions and continued in memory so the first failure could not mask the rest. Both R7 assertions, the R6 assertion and all four R8 assertions failed on Repair 1. All seven passed under the same wrapper on Repair 2, and the unmodified candidate suite independently passed **45/45**.
- The previous R4 bark-ray grid and original branch ray were replayed. Both repairs resolved **6,045 of 6,045** opaque-bark rays and returned one tree hit on the original branch ray. Base missed 315 of 5,457 bark rays and returned zero hits on that branch-ray sample.
- The 432-tree orthographic probe reproduced **331,776** submitted triangles at 100 px and **372,712** at 200 px on both repairs, against **310,176** and **368,080** on base. With all centres far off-screen at 100 px, Repair 2 submits **331,776** against Repair 1's **51,840** and base's **310,176**. The increase over Repair 1 follows removal of the all-off-screen impostor shortcut. This is **1.07×** the base triangle count for the same off-screen stand. At 35 px off-screen both repairs submit **51,840**, against **310,176** on base. These are submitted tree triangles. Frame time, fill and GPU memory were unmeasured.
- The less detailed slot 2 just beyond the on-screen margin and loss of a forced LOD during a scene rebuild are pre-existing base behaviours. The turntable suite passed **30/30** on both heads.

### Required gates

Commands ran inside `Tools/MultiRackSitkaP1Lab` in exact detached test checkouts, except Git ref and diff commands. Node ran with `NODE_OPTIONS=--no-warnings`.

| Check | Result |
|---|---|
| Fetch and Git identity | `git fetch origin` matched all four specified refs. Candidate sole parent is Repair 1. Protected `origin/main` observed at `bdeb6a324acaf4129c10fb0846faac8b64974360`. |
| Release build | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` with SDK **8.0.133** passed with **0 warnings, 0 errors**. |
| Module graph | `node build/2d-gate/module-graph.mjs` under **v26.14.0** passed with **41 modules**, acyclic, all reachable, one module script tag. |
| Packer | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-sitka3.py --workshop <read-only workshop> --check` passed for the block and JSON. SITKA3 is byte-identical to Repair 1 at **5,292,259 bytes**, SHA-256 `2b56ef287907273c06c14263f7ef20df7fae468a86102162af1e29a5e87947b9`. |
| Legacy generated blocks | ASSET, GROUND, PINE, TREES, HEDGEROW, DEADWOOD and REGEN are each byte-identical to base and match the fingerprints above. |
| Targeted Node suites | Ran `tests/view25d-slice/test-*.mjs`, `tests/view25d-assets/test-*.mjs`, `tests/view25d-hedgerows/test-*.mjs`, `tests/view25d-management-graphics/test-mg-units.mjs` and `tests/crop-turntable/turntable.test.mjs`. Candidate **28 PASS, 3 FAIL**, base **27 PASS, 3 FAIL**. U25 **45/45**, adapter readiness **27/27**, picking **13/13**, turntable **30/30**. The external DEADWOOD/REGEN workshop comparisons in the payload suite were skipped on both revisions because its default paths were absent. |
| Write fence and whitespace | All five Repair 2 paths and all 11 paths from base meet the fence. `git diff --check` passed for both ranges and the working trees. The three detached checkouts remained clean. |
| Core reference | The copied, ignored `.p0ref/SitkaLab.Core.dll` matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the checks. The full copied directory matched the donor. |
| Listening ports | No TCP listener on `:33767`, `:43649` or `:46593` at either check. |
| Excluded gates | Full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, `build-p0-core-ref.sh` and Unity were skipped. Browser appearance and owner workshop visual sign-off remain outstanding. |

The full normalized output and exit status of the three failures matched on both test checkouts. `test-asset-geometry.mjs:237` expects a procedural Scots pine. `test-asset-log-orientation.mjs:37` dereferences a null model after the three legacy log assertions. `test-mg-units.mjs` fails the same 4/119 assertions: GR-U01, the crown-height envelope with the same 1.7 m excess, SP-U14 and UC-U10.

INTEGRATION DECISION: APPROVE
