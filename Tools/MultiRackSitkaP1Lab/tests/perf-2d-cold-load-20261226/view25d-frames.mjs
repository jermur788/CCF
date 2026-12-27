// Frames in the shape main.js builds them (buildMapFrame / buildAreaFrame) for the tests on the fake renderer: two racks of
// 40 x 20 m, and the changes a player can make to them.
const tree = (rack, n, speciesId, extra = {}) => ({
  treeId: `MA-${rack}-${String(n).padStart(4, '0')}`, speciesId, status: 'Living',
  u: 4 + ((n * 7) % 36), v: 3 + ((n * 5) % 14), dbhCm: 24, heightM: 17, crownBaseM: 7, radiusM: 2.2, elevationM: 0,
  isCrop: false, isHabitat: false, sitkaVisualForm: null, standsAsSnag: false, decayStageIndex: -1, deathYear: null, ...extra,
});
const square = (u, v, x0) => [[u, v], [u + 2.5, v], [u + 2.5, v + 2.5], [u, v + 2.5]].map(([a, b]) => ({ u: a, v: b, xm: x0 + a, zm: 20 - b }));
function area(rack, x0, items, extra = {}) {
  return {
    areaId: 'MA-' + rack, extent: { minXM: x0, minZM: 0, sideM: 40 },
    polygon: [[0, 0], [40, 0], [40, 20], [0, 20]].map(([xm, zm]) => ({ xm: x0 + xm, zm })),
    groundElevations: [], overlayCells: [], clearCells: [], customMoistureCells: [], spotPatches: [], spotOrders: [], plantingOrders: [],
    deadwoodLogs: [], planted: [], pineRecruits: [], nativeRecruits: [], shelters: [],
    items: items.map((t) => ({ ...t, xM: x0 + t.u, zM: 20 - t.v })), ...extra,
  };
}
let scene = 0;
const frame = (areas, extra = {}) => ({
  sceneRevision: ++scene, structuralRevision: 'stand ' + scene, ecologicalYear: 0, areaId: areas[0].areaId, activeArea: areas[0], visibleAreas: areas,
  mapMode: 'tree', lens: 'woodland', overlay: 'off', selection: null, draftIds: [], competition: null, ...extra,
});

// Sitka of every age and size, with the engine's form and (older saves) without it.
const sitka = (rack) => [1.5, 4, 8, 13, 19, 27].map((heightM, i) => tree(rack, i + 1, 'sitka-spruce',
  { heightM, dbhCm: 2 + heightM, crownBaseM: heightM * 0.3, radiusM: 0.5 + heightM / 12, sitkaVisualForm: i % 2 ? null : 'CropInterior' }));
const deadwood = (rack, id, x0) => ({
  items: [tree(rack, 21, id, { status: 'Felled', deathYear: 0 }), tree(rack, 22, id, { status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1, deathYear: 0 })],
  logs: [{ deadwoodId: 'W-' + rack + id, treeId: `MA-${rack}-0023`, u: 30, v: 6, xM: x0 + 30, zM: 14, dbhCm: 26, heightM: 18, lengthM: 18, stemDiameterM: 0.26, elevationM: 0,
    speciesId: id, decayStageIndex: 2, windBearing: 90, title: '' }],
});
const young = (rack) => ({
  planted: ['beech', 'sessile-oak', 'sitka-spruce', 'downy-birch', 'common-alder', 'scots-pine'].map((speciesId, i) => ({ juvenileId: `PJ-${rack}-${i}`, speciesId, speciesLabel: speciesId,
    u: 5 + i * 5, v: 17, heightM: 1 + i * 0.2, lastYearBrowsed: false, isSelected: false })),
  pineRecruits: [{ recruitId: 'PR-' + rack, u: 12, v: 12, establishYear: 0, heightM: 0.6 }],
  nativeRecruits: [{ recruitId: 'NR-' + rack, speciesId: 'downy-birch', speciesLabel: 'Birch', u: 16, v: 11, establishYear: 0, heightM: 0.8 }],
  shelters: [{ shelterId: 'S-' + rack, juvenileId: `PJ-${rack}-0`, u: 5, v: 17, isEffective: true, expiryYear: 5 }],
});

const mixedItems = (rack) => ['sitka-spruce', 'scots-pine', 'sessile-oak', 'beech', 'downy-birch', 'common-alder', 'sitka-spruce', 'scots-pine']
  .map((id, i) => tree(rack, i + 1, id)).concat(['sessile-oak', 'beech'].map((id, i) => tree(rack, 30 + i, id, { treeId: `PL-${rack}-${i}`, heightM: 4, dbhCm: 5, crownBaseM: 1, radiusM: 0.8 })));
export function standFrames() {
  const everything = (rack, x0) => {
    const dead = [deadwood(rack, 'sitka-spruce', x0), deadwood(rack, 'scots-pine', x0)];
    dead[1].items = dead[1].items.map((t, i) => ({ ...t, treeId: `MA-${rack}-002${6 + i}`, u: t.u + 3 }));
    return area(rack, x0, [...mixedItems(rack), ...dead.flatMap((d) => d.items)], { deadwoodLogs: dead.flatMap((d) => d.logs), ...young(rack) });
  };
  const pineDead = deadwood('A', 'scots-pine', 0);
  return {
    sitka: frame([area('A', 0, sitka('A')), area('B', 40, sitka('B'))]),
    // No living conifer, but dead ones and young ones, which must not wait for the conifer packs.
    broadleaf: frame([area('A', 0, [...['sessile-oak', 'beech', 'downy-birch', 'common-alder'].map((id, i) => tree('A', i + 1, id)), ...pineDead.items],
      { deadwoodLogs: pineDead.logs, ...young('A') })]),
    everything: frame([everything('A', 0), everything('B', 40)]),
  };
}

// What the player can do: each entry changes the frame the way main.js would. A structural change gets a new structural
// revision; marks and selection only a new scene revision.
const marks = (f, extra) => ({ ...f, sceneRevision: ++scene, ...extra });
const rebuilt = (f, extra) => ({ ...marks(f, extra), structuralRevision: 'change ' + scene });
const eachArea = (f, change) => { const visibleAreas = f.visibleAreas.map(change); return { visibleAreas, activeArea: visibleAreas.find((a) => a.areaId === f.areaId) || visibleAreas[0] }; };
const firstLiving = (a) => a.items.findIndex((t) => t.status === 'Living');
const markFirst = (f, extra) => marks(f, eachArea(f, (a) => ({ ...a, items: a.items.map((t, i) => (i === firstLiving(a) ? { ...t, ...extra } : t)) })));
const cells = (paint) => (a) => ({ ...a, overlayCells: [2, 7, 12, 17].map((u, i) => ({ polygon: square(u, 5, a.extent.minXM), column: i, row: 1, centreU: u, centreV: 6, ...paint })) });
const selected = (f) => { const a = f.visibleAreas[0]; return { kind: 'tree', areaId: a.areaId, id: a.items[firstLiving(a)].treeId }; };
export const ACTIONS = {
  'Light Guide': (f) => rebuilt(f, { overlay: 'light', ...eachArea(f, cells({ lightIndex: 0.4, colour: '#ffcc44', opacity: 0.5 })) }),
  Undergrowth: (f) => rebuilt(f, { overlay: 'undergrowth', ...eachArea(f, cells({ brambleOpacity: '0.50', brackenOpacity: '0.40' })) }),
  Seedlings: (f) => rebuilt(f, { overlay: 'seedlings', ...eachArea(f, cells({ tagsText: 'S·O' })) }),
  'no overlay': (f) => rebuilt(f, { overlay: 'off', ...eachArea(f, (a) => ({ ...a, overlayCells: [] })) }),
  'another lens': (f) => rebuilt(f, { lens: 'habitat' }),
  'select a tree': (f) => marks(f, { selection: selected(f) }),
  'Crop mark': (f) => markFirst(f, { isCrop: true }),
  'Habitat mark': (f) => markFirst(f, { isCrop: false, isHabitat: true }),
  'Fell mark': (f) => marks(f, { draftIds: [selected(f).id] }),
  'Inspect Cell': (f) => marks(f, { mapMode: 'cell', selection: null }),
  'one rack': (f) => rebuilt(f, { mapMode: 'tree', singleLaneMode: true, visibleAreas: f.visibleAreas.slice(0, 1) }),
  'next year': (f) => rebuilt(f, { ecologicalYear: f.ecologicalYear + 1, ...eachArea(f, (a) => ({ ...a, items: a.items.map((t) => (t.status === 'Living' ? { ...t, heightM: t.heightM + 0.5 } : t)) })) }),
  'a tree is felled': (f) => rebuilt(f, eachArea(f, (a) => ({ ...a, items: a.items.map((t, i) => (i === firstLiving(a) ? { ...t, status: 'Felled', deathYear: f.ecologicalYear } : t)) }))),
  'a tree dies and one falls': (f) => rebuilt(f, eachArea(f, (a) => ({ ...a, deadwoodLogs: [...a.deadwoodLogs, ...deadwood('Z', 'sitka-spruce', a.extent.minXM).logs],
    items: a.items.map((t, i) => (i === firstLiving(a) ? { ...t, status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 0, deathYear: f.ecologicalYear } : t)) }))),
  'trees are planted': (f) => rebuilt(f, eachArea(f, (a) => ({ ...a, ...young(a.areaId.slice(3)) }))),
};
