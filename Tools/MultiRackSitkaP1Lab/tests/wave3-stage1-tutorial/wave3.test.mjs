import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { decorateControls, LESSONS } from '../../src/Ui/multi/tutorial/curriculum.js';
import { releaseExample, migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { checkIdsOf, evaluateCheck } from '../../src/Ui/multi/tutorial/checks.js';

const step = id => LESSON.steps.find(s => s.id === id);
// Wave 4 (2026-12-15): 12 cards (no Stand Inspection visit, no separate Return to Overhead step).
test('12 cards, merged Rack 1 guidance and separate Habitat explanation', () => {
  assert.equal(LESSON.steps.length, 12);
  assert.equal(LESSON.steps[3], step('crop'));
  assert.ok(step('crop').note.includes('Crop Candidates highlights the strongest, straightest stems in your selected rack—the trees best suited for future timber—so you can spot them without checking every tree.'));
  assert.equal(step('crop').why, 'Look for vigorous, straight stems with strong crowns—giving them room puts their growth into high-quality, profitable timber.');
  assert.doesNotMatch(step('crop').note, /Habitat/);
  assert.ok(step('habitat').note.startsWith('Habitat Candidates highlights wildlife-rich trees to protect in your selected rack so you can spot them without checking every tree.'));
  assert.match(step('camera').note, /Press T or click Overhead.*selected tree.*none selected.*whole woodland/);
});

const tree = (treeId, extra) => ({ treeId, isLiving: true, dbhCm: 25, heightM: 15, timberQualityClass: 'ClassA', ...extra });
const coarse = { timberQualityClass: 'ClassC', defectNote: 'Coarse branching' };
const area = { areaId: 'one', cropTreeIds: ['retained'], habitatTreeIds: ['protected'], trees: [
  tree('candidate', { isCropCandidate: true }), tree('retained'), tree('sweep', { timberQualityClass: 'ClassB' }),
  tree('low', { ...coarse, heightM: 10 }), tree('wolf', { ...coarse, heightM: 18 }),
  tree('protected', coarse), tree('habitat', { ...coarse, isHabitatCandidate: true }),
  tree('crop', { ...coarse, isCropCandidate: true }), tree('dead', { ...coarse, isLiving: false }),
] };
const report = (targetTreeId, ...ids) => ({ targetTreeId, neighbours: ids.map(treeId => ({ treeId, dbhCm: 22 })), topFive: ids.map(treeId => ({ treeId })) });

test('stable live candidate choice prefers coarse upper rivals and preserves engine rank', () => {
  const reports = [report('retained', 'sweep'), report('candidate', 'low', 'wolf')];
  const example = releaseExample(area, reports, []);
  assert.equal(example.treeId, 'candidate');
  assert.equal(example.rank, 2);
  assert.equal(example.crown, 'upper');
  assert.deepEqual(releaseExample(area, reports.reverse(), []), example);
  assert.equal(releaseExample(area, reports, [{ areaId: 'one', treeId: 'wolf' }]).treeId, 'retained');
});

test('suppressed stems, shields, dead trees and unmarked non-candidates are excluded', () => {
  assert.equal(releaseExample(area, [report('candidate', 'low', 'habitat', 'protected', 'crop', 'dead'), report('sweep', 'wolf')], []), null);
  assert.equal(releaseExample(area, [report('candidate', 'wolf')], [{ areaId: 'one', treeId: 'candidate' }]), null);
});

test('first release requires a linked Rack 1 draft and accepts a different Crop Tree', () => {
  const check = step('mark').check.all[1];
  const view = { sessionId: 'test', source: { areaIds: ['one', 'two'], workRevision: 1 }, events: [], approved: null,
    areas: [area], pending: [{ areaId: 'one', treeId: 'sweep', kind: 'Fell' }] };
  const base = { sessionId: 'test', workRevision: 1, rack1ReleaseLinks: [] };
  assert.equal(evaluateCheck(check, { view }, base), false);
  base.rack1ReleaseLinks.push(['sweep', 'retained']);
  assert.equal(evaluateCheck(check, { view }, base), true);
  view.pending[0].areaId = 'two';
  assert.equal(evaluateCheck(check, { view }, base), false);
});

test('no inspection hold; teach fast marking once in Overhead and carry Rack 2 through the Extend tab', () => {
  assert.equal(step('inspect'), undefined);
  const rest = LESSON.steps.slice(LESSON.steps.indexOf(step('habitat')) + 1);
  assert.equal(rest[0].id, 'rack1-framework');
  assert.match(rest[0].note, /Press T or click Overhead/);
  assert.equal(rest[0].fastRhythm.rows.length, 4);
  assert.doesNotMatch(JSON.stringify(LESSON), /Tab → C/, 'the old arrow sequence is gone');
  assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('standInspectionOpened')));
  assert.match(step('rack2-thinning').note, /Extend tab.*Rack 1.*source sample/s);
  assert.match(step('rack2-thinning').how, /Overhead.*Q or E/s);
});

test('Snapshot replaces the History gate and old completed stages stay complete', () => {
  assert.equal(LESSON.steps.at(-1), step('growthResponse'));
  assert.match(step('growthResponse').note, /Recovery Line.*Mean DBH gain.*stems removed.*crown space/s);
  assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('historyOpened')));
  const entry = { completed: true, completedStepIds: [...LESSON.steps.map(s => s.id), 'overlays', 'historyOpen', 'historyFinale'] };
  migrateLessonEntry(LESSON, entry);
  assert.equal(entry.completed, true);
});

// Exercise the same DOM writer as the dock without a browser dependency. When the
// approved preview is available, compare every path, transform, colour and label.
class Element {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.children = []; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attrs[name] = value; }
}
function controls(text) {
  let parts = [];
  const node = { data: text, parentElement: { closest: () => null }, replaceWith(...values) { parts = values; } };
  const walker = { nextNode() { if (this.currentNode) return null; return this.currentNode = node; } };
  const globals = { Node: Element, NodeFilter: { SHOW_TEXT: 4 }, document: {
    createTreeWalker: () => walker, createElementNS: (_, tag) => new Element(tag), createElement: tag => new Element(tag),
  } };
  const prior = Object.fromEntries(Object.keys(globals).map(key => [key, globalThis[key]]));
  Object.assign(globalThis, globals);
  try { decorateControls({ querySelector: () => null }); } finally { Object.assign(globalThis, prior); }
  return parts.filter(p => p instanceof Element).flatMap(group => group.children.filter(item => item.tag === 'svg'));
}
const art = new Map(controls(LESSONS.flatMap(l => [l.intro, ...(l.steps || []).flatMap(s => [s.note, s.how, s.why])]).join('\n'))
  .map(icon => [icon.attrs['data-tutorial-icon'], icon]));
// Wave 4: + and − / - zoom keys and the four arrow keys join the shared set (27 - Extend Treatment, which Stage 1 copy no
// longer names, + 6 = 32).
test('all lessons share 32 styled controls without treating ordinary letters and years as keys', () => {
  assert.equal(art.size, 32);
  for (const name of ['plus', 'minus', 'arrow-up', 'arrow-left', 'arrow-down', 'arrow-right']) assert.ok(art.has(name), name);
  assert.equal(controls('Class C • Year 1 • A crop • Rack 2 • 5 metres').length, 0);
  assert.equal(controls('Tab, Shift+Tab, W A S D, 1–5, Spacebar').length, 12);
  assert.deepEqual(controls('Shift and press 3, Enter or Space').map(icon => icon.attrs['data-tutorial-icon']), ['3', 'spacebar']);
  for (const icon of art.values()) {
    assert.equal(icon.attrs.height, '20');
    assert.equal(icon.attrs['aria-hidden'], 'true');
    assert.equal(icon.attrs.focusable, 'false');
    assert.equal(icon.attrs.viewBox, '0 0 ' + icon.attrs.width + ' 20');
  }
});
test('all 25 supplied Cut corners originals match', { skip: !process.env.CCF_TUTORIAL_SVG }, () => {
  function shapes(node) {
    return [[node.tag, node.attrs, node.textContent || ''], ...node.children.flatMap(shapes)];
  }
  for (const [name, icon] of art) {
    if (['rack', 'extend-treatment', 'plus', 'minus', 'arrow-up', 'arrow-left', 'arrow-down', 'arrow-right'].includes(name)) continue;
    const source = readFileSync(join(process.env.CCF_TUTORIAL_SVG, 'tutorial-3-' + name + '.svg'), 'utf8');
    assert.ok(source.includes('viewBox="' + icon.attrs.viewBox + '"'));
    const expected = [...source.matchAll(/<(path|text|g|rect)\s+([^>]+)>([^<]*)/g)].map(([, tag, attrs, value]) => [
      tag, Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]+)"/g)].map(([, key, val]) => [key, val])), value,
    ]);
    assert.deepEqual(shapes(icon).slice(1), expected, name);
  }
});
