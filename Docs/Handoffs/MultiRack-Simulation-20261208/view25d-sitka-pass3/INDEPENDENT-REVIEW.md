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
