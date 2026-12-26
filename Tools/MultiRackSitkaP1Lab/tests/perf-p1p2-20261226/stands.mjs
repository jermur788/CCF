// Shared deterministic stand definitions for the perf-p1p2-20261226 benchmarks and verification drivers.
// Every stand uses a fixed recipe and seed so BASE and feature runs compare identical forests.

export const BENCH_STANDS = Object.freeze([
  Object.freeze({
    id: '2-rack',
    label: '2-rack (Scenario 1 starter, 0.16 ha, 288 stems)',
    racks: 2,
    expectedLanes: ['MA-A', 'MA-B'],
    newWoodlandBody: Object.freeze({
      choice: 'custom',
      economyEnabled: false,
      confirmDiscardUnsaved: true,
      recipe: Object.freeze({
        generatorId: 'ccf-2d-forest-maker',
        generatorVersion: 1,
        presetId: null,
        widthM: 40,
        lengthM: 40,
        laneCount: 2,
        startAgeYears: 25,
        stemsPerHa: 1800,
        seed: 20261130,
        speciesMix: 'PureSitka',
        oakPercent: 0,
        beechPercent: 0,
      }),
    }),
  }),
  Object.freeze({
    id: '5-rack',
    label: '5-rack (fm-064-sitka-edge-broadleaves-v1, 0.64 ha, 1,344 stems)',
    racks: 5,
    expectedLanes: ['MA-A', 'MA-B', 'MA-C'],
    newWoodlandBody: Object.freeze({
      choice: 'preset',
      presetId: 'fm-064-sitka-edge-broadleaves-v1',
      economyEnabled: false,
      confirmDiscardUnsaved: true,
    }),
  }),
  Object.freeze({
    id: '8-rack',
    label: '8-rack (Forest Maker 120x120 m, seed 8000101, 2,880 stems)',
    racks: 8,
    expectedLanes: ['MA-A', 'MA-B', 'MA-C'],
    newWoodlandBody: Object.freeze({
      choice: 'custom',
      economyEnabled: false,
      confirmDiscardUnsaved: true,
      recipe: Object.freeze({
        generatorId: 'ccf-2d-forest-maker',
        generatorVersion: 1,
        presetId: null,
        widthM: 120,
        lengthM: 120,
        laneCount: 8,
        startAgeYears: 20,
        stemsPerHa: 2000,
        seed: 8000101,
        speciesMix: 'SitkaPlusEdgeBroadleaves',
        oakPercent: 0,
        beechPercent: 0,
      }),
    }),
  }),
]);

export function statsOf(samples) {
  if (!samples || samples.length === 0) return { n: 0, cold: null, median: null, worst: null, min: null };
  const cold = Number(samples[0].toFixed(2));
  const settled = samples.length > 1 ? samples.slice(1) : samples.slice();
  const sorted = settled.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return {
    n: samples.length,
    settledN: settled.length,
    cold,
    median: Number(median.toFixed(2)),
    worst: Number(sorted[sorted.length - 1].toFixed(2)),
    min: Number(sorted[0].toFixed(2)),
  };
}
