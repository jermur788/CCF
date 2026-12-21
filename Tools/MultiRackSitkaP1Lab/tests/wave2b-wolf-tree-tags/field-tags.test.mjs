import assert from 'node:assert/strict';
import test from 'node:test';
import { FIELD_ICONS, fieldIcon, fieldTag, fieldTagData } from '../../src/Ui/multi/map/map-key.js';
import { competitorTag } from '../../src/Ui/multi/panels/fell-draft.js';

// Render through the real SVG builder. The unit stand-in only records order and attributes.
globalThis.document = {
  createElementNS(namespace, name) {
    assert.equal(namespace, 'http://www.w3.org/2000/svg');
    return { name, attrs: {}, children: [],
      setAttribute(k, v) { this.attrs[k] = v; },
      append(...nodes) { this.children.push(...nodes); } };
  },
};
const palette = ['#d94848', '#e66c37', '#f09336', '#f2b84b', '#eed268'];
const focal = { treeId: 'target', heightM: 14.3 };
const tree = { treeId: 'other', timberQualityClass: 'ClassC', defectNote: 'Coarse branching', heightM: 16 };

test('rank tile and border use the strict red to yellow ramp in engine order', () => {
  for (const [i, colour] of palette.entries()) {
    const [, border, tile, number] = fieldTag(fieldTagData(i + 1, tree, focal)).children;
    assert.equal(border.attrs.stroke, colour);
    assert.equal(tile.attrs.fill, colour);
    assert.equal(number.textContent, String(i + 1));
  }
});

test('both shields follow number, stem and relative crown and retain their distinct letters', () => {
  const data = fieldTagData(3, { ...tree, isCropCandidate: true, isHabitatCandidate: true }, focal);
  const [, , , rank, stem, crown, crop, habitat] = fieldTag(data).children;
  assert.equal(rank.textContent, '3');
  assert.equal(stem.children.at(-1).attrs['data-stem'], 'coarse');
  assert.equal(crown.children.at(-1).attrs['data-crown'], 'upper');
  assert.deepEqual([crop, habitat].map(s => [s.attrs['data-shield'], s.children.at(-2).attrs.stroke, s.children.at(-1).textContent]),
    [['Crop Candidate', '#ffc23d', 'C'], ['Habitat Candidate', '#3f9b54', 'H']]);
});

test('retained marks use snapshot IDs and replace matching candidate shields', () => {
  const area = { trees: [focal, { ...tree, isHabitatCandidate: true }], cropTreeIds: [], habitatTreeIds: ['other'] };
  const habitat = competitorTag(area, 'target', 'other', 2);
  assert.deepEqual(habitat.shields, ['Habitat Tree']);
  assert.equal(fieldTag(habitat).children.at(-1).children.at(-2).attrs.stroke, '#6fbf73');
  assert.deepEqual(competitorTag({ trees: [tree], cropTreeIds: ['other'] }, 'target', 'other', 1).shields, ['Crop Tree']);
  assert.deepEqual(fieldTagData(1, { isHabitatTree: true }).shields, ['Habitat Tree']);
  assert.deepEqual(fieldTagData(1, tree, focal).shields, []);
});

test('recorded class and Class C defect vocabulary give different stem paths', () => {
  const stems = [['ClassA', 'Straight bole', 'straight'], ['ClassB', 'Minor sweep', 'sweep'],
    ['ClassC', 'Coarse branching', 'coarse'], ['ClassC', 'Forked stem', 'forked'],
    ['ClassC', 'Trunk cavity', 'cavity'], ['ClassC', undefined, 'defect']];
  const paths = stems.map(([timberQualityClass, defectNote, expected]) => {
    const data = fieldTagData(1, { timberQualityClass, defectNote });
    assert.equal(data.stem, expected);
    return fieldTag(data).children[4].children.at(-1).attrs.d;
  });
  assert.equal(new Set(paths).size, stems.length);
});

test('absent or unfamiliar quality stays unrecorded even with other cues', () => {
  for (const timberQualityClass of [undefined, null, 'ClassD', 0]) {
    assert.equal(fieldTagData(2, { ...tree, timberQualityClass, crownVigor: 'Dominant' }, focal).stem, 'unrecorded');
  }
  assert.equal(fieldTagData(1, null, focal).stem, 'unrecorded');
});

test('only heightM sets the relative crown, including both one metre boundaries', () => {
  for (const [heightM, expected] of [[13.299, 'below'], [13.3, 'level'], [14.3, 'level'], [15.3, 'level'], [15.301, 'upper']]) {
    const data = fieldTagData(1, { heightM, crownVigor: 'Suppressed', elevationM: 50 }, focal);
    assert.equal(data.crown, expected);
    const glyph = fieldTag(data).children[5].children.at(-1);
    assert.equal(glyph.name, expected === 'level' ? 'circle' : 'path');
    if (expected !== 'level') assert.equal(glyph.attrs.d, expected === 'upper' ? 'M3 14l5-9 5 9Z' : 'M3 6h10l-5 9Z');
  }
});

test('missing or nonnumeric height on either side omits the crown and preserves shields', () => {
  for (const invalid of [null, undefined, NaN, Infinity, '15']) {
    for (const [rival, target] of [[{ heightM: invalid }, focal], [tree, { heightM: invalid }], [tree, null]]) {
      const data = fieldTagData(1, rival, target, true);
      assert.equal(data.crown, null);
      const nodes = fieldTag(data).children;
      assert.ok(!nodes.some(n => 'data-crown' in n.attrs));
      assert.equal(nodes[5].attrs['data-shield'], 'Crop Tree');
    }
  }
});

test('all ten guide icons and field tag badges share accessible hover titles', () => {
  assert.deepEqual(Object.keys(FIELD_ICONS), ['straight', 'sweep', 'coarse', 'forked', 'cavity', 'upper', 'level', 'below', 'Crop', 'Habitat']);
  for (const [key, title] of Object.entries(FIELD_ICONS)) {
    const icon = fieldIcon(key);
    assert.equal(icon.attrs['aria-label'], title);
    const group = icon.children[0];
    assert.equal(group.children[0].name, 'title');
    assert.equal(group.children[0].textContent, title);
    const crown = ['upper', 'level', 'below'].includes(key);
    const shield = ['Crop', 'Habitat'].includes(key);
    const tag = fieldTag({ rank: 1, stem: crown || shield ? 'straight' : key, crown: crown ? key : null,
      shields: shield ? [key + ' Candidate'] : [] });
    assert.equal(tag.children.at(-1).children[0].textContent, title);
    assert.ok(tag.attrs['aria-label'].includes(title));
  }
});
