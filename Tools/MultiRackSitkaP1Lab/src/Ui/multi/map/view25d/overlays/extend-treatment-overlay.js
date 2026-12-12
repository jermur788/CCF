// Extend Treatment proposal overlay (stand-view overlay plug-in; registered in ./registry.js).
// While the page has a current Extend Treatment preview open (main.js buildMapFrame adds frame.extendPreview), this overlay draws
// one canopy-height ring above every proposed Crop Tree, Habitat Tree and felling on the target racks: one instanced batch per kind
// on the shared unit candidate-ring geometry, with the three shared materials the mount creates once (createSharedPrimitives:
// extendCropRingTop / extendHabitatRingTop / extendRemovalRingTop). It never creates, clones or disposes a material, so Dismiss /
// Accept (the preview leaves the frame) recompiles no shader. The proposal comes from the engine; this file only decides how it
// looks. Presentation only: no forestry or financial maths, nothing flows back to the engine.

// Preview kinds, in the order the page lists them (and the order of the scene key below).
const KINDS = Object.freeze(['crop', 'habitat', 'removal']);
// Order the three batches are added to the scene (kept from before the overlay seam existed).
const DRAW_ORDER = Object.freeze(['removal', 'habitat', 'crop']);
export const EXTEND_RING_MESH_NAMES = Object.freeze({ crop: 'mg-extend-crop-ring', habitat: 'mg-extend-habitat-ring', removal: 'mg-extend-removal-ring' });
const MATERIAL_KEYS = Object.freeze({ crop: 'extendCropRingTop', habitat: 'extendHabitatRingTop', removal: 'extendRemovalRingTop' });
export const EXTEND_RING_RENDER_ORDER = 33;
// Height above the tree's canopy mark level (overheadY) and ring radius per kind, as a multiple of the tree's marker radius.
// Wider than every Crop / Habitat / Work Plan ring of the same tree, so a proposal reads as "proposed", never as a mark or order.
export const EXTEND_RING_LIFT_M = 0.07;
export const EXTEND_RING_SCALE = Object.freeze({ crop: 1.8, habitat: 1.8, removal: 1.35 });

// Part of the adapter's scene cache key: the scene rebuilds when the open preview changes (sceneRevision does not cover it).
export function extendPreviewSceneKey(frame) {
  const ext = frame ? frame.extendPreview : null;
  return ext ? KINDS.map((k) => (ext[k] || []).map((c) => c.areaId + ':' + c.treeId).join(',')).join('/') : '';
}

// One overlay per stand build. sync(ctx) draws the rings for ctx.frame (clearing what it drew before), clear() removes them,
// dispose() removes them for good (a later sync does nothing). ctx (see registry.js): { frame, primitives, anchors, addOverhead,
// management }.
export function createExtendTreatmentOverlay() {
  let meshes = [];
  let drawn = { crop: 0, habitat: 0, removal: 0 };
  let syncs = 0;
  let disposed = false;

  function clear() {
    for (const mesh of meshes) {
      if (mesh.parent) mesh.parent.remove(mesh);
      if (typeof mesh.dispose === 'function') mesh.dispose(); // instance buffers only; geometry and material are the mount's
    }
    meshes = [];
    drawn = { crop: 0, habitat: 0, removal: 0 };
  }

  function sync(ctx) {
    if (disposed) return;
    clear();
    syncs += 1;
    const preview = ctx.frame && ctx.frame.extendPreview ? ctx.frame.extendPreview : null;
    const rings = { crop: [], habitat: [], removal: [] };
    const report = { crop: [], habitat: [], removal: [] };
    if (preview) {
      const keysOf = (kind) => new Set((Array.isArray(preview[kind]) ? preview[kind] : []).map((c) => c.areaId + '\u0000' + c.treeId));
      const keys = { crop: keysOf('crop'), habitat: keysOf('habitat'), removal: keysOf('removal') };
      // anchors: every drawn standing living tree (a felled or out-of-view tree has none, so it gets no ring).
      for (const a of ctx.anchors) {
        const kind = keys.crop.has(a.key) ? 'crop' : keys.habitat.has(a.key) ? 'habitat' : keys.removal.has(a.key) ? 'removal' : null;
        if (!kind) continue;
        const r = a.markerBaseR * EXTEND_RING_SCALE[kind];
        const y = a.overheadY + EXTEND_RING_LIFT_M;
        rings[kind].push({ x: a.x, y, z: a.z, r, shear: null });
        report[kind].push({ areaId: a.areaId, treeId: a.treeId, xM: a.xM, zM: a.zM, overheadY: y, radiusM: r });
      }
    }
    const geometry = ctx.primitives.geometries.unitCandidateRing;
    for (const kind of DRAW_ORDER) {
      const mesh = ctx.addOverhead(geometry, ctx.primitives.materials[MATERIAL_KEYS[kind]], rings[kind], EXTEND_RING_MESH_NAMES[kind], EXTEND_RING_RENDER_ORDER);
      if (mesh) meshes.push(mesh);
    }
    drawn = { crop: rings.crop.length, habitat: rings.habitat.length, removal: rings.removal.length };
    // Read-only diagnostics: every drawn proposal ring and the tree it belongs to.
    if (ctx.management) ctx.management.extendPreview = report;
  }

  return {
    sync,
    clear,
    dispose() {
      if (disposed) return;
      clear();
      disposed = true;
    },
    // Keys added to the stand build's counts.
    counts() {
      return { extendCropRings: drawn.crop, extendHabitatRings: drawn.habitat, extendRemovalRings: drawn.removal };
    },
    stats() {
      return { meshes: meshes.length, rings: { ...drawn }, syncs, disposed };
    },
  };
}
