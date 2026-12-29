// Inspector tree portraits (Botanical Ink & Wash): the 48 offline SVGs and the state mapping read from engine records.
// Runs under plain Linux node with no packages: node tests/inspector-portraits/inspector-portraits.test.mjs
// The strict XML check runs each SVG through python3's standard-library expat parser (xml.dom.minidom), so python3 must be on
// PATH; the Chromium driver (live-check.mjs) repeats the check with DOMParser('image/svg+xml').
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const multiDir = new URL('../../src/Ui/multi/', import.meta.url);
const { ILLUSTRATION_STATES, TREE_ILLUSTRATIONS } = await import(new URL('panels/tree-illustrations.js', multiDir).href);
const { portraitFor, portraitState, portraitSvg, renderTreePortrait } = await import(new URL('panels/tree-portrait.js', multiDir).href);
const { fieldTagData } = await import(new URL('map/map-key.js', multiDir).href);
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

// The first three species keep their original pinned art; the last three were added together (Scots pine, Downy birch, Common alder).
const ORIGINAL_SPECIES = ['sitka-spruce', 'sessile-oak', 'beech'];
const NEW_SPECIES = ['scots-pine', 'downy-birch', 'common-alder'];
const SPECIES = [...ORIGINAL_SPECIES, ...NEW_SPECIES];
const ORIGINAL_STATES = ['woodland', 'crop', 'pruned', 'habitat'];
const FORMS = {
  coarse: { timberQualityClass: 'ClassC', defectNote: 'Coarse branching' },
  forked: { timberQualityClass: 'ClassC', defectNote: 'Forked stem' },
  cavity: { timberQualityClass: 'ClassC', defectNote: 'Trunk cavity' },
  sweep: { timberQualityClass: 'ClassB' },
};
const STATES = [...ORIGINAL_STATES, ...Object.keys(FORMS)];
// Id namespace of each species' drawings (Sitka spruce and Sessile oak were renamed on extraction; the others arrived namespaced).
const ID_PREFIX = { 'sitka-spruce': 'ccf-ti-sitka-a-', 'sessile-oak': 'ccf-ti-oak-a-', beech: 'ccf-beech-a-',
  'scots-pine': 'ccf-pine-a-', 'downy-birch': 'ccf-birch-a-', 'common-alder': 'ccf-alder-a-' };
// A real species id with no pictures, for the "unsupported species" cases.
const UNSUPPORTED = 'rowan';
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

// sha256 of every exact module string, including the 24 approved stem forms.
const EXACT_HASHES = {
  'sitka-spruce': {
    woodland: 'ca493743360c66b6ad7e304b964ccb148a568e3242fa4688fa71709b64a5d156',
    crop: 'd95c8015b5fd7d808e73168431116df198fd63b67f5d5b2525eb3206e25759cd',
    pruned: '5718f8cd0d9bdfc7b4ebed560bb6df43bd3f8ea0539359c7e0241bdb17912739',
    habitat: 'f3ea96db444a151e4e0976f91f51759fd2e3be25a148411e504d81e1deccd9b1',
    coarse: 'b4689105ee4c8bc093cc7be5256c777c8154d978c8b6386390b2d9f60738217f',
    forked: '9e32bc29362e3544ee672f3ef9cce8848577677138fb9c64690ab23fb0e9e17e',
    cavity: '90e1acf84a7f4a760063aa765e008f77766ffeca7a0269d40fcdaccbe83cc282',
    sweep: 'b7ebc50e2bbbfb1718567573ddf68da7da391b5368261e1cde481fba7bc8b6c5',
  },
  'sessile-oak': {
    woodland: '91ea1a530dbbce0a8c1bbbc3667406aeb6e7ee61430b6908d01526f579b17842',
    crop: '41b9aa71fc4ad9af214f886fbaadf3c2339c5cfdcf0676afaf879b3448f12157',
    pruned: '8b819cf41b0ec21b89ef2371a81b264a425f134b43df2c47d2d8c7d9985225a3',
    habitat: '1341be1057bf602b0a8d378c7cc59687fa9188c186a54aa27503b86df47dcf78',
    coarse: '309dcd4b0786971b01de41365e40d24beff7aeeddc7b97bcaae0ffdf2536c1e2',
    forked: '7bcdec6d24563ba98af732935b1878b0e937e0136f4c4302ba43c9799baa23b6',
    cavity: 'b8a413f26229df4b8e294629d67d529be553ae2a57bc45a1108d21f5c265e85f',
    sweep: 'ef6ac3f4130386aab3d5ff641ebaddeb90647d22c1eb625fef75f4c42448bb4b',
  },
  beech: {
    woodland: 'b432fca95e2cfdd97d7942f2d08b3435fb771691cd4e3c71b9f1feb47c7b30c1',
    crop: 'fe5220c6f0507db32916f3d9e0c5d096f38134d83851fc97154c47d03436b5ff',
    pruned: '3437921931ac0e16a571c6f125881ad475920eb14daca0a94205870e75a1a8be',
    habitat: 'beea4cf0b0e77709b680ae6808bd664d55ca12e4159f547ac0a1e332ab4fcc9c',
    coarse: '6e6e7d5d54d420d3897c6b17bac46a29e9161ea476ef2e1a897135c127c8bd53',
    forked: '34e3ce40c729c1ee36fae754f1ed7344c55569d92fd9dbaae491ac44c4d9def5',
    cavity: '689b99c5810f9228e24ae23e5cdcd9afe16e8ca4f3b08ecf320942ed41d63f99',
    sweep: 'd21ca9042a6cf1445a8e88f41c91ab7cec8aada37f8962b06026daf903b80262',
  },
  'scots-pine': {
    woodland: '6e31f1563bad9dcb945e1b716862fb15c557e51e7a8810a8f5e73a624c52955c',
    crop: 'ca0cc06fa31a1cfc81c7cfcd7dca61c92fbb0a2b75ada9c0e5533e2bdd50dcd3',
    pruned: '3c4365510fa4105456a23a7fee650477b9cbc70ae69783423c4e60e0070723e2',
    habitat: '546387c66979fcb410cfe98ceaca9cf0b9dd1895f635c839de87ca6a8be6d03d',
    coarse: '94b2dd5c45ad21a6bdd4baf8a2a2d215255b316bb00aeceabb24389ca363685f',
    forked: 'd3f5ffdbcba1e5300f17812bee6ffc4fb667a0c97b6c342c07f6491aac9c51e4',
    cavity: '8e842e23494031c6328dd0e5261380397af3a9311e1af98cf95012a9b5b000d3',
    sweep: '87843d510b6a2505886f39288ef9c77dbb4bc0b768a4ca8f5d2995eefec0b805',
  },
  'downy-birch': {
    woodland: 'f98ee4ad7f7e238dbccf3c742efefee5aa9b02bc3d3216388fe97936ba893ece',
    crop: 'f7388125beb758265ab1a6faa6586d5567578a7c81454064b01f74e30e51e39f',
    pruned: 'db980ef3d707046a45271cbf47776f0b5f22eb8ff881a1d770faa0d9976890a5',
    habitat: 'cd2c318fe23cdddcedf7f5709b230c9d69b406bc0fa11586cc9e1d17fd517f46',
    coarse: 'ee9ac01401d051d52c02fe8a71b28d46a7aeffc9a891e526f0fdaa2255df2f00',
    forked: 'a5ef19612de4f918aefbc78346c71cbb23f29e9268a660c38364821aa2f31a62',
    cavity: 'f7202b023758edf299f542a783713724ffdd31202b80c3a2c26423095d4da250',
    sweep: '72c72e4ef692b672513b1b8645750ec96da3d6d8d32c5084181033de23873290',
  },
  'common-alder': {
    woodland: 'bca6ecf630423c5db5cfe7ab13ea743b1e767b9931db555244b363b82159114e',
    crop: '0677d7dd1a7cd42ce6337a1017a47cea1ea0bf75ac03ff3b9b1948d1c89baa0b',
    pruned: 'f413484a49f7a8306ad7e8084b3bb5769a429c658dc6036bdcfcec9074c35f58',
    habitat: '6da805f85be0350252442714ea14368a6a07672a401e474224c505520532c1dc',
    coarse: '8d4524e41b668820bc14106e5d3c02d702f94929c7562bed2592dee4dcb84b38',
    forked: 'e97c09c8023d09f34ad947ef32a4edf2f812d85536e253867826555bb5c90f67',
    cavity: '283a40f9d7b6da3361cfe1f14c0c7a64f9fb426a25f4dd29e2f3a67a7722f031',
    sweep: '42defbe695f78f5eecbda8bc130b5865d7a30321ec784a3d571b597ff050d112',
  },
};
// Byte size window for each SVG string (the original set runs 4,627 to 9,329 bytes).
const MIN_BYTES = 4000;
const MAX_BYTES = 10240;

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

check('exactly 48 portraits: six species, eight states each', () => {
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
  assert.equal(count, 48);
});

for (const sp of ORIGINAL_SPECIES) {
  for (const st of ORIGINAL_STATES) {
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

check('every one of the 48 exact module strings matches its pinned sha256', () => {
  for (const sp of SPECIES) {
    for (const st of STATES) {
      assert.equal(createHash('sha256').update(TREE_ILLUSTRATIONS[sp][st]).digest('hex'), EXACT_HASHES[sp][st], sp + ' ' + st);
    }
  }
});

check('every SVG is between 4,000 and 10,240 bytes', () => {
  for (const sp of SPECIES) {
    for (const st of STATES) {
      const bytes = Buffer.byteLength(TREE_ILLUSTRATIONS[sp][st], 'utf8');
      assert.ok(bytes >= MIN_BYTES && bytes <= MAX_BYTES, sp + ' ' + st + ' is ' + bytes + ' bytes');
    }
  }
});

check('every SVG is well-formed XML under a strict parser (python3 stdlib expat via xml.dom.minidom) with an <svg> root', () => {
  const list = [];
  for (const sp of SPECIES) for (const st of STATES) list.push({ name: sp + ' ' + st, svg: TREE_ILLUSTRATIONS[sp][st] });
  const script = [
    'import json, sys, xml.dom.minidom',
    'out = []',
    'for item in json.load(sys.stdin):',
    '    try:',
    '        doc = xml.dom.minidom.parseString(item["svg"].encode("utf-8"))',
    '        root = doc.documentElement',
    '        out.append([item["name"], root.tagName, root.getAttribute("xmlns")])',
    '    except Exception as error:',
    '        out.append([item["name"], "ERROR", str(error)])',
    'print(json.dumps(out))',
  ].join('\n');
  const result = JSON.parse(execFileSync('python3', ['-I', '-c', script], { input: JSON.stringify(list), encoding: 'utf8' }));
  assert.equal(result.length, 48);
  for (const [name, tag, ns] of result) {
    assert.equal(tag, 'svg', name + ': ' + ns);
    assert.equal(ns, 'http://www.w3.org/2000/svg', name);
  }
});

check('no blur filters, external URLs, fonts or text in any SVG', () => {
  for (const sp of SPECIES) {
    for (const st of STATES) {
      const svg = TREE_ILLUSTRATIONS[sp][st];
      assert.doesNotMatch(svg, /<filter|feGaussianBlur|<fe[A-Z]|filter=/, sp + ' ' + st + ': filter');
      assert.doesNotMatch(svg, /https?:\/\/(?!www\.w3\.org\/2000\/svg")|url\((?!#)|@import|@font-face|<text|font-family|<image|<foreignObject/i, sp + ' ' + st + ': external or text');
    }
  }
});

check('ids are unique across all 48 SVGs and every url(#...) / href="#..." resolves inside its own SVG', () => {
  const seen = new Set();
  for (const sp of SPECIES) {
    for (const st of STATES) {
      const svg = TREE_ILLUSTRATIONS[sp][st];
      const ids = idsOf(svg);
      assert.ok(ids.length > 0, sp + ' ' + st + ' has ids');
      for (const id of ids) {
        const prefix = FORMS[st] ? 'ccf-ti-' + sp + '-a-' : ID_PREFIX[sp];
        assert.ok(id.startsWith(prefix + st + '-'), sp + ' ' + st + ': namespaced id ' + id);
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

check('state priority: Habitat Tree > Crop Tree > recorded stem form > recorded pruning lift > standard woodland', () => {
  assert.equal(portraitState({ isHabitat: true, isCrop: true, stem: 'sweep', prunedLifts: 2 }), 'habitat');
  assert.equal(portraitState({ isHabitat: false, isCrop: true, stem: 'sweep', prunedLifts: 2 }), 'crop');
  assert.equal(portraitState({ isHabitat: false, isCrop: false, prunedLifts: 1 }), 'pruned');
  assert.equal(portraitState({ isHabitat: false, isCrop: false, prunedLifts: 0 }), 'woodland');
  assert.equal(portraitState({ stem: 'forked', prunedLifts: 1 }), 'forked');
  assert.equal(portraitSvg(UNSUPPORTED, 'woodland'), null);
  assert.equal(portraitSvg('toString', 'woodland'), null);
  for (const sp of SPECIES) for (const st of STATES) assert.equal(portraitSvg(sp, st), TREE_ILLUSTRATIONS[sp][st], sp + ' ' + st);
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
    'P-plain': 'scots-pine', 'P-crop': 'scots-pine', 'P-pruned': 'scots-pine', 'P-hab': 'scots-pine', 'P-hab-crop': 'scots-pine',
    'P-dead': 'scots-pine', 'P-felled': 'scots-pine',
    'D-plain': 'downy-birch', 'D-crop': 'downy-birch', 'D-pruned': 'downy-birch', 'D-hab': 'downy-birch', 'D-hab-crop': 'downy-birch',
    'D-dead': 'downy-birch', 'D-felled': 'downy-birch',
    'A-plain': 'common-alder', 'A-crop': 'common-alder', 'A-pruned': 'common-alder', 'A-hab': 'common-alder', 'A-hab-crop': 'common-alder',
    'A-dead': 'common-alder', 'A-felled': 'common-alder',
    'R-plain': UNSUPPORTED, 'X-empty': '',
  },
  pruneStatusByTreeId: { 'S-pruned': { lifts: 1 }, 'O-pruned': { lifts: 2 }, 'S-crop': { lifts: 1 }, 'B-pruned': { lifts: 1 }, 'B-crop': { lifts: 2 },
    'P-pruned': { lifts: 1 }, 'P-crop': { lifts: 1 }, 'P-hab-crop': { lifts: 2 }, 'D-pruned': { lifts: 2 }, 'A-pruned': { lifts: 1 }, 'A-hab': { lifts: 1 } },
};
state.view = { sessionId: 's', areas: [{ areaId: AREA, habitatTreeIds: ['S-hab', 'O-hab', 'O-hab-crop', 'B-hab', 'B-hab-crop',
  'P-hab', 'P-hab-crop', 'D-hab', 'D-hab-crop', 'A-hab', 'A-hab-crop'] }] };
state.ecology = ECOLOGY;
const tree = (treeId, isLiving = true) => ({ treeId, isLiving });
const item = (isCrop = false, status = 'Living') => ({ isCrop, status });

check('the four original states still resolve for all six species without a recorded form', () => {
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
  // Scots pine (P), Downy birch (D), Common alder (A): plain, Crop Tree (one also pruned), pruned, Habitat (one also pruned),
  // and Habitat + Crop Tree.
  for (const [initial, sp] of [['P', 'scots-pine'], ['D', 'downy-birch'], ['A', 'common-alder']]) {
    cases.push([initial + '-plain', item(), sp, 'woodland'], [initial + '-crop', item(true), sp, 'crop'],
      [initial + '-pruned', item(), sp, 'pruned'], [initial + '-hab', item(), sp, 'habitat'], [initial + '-hab-crop', item(true), sp, 'habitat']);
  }
  for (const [id, it, sp, st] of cases) {
    const p = portraitFor(AREA, tree(id), it);
    assert.ok(p, id + ' has a portrait');
    assert.equal(p.speciesId, sp, id);
    assert.equal(p.stateName, st, id);
    assert.equal(p.markup, TREE_ILLUSTRATIONS[sp][st], id);
  }
});

check('every recorded form agrees with the stem icon, including pruned trees and candidates', () => {
  for (const [stem, form] of Object.entries(FORMS)) {
    for (const suffix of ['plain', 'pruned']) {
      const t = { ...tree('S-' + suffix), ...form, isCropCandidate: true, isHabitatCandidate: true };
      const tag = fieldTagData(null, t, null);
      assert.equal(tag.stem, stem);
      assert.deepEqual(tag.shields, ['Crop Candidate', 'Habitat Candidate']);
      assert.equal(portraitFor(AREA, t, item()).stateName, tag.stem);
    }
    assert.equal(portraitFor(AREA, { ...tree('S-hab'), ...form }, item()).stateName, 'habitat');
    assert.equal(portraitFor(AREA, { ...tree('S-crop'), ...form }, item(true)).stateName, 'crop');
  }
});

check('straight, unspecified defect and unrecorded stems fall through to pruning or woodland', () => {
  for (const [stem, fields] of [
    ['straight', { timberQualityClass: 'ClassA', defectNote: 'Coarse branching' }],
    ['defect', { timberQualityClass: 'ClassC', defectNote: 'Other' }],
    ['unrecorded', { defectNote: 'Trunk cavity' }],
  ]) {
    assert.equal(fieldTagData(null, fields, null).stem, stem);
    assert.equal(portraitFor(AREA, { ...tree('S-pruned'), ...fields }, item()).stateName, 'pruned');
    assert.equal(portraitFor(AREA, { ...tree('S-plain'), ...fields }, item()).stateName, 'woodland');
  }
});

check('other species, dead and felled trees get no portrait (and no error)', () => {
  assert.equal(portraitFor(AREA, tree('R-plain'), item()), null, 'unsupported species');
  for (const initial of ['P', 'D', 'A']) {
    assert.equal(portraitFor(AREA, tree(initial + '-dead', false), item(false, 'Dead')), null, initial + ' dead');
    assert.equal(portraitFor(AREA, tree(initial + '-felled', false), item(false, 'Felled')), null, initial + ' felled');
    assert.equal(portraitFor(AREA, tree(initial + '-felled'), item(false, 'Felled')), null, initial + ' felled, living flag');
  }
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
      for (const id of ['B-plain', 'O-plain', 'S-plain', 'P-plain', 'D-plain', 'A-plain']) assert.equal(portraitFor(AREA, tree(id), item()), null, id + ' with ' + JSON.stringify(eco));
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
    for (const [sp, initial] of [['sitka-spruce', 'S'], ['sessile-oak', 'O'], ['beech', 'B'], ['scots-pine', 'P'], ['downy-birch', 'D'], ['common-alder', 'A']]) {
      for (const st of STATES) {
        const suffix = { habitat: 'hab', crop: 'crop', pruned: 'pruned' }[st] || 'plain';
        const selected = { ...tree(initial + '-' + suffix), ...FORMS[st] };
        for (let mount = 0; mount < 2; mount += 1) {
          renderTreePortrait(AREA, selected, item(st === 'crop'));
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
          renderTreePortrait(AREA, selected, item(st === 'crop'));
          assert.equal(boxOf().firstChild, svg, 'same selection reuses the mounted SVG');
          renderTreePortrait(AREA, null, null);
        }
      }
    }
  });
});

check('the same tree refreshes when marks or the recorded form change, then clears on death', () => {
  withFakeDom((head, boxOf) => {
    const t = tree('S-plain');
    for (const [form, crop, expected] of [
      ['sweep', false, 'sweep'], ['sweep', true, 'crop'], ['sweep', false, 'sweep'],
      ['cavity', false, 'cavity'], ['unrecorded', false, 'woodland'],
    ]) {
      renderTreePortrait(AREA, { ...t, ...FORMS[form] }, item(crop));
      assertShown(boxOf(), 'sitka-spruce', expected);
    }
    renderTreePortrait(AREA, { ...t, ...FORMS.cavity, isLiving: false }, item(false, 'NaturalDead'));
    assert.equal(boxOf(), null);
  });
});

check('switching from any living portrait to an unsupported species, a dead, a felled, an unloaded or no tree clears the slot', () => {
  const living = [['S-crop', item(true), 'sitka-spruce', 'crop'], ['O-pruned', item(), 'sessile-oak', 'pruned'],
    ['B-plain', item(), 'beech', 'woodland'], ['B-crop', item(true), 'beech', 'crop'], ['B-pruned', item(), 'beech', 'pruned'],
    ['B-hab', item(), 'beech', 'habitat'],
    ['P-plain', item(), 'scots-pine', 'woodland'], ['P-crop', item(true), 'scots-pine', 'crop'], ['P-pruned', item(), 'scots-pine', 'pruned'],
    ['P-hab', item(), 'scots-pine', 'habitat'],
    ['D-plain', item(), 'downy-birch', 'woodland'], ['D-crop', item(true), 'downy-birch', 'crop'], ['D-pruned', item(), 'downy-birch', 'pruned'],
    ['D-hab', item(), 'downy-birch', 'habitat'],
    ['A-plain', item(), 'common-alder', 'woodland'], ['A-crop', item(true), 'common-alder', 'crop'], ['A-pruned', item(), 'common-alder', 'pruned'],
    ['A-hab', item(), 'common-alder', 'habitat']];
  const blanks = [
    ['unsupported species', () => renderTreePortrait(AREA, tree('R-plain'), item())],
    ['dead tree', () => renderTreePortrait(AREA, tree('B-dead', false), item(false, 'Dead'))],
    ['felled tree', () => renderTreePortrait(AREA, tree('B-felled', false), item(false, 'Felled'))],
    ['dead pine', () => renderTreePortrait(AREA, tree('P-dead', false), item(false, 'Dead'))],
    ['felled birch', () => renderTreePortrait(AREA, tree('D-felled', false), item(false, 'Felled'))],
    ['dead alder', () => renderTreePortrait(AREA, tree('A-dead', false), item(false, 'Dead'))],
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
    renderTreePortrait(AREA, tree('P-crop'), item(true));
    assertShown(boxOf(), 'scots-pine', 'crop');
    renderTreePortrait(AREA, tree('D-hab'), item());
    assertShown(boxOf(), 'downy-birch', 'habitat');
    renderTreePortrait(AREA, tree('A-pruned'), item());
    assertShown(boxOf(), 'common-alder', 'pruned');
    renderTreePortrait(AREA, tree('A-plain'), item());
    assertShown(boxOf(), 'common-alder', 'woodland');
    assert.equal(head.children.filter((c) => c.id === 'insp-portrait').length, 1, 'one portrait box only');
  });
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
