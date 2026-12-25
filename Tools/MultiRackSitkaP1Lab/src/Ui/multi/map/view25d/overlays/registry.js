// Stand-view overlay plug-ins (presentation only). An overlay is a small object made fresh for every stand build:
//   sync(ctx)  draw for this build (an overlay clears what it drew before, so sync may run again),
//   clear()    remove what it drew,
//   dispose()  remove it for good (called once when the build is disposed; a later sync does nothing),
//   counts()   numbers added to the build's counts (optional), stats() read-only diagnostics (optional).
// ctx, built by buildStandScene (geometry.js):
//   frame        the frozen MapFrame of this build,
//   primitives   the mount's shared geometries and materials (never dispose them; the mount does, once),
//   anchors      every drawn standing living tree: { areaId, treeId, key, xM, zM, x, z, overheadY, markR, insetPx }
//                (key = areaId + '\u0000' + treeId; x / z scene metres; overheadY = canopy mark level; markR = the tree's
//                engine crown radius; insetPx = pixels a new ring steps inside it to clear the rings the tree already has),
//   addOverhead  (geometry, material, records, name, renderOrder) -> one non-pickable instanced canopy-height batch, or null,
//   management   the build's read-only management diagnostics (an overlay may write its own key there).
// sceneKey(frame) (optional) returns the part of the adapter's scene cache key that changes when the overlay's input changes.
// No framework, no build step, no events: the registry is this list, in draw order.
import { createExtendTreatmentOverlay, extendPreviewSceneKey } from './extend-treatment-overlay.js';
import { createExtractionRackOverlay, extractionRackSceneKey } from './extraction-rack-overlay.js';
import { createSnagMarkerOverlay, snagMarkerSceneKey } from './snag-marker-overlay.js';

// Register a new overlay with ONE line here.
export const STAND_OVERLAYS = Object.freeze([
  Object.freeze({ name: 'extend-treatment', create: createExtendTreatmentOverlay, sceneKey: extendPreviewSceneKey }),
  Object.freeze({ name: 'extraction-rack', create: createExtractionRackOverlay, sceneKey: extractionRackSceneKey }),
  Object.freeze({ name: 'snag-marker', create: createSnagMarkerOverlay, sceneKey: snagMarkerSceneKey }),
]);

// The overlays' part of the adapter's scene cache key (one entry per registered overlay, '|'-separated).
export function overlaySceneKey(frame, registry = STAND_OVERLAYS) {
  return registry.map((o) => (typeof o.sceneKey === 'function' ? o.sceneKey(frame) : '')).join('|');
}

// One live set of overlays for a stand build, in registry order.
export function createStandOverlays(registry = STAND_OVERLAYS) {
  const live = registry.map((o) => ({ name: o.name, overlay: o.create() }));
  let disposed = false;
  return {
    names: Object.freeze(live.map((l) => l.name)),
    sync(ctx) {
      if (disposed) return;
      for (const l of live) l.overlay.sync(ctx);
    },
    clear() {
      for (const l of live) l.overlay.clear();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const l of live) l.overlay.dispose();
    },
    counts() {
      const out = {};
      for (const l of live) if (typeof l.overlay.counts === 'function') Object.assign(out, l.overlay.counts());
      return out;
    },
    stats() {
      return Object.fromEntries(live.map((l) => [l.name, typeof l.overlay.stats === 'function' ? l.overlay.stats() : null]));
    },
    get disposed() {
      return disposed;
    },
  };
}
