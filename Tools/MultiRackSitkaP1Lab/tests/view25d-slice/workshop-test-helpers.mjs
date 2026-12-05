// Shared helpers for the 2.5D Node unit tests (no browser, no GPU).
//
// In Node there is no Image decoder, so every embedded asset group counts as "ready" at once (geometry only, untextured
// materials). That includes the workshop deadwood / regen packs, which then replace the procedural stumps, snags, logs,
// saplings and shelters. The older unit tests check the procedural path itself, so they build with the packs switched off
// through this helper. The workshop packs are covered by test-workshop-*.mjs.

// Same shared primitives, but buildStandScene sees no workshop packs (deadwoodPack / regenPack = null). Every getter of the
// original asset API keeps working (the original object is the prototype); disposal still goes through the original.
export function withoutWorkshopPacks(primitives) {
  if (!primitives || !primitives.assets) return primitives;
  const assets = Object.create(primitives.assets, {
    deadwoodPack: { value: null, enumerable: true },
    regenPack: { value: null, enumerable: true },
  });
  return { ...primitives, assets };
}

// Minimal rack area for synthetic frames (40 m square at the origin unless overridden).
export function squareArea(areaId, extra = {}) {
  const side = extra.sideM || 40;
  return {
    areaId,
    extent: { minXM: 0, minZM: 0, sideM: side },
    polygon: [{ xm: 0, zm: 0 }, { xm: side, zm: 0 }, { xm: side, zm: side }, { xm: 0, zm: side }],
    groundElevations: [],
    items: [],
    deadwoodLogs: [],
    planted: [],
    pineRecruits: [],
    nativeRecruits: [],
    shelters: [],
    overlayCells: [],
    ...extra,
  };
}

// Every InstancedMesh in a built scene whose name starts with the prefix.
export function meshesNamed(built, prefix) {
  const out = [];
  built.rootGroup.traverse((o) => { if (o && o.isInstancedMesh && typeof o.name === 'string' && o.name.startsWith(prefix)) out.push(o); });
  return out;
}
