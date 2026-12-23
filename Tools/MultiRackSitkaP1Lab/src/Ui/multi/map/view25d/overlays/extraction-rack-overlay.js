// Scenario 2 extraction racks on the 2.5D stand view (presentation only). frame.extractionRacks, built by main.js from the
// server's own values, carries:
//   executed  every extraction rack the engine has recorded as cut (economy.extractionRacks.executed),
//   staged    the extraction rack whose orders are in the Work Plan, if any (economy.extractionRacks.staged),
//   preview   the strip the player is looking at in Cut New Extraction Rack, with the trees it would remove
//             (api/multi/extraction-rack/options).
// Every rectangle edge and every tree comes from those payloads. The colours, lifts and the rut gauge are display choices.
// The diagnostics report (management.extractionRacks) lists only strips whose mesh was built, with the bounds read back from
// that mesh's own vertices in world metres (ctx.drapedBoundsM), so a strip drawn in the wrong place cannot report the right one.
import { Color } from '../vendor/three.module.min.js';

// Same palette as the Demo 1 cleared rack strip (surround.js SURROUND_RACK_STRIP): compacted needles and earth with ruts.
const CUT = Object.freeze({ floor: 0x6b5a43, rut: 0x4b3d2d, floorAlpha: 0.94, rutAlpha: 0.9, liftM: 0.09, rutLiftM: 0.096,
  rutHalfGaugeM: 0.85, rutWidthM: 0.36 });
const PREVIEW = Object.freeze({ colour: 0xff8238, alpha: 0.34, liftM: 0.1 });
const STAGED = Object.freeze({ colour: 0xe2a336, alpha: 0.24, liftM: 0.1 });
export const EXTRACTION_RACK_MESH_NAMES = Object.freeze({ cut: 'mg-extraction-rack-cut', staged: 'mg-extraction-rack-staged',
  preview: 'mg-extraction-rack-preview', rings: 'mg-extraction-rack-preview-ring' });
const RING_RENDER_ORDER = 33;
const RING_LIFT_M = 0.07;
const RING_SCALE = 0.82;

const rgba = (hex, alpha) => {
  const c = new Color(hex);
  return [c.r, c.g, c.b, alpha];
};
const finiteRect = (r) => r && ['westXM', 'eastXM', 'southZM', 'northZM'].every((k) => Number.isFinite(r[k])) &&
  r.eastXM > r.westXM && r.northZM > r.southZM;
const rectOf = (r, colour, alpha, liftM) => ({ x0: r.westXM, x1: r.eastXM, z0: r.southZM, z1: r.northZM, rgba: rgba(colour, alpha), liftM });

// Part of the adapter's scene cache key: rebuild when a strip or the previewed trees change.
export function extractionRackSceneKey(frame) {
  const racks = frame ? frame.extractionRacks : null;
  if (!racks) return '';
  const r = (x) => (finiteRect(x) ? [x.westXM, x.eastXM, x.southZM, x.northZM].join(',') : '');
  return [(racks.executed || []).map(r).join(';'), racks.staged ? r(racks.staged) : '',
    racks.preview ? r(racks.preview) + ':' + (racks.preview.trees || []).map((t) => t.areaId + ':' + t.treeId).join(',') : ''].join('/');
}

export function createExtractionRackOverlay() {
  let meshes = [];
  let drawn = { cut: 0, staged: 0, preview: 0, rings: 0 };
  let syncs = 0;
  let disposed = false;

  function clear() {
    for (const mesh of meshes) {
      if (mesh.parent) mesh.parent.remove(mesh); // draped geometries are the build's (disposed with it)
      if (typeof mesh.dispose === 'function') mesh.dispose();
    }
    meshes = [];
    drawn = { cut: 0, staged: 0, preview: 0, rings: 0 };
  }

  function sync(ctx) {
    if (disposed) return;
    clear();
    syncs += 1;
    const racks = ctx.frame && ctx.frame.extractionRacks ? ctx.frame.extractionRacks : null;
    const report = { executed: [], staged: null, preview: null, previewRings: [] };
    if (racks && typeof ctx.addDrapedRects === 'function') {
      // What was drawn, from the mesh itself; null when the mesh was not built or cannot be read back.
      const drawnBounds = (mesh) => (mesh && typeof ctx.drapedBoundsM === 'function' ? ctx.drapedBoundsM(mesh) : null);
      // One mesh per cut rack (its floor and two wheel ruts either side of the strip's own centre line), so each rack's
      // drawn bounds are its own.
      for (const rack of (racks.executed || []).filter(finiteRect)) {
        const cut = [rectOf(rack, CUT.floor, CUT.floorAlpha, CUT.liftM)];
        const centre = Number.isFinite(rack.centreXM) ? rack.centreXM : (rack.westXM + rack.eastXM) / 2;
        for (const side of [-1, 1]) {
          const mid = centre + side * CUT.rutHalfGaugeM;
          cut.push({ x0: mid - CUT.rutWidthM / 2, x1: mid + CUT.rutWidthM / 2, z0: rack.southZM, z1: rack.northZM,
            rgba: rgba(CUT.rut, CUT.rutAlpha), liftM: CUT.rutLiftM });
        }
        const m = ctx.addDrapedRects(cut, EXTRACTION_RACK_MESH_NAMES.cut, 2);
        const bounds = drawnBounds(m);
        if (m) meshes.push(m);
        if (bounds) { report.executed.push(bounds); drawn.cut += 1; }
      }
      if (finiteRect(racks.staged)) {
        const m = ctx.addDrapedRects([rectOf(racks.staged, STAGED.colour, STAGED.alpha, STAGED.liftM)], EXTRACTION_RACK_MESH_NAMES.staged, 3);
        const bounds = drawnBounds(m);
        if (m) meshes.push(m);
        if (bounds) { drawn.staged = 1; report.staged = bounds; }
      }
      if (finiteRect(racks.preview)) {
        const m = ctx.addDrapedRects([rectOf(racks.preview, PREVIEW.colour, PREVIEW.alpha, PREVIEW.liftM)], EXTRACTION_RACK_MESH_NAMES.preview, 3);
        const bounds = drawnBounds(m);
        if (m) meshes.push(m);
        if (bounds) { drawn.preview = 1; report.preview = bounds; }
      }
    }
    // The previewed trees: the same compact solid removal ring the Extend Treatment preview uses for a staged removal.
    const keys = new Set(racks && racks.preview && Array.isArray(racks.preview.trees)
      ? racks.preview.trees.map((t) => t.areaId + '\u0000' + t.treeId) : []);
    const rings = [];
    const ringTrees = [];
    for (const a of keys.size ? ctx.anchors : []) {
      if (!keys.has(a.key)) continue;
      const r = a.markerBaseR * RING_SCALE;
      const y = a.overheadY + RING_LIFT_M;
      rings.push({ x: a.x, y, z: a.z, r, shear: null });
      ringTrees.push({ areaId: a.areaId, treeId: a.treeId, xM: a.xM, zM: a.zM });
    }
    if (rings.length) {
      // The shared material keeps its own removal colour (the Extend Treatment overlay sets it on every sync).
      const mesh = ctx.addOverhead(ctx.primitives.geometries.unitRemovalRing, ctx.primitives.materials.extendRemovalRingTop, rings, EXTRACTION_RACK_MESH_NAMES.rings, RING_RENDER_ORDER);
      if (mesh) { meshes.push(mesh); report.previewRings = ringTrees; drawn.rings = rings.length; }
    }
    if (ctx.management) ctx.management.extractionRacks = report;
  }

  return {
    sync,
    clear,
    dispose() {
      if (disposed) return;
      clear();
      disposed = true;
    },
    counts() {
      return { extractionRacksCut: drawn.cut, extractionRackStaged: drawn.staged, extractionRackPreview: drawn.preview,
        extractionRackPreviewRings: drawn.rings };
    },
    stats() {
      return { meshes: meshes.length, drawn: { ...drawn }, syncs, disposed };
    },
  };
}
