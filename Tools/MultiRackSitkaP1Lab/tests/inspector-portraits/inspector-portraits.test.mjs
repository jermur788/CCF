// Inspector tree portraits (Botanical Ink & Wash): the 12 offline SVGs and the state mapping read from engine records.
// Runs under plain Linux node with no packages: node tests/inspector-portraits/inspector-portraits.test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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

const SPECIES = ['sitka-spruce', 'sessile-oak', 'beech'];
const STATES = ['woodland', 'crop', 'pruned', 'habitat'];
// Id namespace of each species' drawings (Sitka spruce and Sessile oak were renamed on extraction; beech arrived namespaced).
const ID_PREFIX = { 'sitka-spruce': 'ccf-ti-sitka-a-', 'sessile-oak': 'ccf-ti-oak-a-', beech: 'ccf-beech-a-' };
// Original Woodland and Pruned strings, and approved Crop and Habitat source files before inline sizing and namespacing.
const ART_HASHES = {
  'sitka-spruce': {
    woodland: 'ca493743360c66b6ad7e304b964ccb148a568e3242fa4688fa71709b64a5d156',
    pruned: '5718f8cd0d9bdfc7b4ebed560bb6df43bd3f8ea0539359c7e0241bdb17912739',
    crop: '5b371c0729442fcf545eb988dbd0f13bfe83cddeb3a1eb86880224ff3a9e7328',
    habitat: '087bb0122585bbe44a8d62674393a41032421bb96a16258c07f73a28cd51fe67',
  },
  'sessile-oak': {
    woodland: '91ea1a530dbbce0a8c1bbbc3667406aeb6e7ee61430b6908d01526f579b17842',
    pruned: '8b819cf41b0ec21b89ef2371a81b264a425f134b43df2c47d2d8c7d9985225a3',
    crop: '8d4b95199a0ef993bc4cb643f85410077a76b86de5477adfa6aa606883ac9afa',
    habitat: '710b79c5604a861948d030c2b3108a1611e99e774e527f718e0cc8bcf804ce7b',
  },
  beech: {
    woodland: 'b432fca95e2cfdd97d7942f2d08b3435fb771691cd4e3c71b9f1feb47c7b30c1',
    pruned: '3437921931ac0e16a571c6f125881ad475920eb14daca0a94205870e75a1a8be',
    crop: '96ded1b8f2f8c750e3418eb42b95a89e430eda8b443556dbc450c1dca00bb81c',
    habitat: '0f1653a4f5ccdbaf31f98d86a15d4e73266de27bce00fccbf460f6cea86343ad',
  },
};

const isRevised = (role) => role === 'crop' || role === 'habitat';
const idsOf = (svg) => [...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);

function assertLocalReferences(svg, ids, label) {
  const refs = [...svg.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"|aria-labelledby="([^"]+)"/g)]
    .flatMap((match) => (match[1] || match[2] || match[3]).split(/\s+/));
  assert.ok(refs.length > 0, label + ' has references');
  const own = new Set(ids);
  for (const ref of refs) assert.ok(own.has(ref), label + ': unresolved reference #' + ref);
  assert.doesNotMatch(svg, /href="(?!#)/, label + ': no external href');
}

check('exactly 12 portraits: Sitka spruce, Sessile oak and European beech, four states each', () => {
  assert.deepEqual([...ILLUSTRATION_STATES], STATES);
  assert.deepEqual(Object.keys(TREE_ILLUSTRATIONS).sort(), [...SPECIES].sort());
  let count = 0;
  for (const sp of SPECIES) {
    assert.deepEqual(Object.keys(TREE_ILLUSTRATIONS[sp]).sort(), [...STATES].sort(), sp);
    for (const st of STATES) {
      const svg = TREE_ILLUSTRATIONS[sp][st];
      assert.match(svg, /^<svg [\s\S]*<\/svg>$/, sp + ' ' + st);
      const root = svg.slice(0, svg.indexOf('>'));
      assert.ok(root.includes(isRevised(st) ? 'viewBox="0 0 112 132"' : 'viewBox="0 0 96 120"'), sp + ' ' + st);
      assert.equal((svg.match(/<svg[\s>]/g) || []).length, 1, sp + ' ' + st + ' is one SVG');
      count += 1;
    }
  }
  assert.equal(count, 12);
});

for (const sp of SPECIES) {
  for (const st of STATES) {
    check(sp + ' ' + st + ' matches its pinned vector content', () => {
      let markup = TREE_ILLUSTRATIONS[sp][st];
      if (isRevised(st)) {
        markup = markup.replaceAll(ID_PREFIX[sp] + st + '-', '')
          .replace('viewBox="0 0 112 132"', 'width="64" height="76" viewBox="0 0 112 132"');
      }
      assert.equal(createHash('sha256').update(markup).digest('hex'), ART_HASHES[sp][st]);
    });
  }
}

check('ids are unique across all 12 SVGs and every url(#...) / href="#..." resolves inside its own SVG', () => {
  const seen = new Set();
  for (const sp of SPECIES) {
    for (const st of STATES) {
      const svg = TREE_ILLUSTRATIONS[sp][st];
      const ids = idsOf(svg);
      assert.ok(ids.length > 0, sp + ' ' + st + ' has ids');
      for (const id of ids) {
        assert.ok(id.startsWith(ID_PREFIX[sp] + st + '-'), sp + ' ' + st + ': namespaced id ' + id);
        assert.ok(!seen.has(id), 'duplicate id ' + id);
        seen.add(id);
      }
      assertLocalReferences(svg, ids, sp + ' ' + st);
    }
  }
});

check('no style attributes, <style>, scripts, event handlers or fixed preview size (the /multi CSP refuses the first four)', () => {
  for (const sp of SPECIES) {
    for (const st of STATES) {
      const svg = TREE_ILLUSTRATIONS[sp][st];
      assert.doesNotMatch(svg, /\sstyle=|<style|<script|\son[a-z]+=|javascript:/i, sp + ' ' + st);
      assert.doesNotMatch(svg.slice(0, svg.indexOf('>')), /\s(width|height)=/, sp + ' ' + st + ' root has no fixed size');
    }
  }
});

check('no trial switcher, other styles or browser storage left in the portrait modules', () => {
  for (const file of ['panels/tree-illustrations.js', 'panels/tree-portrait.js', 'panels/inspector.js']) {
    const text = readFileSync(new URL(file, multiDir), 'utf8');
    assert.doesNotMatch(text, /localStorage|inspectorIllustrationStyle|ILLUSTRATION_STYLES|portrait-style|Layered vector|Atmospheric cutout|Preview:|Version [BC]/, file);
  }
  const css = readFileSync(new URL('multi.css', multiDir), 'utf8');
  assert.doesNotMatch(css, /portrait-style/);
});

check('portrait frame uses exact Crop and Habitat tokens and a neutral default', () => {
  const css = readFileSync(new URL('multi.css', multiDir), 'utf8');
  assert.match(css, /\.tree-portrait\s*\{[^}]*width: 64px; height: 76px; border: 1px solid var\(--edge\); border-radius: 12px;/);
  assert.match(css, /\.tree-portrait\[data-portrait-state="crop"\]\s*\{\s*border-color: #e4c384; outline: 1px solid #a58955aa;/);
  assert.match(css, /\.tree-portrait\[data-portrait-state="habitat"\]\s*\{\s*border-color: #3f9b54; outline: 1px solid #6fbf73;/);
  assert.match(css, /\.tree-portrait\s*\{\s*width: 56px; height: 66px;/);
  assert.match(css, /#tree-panel \.ref-card\s*\{\s*border-radius: 12px;/);
});

check('state priority: Habitat Tree > Crop Tree > recorded pruning lift > standard woodland', () => {
  assert.equal(portraitState({ isHabitat: true, isCrop: true, prunedLifts: 2 }), 'habitat');
  assert.equal(portraitState({ isHabitat: false, isCrop: true, prunedLifts: 2 }), 'crop');
  assert.equal(portraitState({ isHabitat: false, isCrop: false, prunedLifts: 1 }), 'pruned');
  assert.equal(portraitState({ isHabitat: false, isCrop: false, prunedLifts: 0 }), 'woodland');
  assert.equal(portraitSvg('scots-pine', 'woodland'), null);
  assert.equal(portraitSvg('toString', 'woodland'), null);
  assert.equal(typeof portraitSvg('beech', 'woodland'), 'string');
});

// A small engine-shaped fixture: species, Habitat designations, pruning lifts. Like the engine, the species map lists
// only non-Sitka trees, so every 'S-*' tree is Sitka spruce by omission.
const AREA = 'rack-1';
const ECOLOGY = {
  speciesByTreeId: {
    'O-plain': 'sessile-oak', 'O-crop': 'sessile-oak', 'O-pruned': 'sessile-oak', 'O-hab': 'sessile-oak', 'O-hab-crop': 'sessile-oak',
    'O-felled': 'sessile-oak',
    'B-plain': 'beech', 'B-crop': 'beech', 'B-pruned': 'beech', 'B-hab': 'beech', 'B-hab-crop': 'beech', 'B-dead': 'beech',
    'B-felled': 'beech',
    'P-plain': 'scots-pine', 'X-empty': '',
  },
  pruneStatusByTreeId: { 'S-pruned': { lifts: 1 }, 'O-pruned': { lifts: 2 }, 'S-crop': { lifts: 1 }, 'B-pruned': { lifts: 1 }, 'B-crop': { lifts: 2 } },
};
state.view = { sessionId: 's', areas: [{ areaId: AREA, habitatTreeIds: ['S-hab', 'O-hab', 'O-hab-crop', 'B-hab', 'B-hab-crop'] }] };
state.ecology = ECOLOGY;
const tree = (treeId, isLiving = true) => ({ treeId, isLiving });
const item = (isCrop = false, status = 'Living') => ({ isCrop, status });

check('all four states resolve for Sitka spruce, Sessile oak and European beech from engine records', () => {
  const cases = [
    ['S-plain', item(), 'sitka-spruce', 'woodland'], ['S-crop', item(true), 'sitka-spruce', 'crop'],
    ['S-pruned', item(), 'sitka-spruce', 'pruned'], ['S-hab', item(), 'sitka-spruce', 'habitat'],
    ['O-plain', item(), 'sessile-oak', 'woodland'], ['O-crop', item(true), 'sessile-oak', 'crop'],
    ['O-pruned', item(), 'sessile-oak', 'pruned'], ['O-hab', item(), 'sessile-oak', 'habitat'],
    ['O-hab-crop', item(true), 'sessile-oak', 'habitat'],
    ['B-plain', item(), 'beech', 'woodland'], ['B-crop', item(true), 'beech', 'crop'],
    ['B-pruned', item(), 'beech', 'pruned'], ['B-hab', item(), 'beech', 'habitat'],
    ['B-hab-crop', item(true), 'beech', 'habitat'],
  ];
  for (const [id, it, sp, st] of cases) {
    const p = portraitFor(AREA, tree(id), it);
    assert.ok(p, id + ' has a portrait');
    assert.equal(p.speciesId, sp, id);
    assert.equal(p.stateName, st, id);
    assert.equal(p.markup, TREE_ILLUSTRATIONS[sp][st], id);
  }
});

check('other species, dead and felled trees get no portrait (and no error)', () => {
  assert.equal(portraitFor(AREA, tree('P-plain'), item()), null);
  assert.equal(portraitFor(AREA, tree('B-dead', false), item(false, 'Dead')), null);
  assert.equal(portraitFor(AREA, tree('B-felled', false), item(false, 'Felled')), null);
  assert.equal(portraitFor(AREA, tree('B-felled'), item(false, 'Felled')), null);
  assert.equal(portraitFor(AREA, tree('O-felled', false), item(false, 'Felled')), null);
  assert.equal(portraitFor(AREA, null, null), null);
});

check('species not known yet: no portrait, never a Sitka spruce stand-in', () => {
  try {
    for (const eco of [null, undefined, {}, { speciesByTreeId: null }]) {
      state.ecology = eco;
      for (const id of ['B-plain', 'O-plain', 'S-plain']) assert.equal(portraitFor(AREA, tree(id), item()), null, id + ' with ' + JSON.stringify(eco));
    }
    state.ecology = ECOLOGY;
    assert.equal(portraitFor(AREA, tree('X-empty'), item()), null, 'listed with an empty species');
    assert.equal(portraitFor(AREA, tree('S-plain'), item()).speciesId, 'sitka-spruce', 'unlisted once loaded = Sitka');
  } finally {
    state.ecology = ECOLOGY;
  }
});

check('renderTreePortrait is a safe no-op without a browser DOM', () => {
  assert.doesNotThrow(() => renderTreePortrait(AREA, tree('S-plain'), item()));
  assert.doesNotThrow(() => renderTreePortrait(AREA, null, null));
});

// ---- A minimal DOM stand-in: just what tree-portrait.js touches (header, box, DOMParser, importNode). ----------------
class FakeEl {
  constructor(tag) { this.nodeName = tag; this.attrs = new Map(); this.children = []; this.id = ''; this.className = ''; }
  get firstChild() { return this.children[0] || null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  replaceChildren(...nodes) { this.children = nodes; }
  insertBefore(node, ref) {
    const i = ref ? this.children.indexOf(ref) : -1;
    this.children.splice(i < 0 ? this.children.length : i, 0, node);
    node.parent = this;
  }
  remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1); }
  querySelector(sel) { return sel === '.ref-id' ? this.children.find((c) => c.className === 'ref-id') || null : null; }
}
function withFakeDom(body) {
  const head = new FakeEl('div');
  const title = new FakeEl('div');
  title.className = 'ref-id';
  head.insertBefore(title, null);
  const saved = { document: globalThis.document, DOMParser: globalThis.DOMParser };
  globalThis.document = {
    querySelector: (sel) => (sel === '#inspector-body .ref-head' ? head : null),
    getElementById: (id) => head.children.find((c) => c.id === id) || null,
    createElement: (tag) => new FakeEl(tag),
    importNode: (node) => { const copy = new FakeEl(node.nodeName); copy.markup = node.markup; for (const [k, v] of node.attrs) copy.attrs.set(k, v); return copy; },
  };
  globalThis.DOMParser = class {
    parseFromString(markup) { const svg = new FakeEl(markup.startsWith('<svg') ? 'svg' : 'parsererror'); svg.markup = markup; return { documentElement: svg }; }
  };
  try { body(head, () => head.children.find((c) => c.id === 'insp-portrait') || null); } finally {
    if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document;
    if (saved.DOMParser === undefined) delete globalThis.DOMParser; else globalThis.DOMParser = saved.DOMParser;
  }
}
function assertShown(box, sp, st) {
  assert.ok(box, 'portrait box exists');
  assert.equal(box.children.length, 1, 'exactly one SVG');
  assert.equal(box.firstChild.markup.replace(/ccf-portrait-\d+-/g, ''), TREE_ILLUSTRATIONS[sp][st], sp + ' ' + st + ' markup');
  assert.equal(box.getAttribute('data-portrait'), sp + '|' + st);
  assert.equal(box.getAttribute('data-portrait-state'), st);
}

check('rendered portrait is decorative: aria-hidden="true" on the box and the SVG, and the SVG is not focusable', () => {
  withFakeDom((head, boxOf) => {
    renderTreePortrait(AREA, tree('B-plain'), item());
    const box = boxOf();
    assertShown(box, 'beech', 'woodland');
    assert.equal(head.children[0], box, 'box sits before the title');
    assert.equal(box.getAttribute('aria-hidden'), 'true');
    assert.equal(box.children[0].getAttribute('aria-hidden'), 'true');
    assert.equal(box.children[0].getAttribute('focusable'), 'false');
  });
});

check('repeated mounts of every SVG use disjoint IDs and keep all fragment references local', () => {
  const seen = new Set();
  withFakeDom((head, boxOf) => {
    for (const [sp, initial] of [['sitka-spruce', 'S'], ['sessile-oak', 'O'], ['beech', 'B']]) {
      for (const [st, suffix] of [['woodland', 'plain'], ['crop', 'crop'], ['pruned', 'pruned'], ['habitat', 'hab']]) {
        for (let mount = 0; mount < 2; mount += 1) {
          renderTreePortrait(AREA, tree(initial + '-' + suffix), item(st === 'crop'));
          assertShown(boxOf(), sp, st);
          const svg = boxOf().firstChild;
          const ids = idsOf(svg.markup);
          assertLocalReferences(svg.markup, ids, sp + ' ' + st);
          for (const id of ids) {
            assert.match(id, /^ccf-portrait-\d+-/);
            assert.ok(!seen.has(id), 'duplicate mounted ID ' + id);
            seen.add(id);
          }
          assert.equal(svg.getAttribute('aria-hidden'), 'true');
          assert.equal(svg.getAttribute('focusable'), 'false');
          renderTreePortrait(AREA, tree(initial + '-' + suffix), item(st === 'crop'));
          assert.equal(boxOf().firstChild, svg, 'same selection reuses the mounted SVG');
          renderTreePortrait(AREA, null, null);
        }
      }
    }
  });
});

check('switching from a living Sitka spruce, Sessile oak or beech to Scots pine, a dead, a felled or an unknown-species tree clears the slot', () => {
  const living = [['S-crop', item(true), 'sitka-spruce', 'crop'], ['O-pruned', item(), 'sessile-oak', 'pruned'],
    ['B-plain', item(), 'beech', 'woodland'], ['B-crop', item(true), 'beech', 'crop'], ['B-pruned', item(), 'beech', 'pruned'],
    ['B-hab', item(), 'beech', 'habitat']];
  const blanks = [
    ['Scots pine', () => renderTreePortrait(AREA, tree('P-plain'), item())],
    ['dead tree', () => renderTreePortrait(AREA, tree('B-dead', false), item(false, 'Dead'))],
    ['felled tree', () => renderTreePortrait(AREA, tree('B-felled', false), item(false, 'Felled'))],
    ['no selection', () => renderTreePortrait(AREA, null, null)],
    ['species not loaded', () => { state.ecology = null; try { renderTreePortrait(AREA, tree('B-plain'), item()); } finally { state.ecology = ECOLOGY; } }],
  ];
  withFakeDom((head, boxOf) => {
    for (const [id, it, sp, st] of living) {
      for (const [label, blank] of blanks) {
        renderTreePortrait(AREA, tree(id), it);
        assertShown(boxOf(), sp, st);
        blank();
        assert.equal(boxOf(), null, id + ' -> ' + label + ': slot absent');
        assert.equal(head.firstChild.className, 'ref-id', 'title has no leading gap');
        renderTreePortrait(AREA, tree(id), it);
        assertShown(boxOf(), sp, st);
      }
    }
    // Species to species, back to back: the picture follows the tree.
    renderTreePortrait(AREA, tree('B-hab'), item());
    assertShown(boxOf(), 'beech', 'habitat');
    renderTreePortrait(AREA, tree('S-plain'), item());
    assertShown(boxOf(), 'sitka-spruce', 'woodland');
    renderTreePortrait(AREA, tree('O-hab'), item());
    assertShown(boxOf(), 'sessile-oak', 'habitat');
    assert.equal(head.children.filter((c) => c.id === 'insp-portrait').length, 1, 'one portrait box only');
  });
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
