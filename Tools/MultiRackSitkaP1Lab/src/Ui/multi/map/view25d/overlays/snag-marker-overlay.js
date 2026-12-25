// Scenario 2 standing snags on the Habitat lens (presentation only). frame.snagMarkers is set by main.js only for the
// Scenario 2 woodland with the Habitat lens open. Each marker sits over a stem the engine itself reports as a standing
// snag (status NaturalDead, still standing, from the stand frame): the page never decides which tree has died or decayed.
// From above, especially in the top-down view, a snag's bare grey stem is easy to miss among crowns; the bone-white dashed
// ring makes each one stand out. Its radius is the spread of the drawn snag; colour and lift are display choices.
export const SNAG_MARKER_MESH_NAME = 'mg-snag-marker';
const RING_RENDER_ORDER = 32;
const RING_LIFT_M = 0.06;

// Part of the adapter's scene cache key: markers appear and disappear with the Habitat lens.
export function snagMarkerSceneKey(frame) {
  return frame && frame.snagMarkers ? 'snags' : '';
}

export function createSnagMarkerOverlay() {
  let meshes = [];
  let drawn = 0;
  let syncs = 0;
  let disposed = false;

  function clear() {
    for (const mesh of meshes) if (mesh.parent) mesh.parent.remove(mesh); // the build owns the instanced geometry
    meshes = [];
    drawn = 0;
  }

  function sync(ctx) {
    if (disposed) return;
    clear();
    syncs += 1;
    const show = Boolean(ctx.frame && ctx.frame.snagMarkers);
    const anchors = show && Array.isArray(ctx.snagAnchors) ? ctx.snagAnchors : [];
    const rings = anchors.map((a) => ({ x: a.x, y: a.overheadY + RING_LIFT_M, z: a.z, r: a.markR, insetPx: a.insetPx, shear: null }));
    let mesh = null;
    if (rings.length) {
      mesh = ctx.addOverhead(ctx.primitives.geometries.unitDashedRing, ctx.primitives.materials.snagMarkerTop, rings,
        SNAG_MARKER_MESH_NAME, RING_RENDER_ORDER);
      if (mesh) meshes.push(mesh);
    }
    drawn = mesh ? rings.length : 0;
    // Only markers that were drawn are reported.
    if (ctx.management) {
      ctx.management.snagMarkers = show ? (mesh ? anchors.map((a) => ({ areaId: a.areaId, treeId: a.treeId, xM: a.xM, zM: a.zM, radiusM: a.markR })) : []) : null;
    }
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
      return { snagMarkers: drawn };
    },
    stats() {
      return { meshes: meshes.length, drawn, syncs, disposed };
    },
  };
}
