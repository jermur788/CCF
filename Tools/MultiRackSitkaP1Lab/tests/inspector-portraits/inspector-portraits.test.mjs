// Inspector tree portraits (Botanical Ink & Wash): the 8 offline SVGs and the state mapping read from engine records.
// Runs under plain Linux node with no packages: node tests/inspector-portraits/inspector-portraits.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const multiDir = new URL('../../src/Ui/multi/', import.meta.url);
const { ILLUSTRATION_STATES, TREE_ILLUSTRATIONS } = await import(new URL('panels/tree-illustrations.js', multiDir).href);
const { portraitFor, portraitState, portraitSvg, renderTreePortrait } = await import(new URL('panels/tree-portrait.js', multiDir).href);
const { state } = await import(new URL('store.js', multiDir).href);

let passed = 0;
let failed = 0;
function check(name, body) {
  try {
    body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name);
    console.log('  ' + String(error && error.message ? error.message : error).split('\n').join('\n  '));
  }
}

const SPECIES = ['sitka-spruce', 'sessile-oak'];
const STATES = ['woodland', 'crop', 'pruned', 'habitat'];

check('exactly 8 portraits: Sitka spruce and Sessile oak, four states each', () => {
  assert.deepEqual([...ILLUSTRATION_STATES], STATES);
  assert.deepEqual(Object.keys(TREE_ILLUSTRATIONS).sort(), [...SPECIES].sort());
  for (const sp of SPECIES) {
    assert.deepEqual(Object.keys(TREE_ILLUSTRATIONS[sp]).sort(), [...STATES].sort(), sp);
    for (const st of STATES) assert.match(TREE_ILLUSTRATIONS[sp][st], /^<svg [^>]*viewBox="0 0 96 120"[\s\S]*<\/svg>$/, sp + ' ' + st);
  }
});

check('ids are unique across all 8 SVGs and every url(#...) / href="#..." resolves inside its own SVG', () => {
  const seen = new Set();
  for (const sp of SPECIES) {
    for (const st of STATES) {
      const svg = TREE_ILLUSTRATIONS[sp][st];
      const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      assert.ok(ids.length > 0, sp + ' ' + st + ' has ids');
      for (const id of ids) {
        assert.ok(id.startsWith('ccf-ti-'), 'namespaced id ' + id);
        assert.ok(!seen.has(id), 'duplicate id ' + id);
        seen.add(id);
      }
      const own = new Set(ids);
      const refs = [...svg.matchAll(/url\(#([^)]+)\)/g), ...svg.matchAll(/href="#([^"]+)"/g), ...svg.matchAll(/aria-labelledby="([^"]+)"/g)]
        .map((m) => m[1]);
      for (const ref of refs) assert.ok(own.has(ref), sp + ' ' + st + ': unresolved reference #' + ref);
    }
  }
});

check('no style attributes, <style>, scripts or event handlers (the /multi CSP refuses them)', () => {
  for (const sp of SPECIES) {
    for (const st of STATES) {
      const svg = TREE_ILLUSTRATIONS[sp][st];
      assert.doesNotMatch(svg, /\sstyle=|<style|<script|\son[a-z]+=|javascript:/i, sp + ' ' + st);
    }
  }
});

check('no trial switcher, other styles or browser storage left in the portrait modules', () => {
  for (const file of ['panels/tree-illustrations.js', 'panels/tree-portrait.js', 'panels/inspector.js']) {
    const text = readFileSync(new URL(file, multiDir), 'utf8');
    assert.doesNotMatch(text, /localStorage|inspectorIllustrationStyle|ILLUSTRATION_STYLES|portrait-style|Layered vector|Atmospheric cutout|Preview:/, file);
  }
  const css = readFileSync(new URL('multi.css', multiDir), 'utf8');
  assert.doesNotMatch(css, /portrait-style/);
});

check('state priority: Habitat Tree > Crop Tree > recorded pruning lift > standard woodland', () => {
  assert.equal(portraitState({ isHabitat: true, isCrop: true, prunedLifts: 2 }), 'habitat');
  assert.equal(portraitState({ isHabitat: false, isCrop: true, prunedLifts: 2 }), 'crop');
  assert.equal(portraitState({ isHabitat: false, isCrop: false, prunedLifts: 1 }), 'pruned');
  assert.equal(portraitState({ isHabitat: false, isCrop: false, prunedLifts: 0 }), 'woodland');
  assert.equal(portraitSvg('beech', 'woodland'), null);
  assert.equal(portraitSvg('toString', 'woodland'), null);
});

// A small engine-shaped fixture: species, Habitat designations, pruning lifts.
const AREA = 'rack-1';
state.view = { sessionId: 's', areas: [{ areaId: AREA, habitatTreeIds: ['S-hab', 'O-hab', 'O-hab-crop'] }] };
state.ecology = {
  speciesByTreeId: {
    'S-plain': 'sitka-spruce', 'S-crop': 'sitka-spruce', 'S-pruned': 'sitka-spruce', 'S-hab': 'sitka-spruce', 'S-dead': 'sitka-spruce',
    'O-plain': 'sessile-oak', 'O-crop': 'sessile-oak', 'O-pruned': 'sessile-oak', 'O-hab': 'sessile-oak', 'O-hab-crop': 'sessile-oak',
    'O-felled': 'sessile-oak', 'B-plain': 'beech', 'P-plain': 'scots-pine',
  },
  pruneStatusByTreeId: { 'S-pruned': { lifts: 1 }, 'O-pruned': { lifts: 2 }, 'S-crop': { lifts: 1 } },
};
const tree = (treeId, isLiving = true) => ({ treeId, isLiving });
const item = (isCrop = false, status = 'Living') => ({ isCrop, status });

check('all four states resolve for Sitka spruce and Sessile oak from engine records', () => {
  const cases = [
    ['S-plain', item(), 'sitka-spruce', 'woodland'], ['S-crop', item(true), 'sitka-spruce', 'crop'],
    ['S-pruned', item(), 'sitka-spruce', 'pruned'], ['S-hab', item(), 'sitka-spruce', 'habitat'],
    ['O-plain', item(), 'sessile-oak', 'woodland'], ['O-crop', item(true), 'sessile-oak', 'crop'],
    ['O-pruned', item(), 'sessile-oak', 'pruned'], ['O-hab', item(), 'sessile-oak', 'habitat'],
    ['O-hab-crop', item(true), 'sessile-oak', 'habitat'],
  ];
  for (const [id, it, sp, st] of cases) {
    const p = portraitFor(AREA, tree(id), it);
    assert.ok(p, id + ' has a portrait');
    assert.equal(p.speciesId, sp, id);
    assert.equal(p.stateName, st, id);
    assert.equal(p.markup, TREE_ILLUSTRATIONS[sp][st], id);
  }
});

check('beech, other species, dead and felled trees get no portrait (and no error)', () => {
  assert.equal(portraitFor(AREA, tree('B-plain'), item()), null);
  assert.equal(portraitFor(AREA, tree('P-plain'), item()), null);
  assert.equal(portraitFor(AREA, tree('S-dead', false), item(false, 'Dead')), null);
  assert.equal(portraitFor(AREA, tree('O-felled', false), item(false, 'Felled')), null);
  assert.equal(portraitFor(AREA, tree('O-felled'), item(false, 'Felled')), null);
  assert.equal(portraitFor(AREA, null, null), null);
});

check('renderTreePortrait is a safe no-op without a browser DOM', () => {
  assert.doesNotThrow(() => renderTreePortrait(AREA, tree('S-plain'), item()));
  assert.doesNotThrow(() => renderTreePortrait(AREA, null, null));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
