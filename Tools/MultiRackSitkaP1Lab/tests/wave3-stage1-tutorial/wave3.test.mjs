import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { decorateControls, LESSONS } from '../../src/Ui/multi/tutorial/curriculum.js';
import { releaseExample, migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { checkIdsOf, evaluateCheck } from '../../src/Ui/multi/tutorial/checks.js';
import { SHORTCUTS, shortcutAction } from '../../src/Ui/multi/store.js';

const step = id => LESSON.steps.find(s => s.id === id);
// Stage 1 cards. The four-stage course of 2026-12-27 (0fa08e261, script in s1-unified-2d/UNIFIED-SCRIPT-AND-PICK.md) now has
// fourteen cards: a guided pocket in the wood, two choices of the player's own, both halves of Rack 1, then Rack 2,
// one shared Work Plan and Year 4. b1d900664 added the Rack comparison between the racks. The earlier
// navigation, stand-figure, marks-check, Overhead-scan, draft-review and Snapshot cards are gone.
const CARDS = Object.freeze(['look-around', 'crop', 'mark', 'habitat', 'solo-one', 'solo-two', 'marks-above', 'rack1-framework', 'walk-mark',
  'rack-overview', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'advance1']);
test('Stage 1 cards in order, merged Rack 1 guidance and separate Habitat explanation', () => {
  const ids = LESSON.steps.map(s => s.id);
  assert.deepEqual(ids, CARDS);
  assert.equal(new Set(ids).size, ids.length, 'card ids are unique');
  assert.equal(step('crop').prompt, 'Find R1-99. Look up the straight trunk to its crown.');
  assert.equal(step('crop').how, 'Select R1-99 and press C to keep it as a Crop Tree. You can also choose another promising tree in Rack 1.');
  assert.equal(step('crop').why, 'A Crop Tree is one you choose to grow on for timber. Nothing is cut yet.');
  assert.doesNotMatch(step('crop').prompt + step('crop').how, /Habitat/);
  assert.doesNotMatch(step('crop').prompt + step('crop').how, /Overlays|Candidates/, 'the opening Crop card leaves the candidate overlays off');
  assert.ok(step('rack1-framework').how.startsWith('Open Overlays and choose Show Crop Candidates. '), 'the merged Rack 1 card opens Crop Candidates');
  // The Habitat card names what the player can see from either view and which ring is a suggestion and which is their choice.
  assert.equal(step('habitat').prompt, 'Look at the branches of R1-122. Keep a tree for wildlife.');
  assert.equal(step('habitat').how, 'Select R1-122 or another suitable tree and press H. On the map a dashed green ring suggests a tree. The unbroken double ring shows your choice.');
  assert.equal(step('habitat').why, 'Heavy branches and unusual features can provide shelter.');
  // The two named examples belong to the guided cards. From the first choice of the player's own, no card names a tree.
  assert.deepEqual(LESSON.steps.filter(s => /R\d-\d/.test(JSON.stringify(s))).map(s => s.id), ['look-around', 'crop', 'habitat']);
  assert.ok(LESSON.steps.every(s => s.id !== 'camera'), 'no separate camera card');
  // 2198d73bb: O is the Overhead key the guide and the cards name, and it keeps the ground under the centre. T still works.
  assert.equal(new Map(SHORTCUTS).get('O'), 'Overhead looks straight down at the same spot or the tree you’re inspecting. R restores the angled view.');
  assert.equal(new Map(SHORTCUTS).has('T'), false);
  assert.deepEqual({ ...shortcutAction({ key: 'o', code: 'KeyO' }) }, { action: 'overhead' });
  assert.deepEqual({ ...shortcutAction({ key: 't', code: 'KeyT' }) }, { action: 'overhead' });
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

test('no inspection hold; teach the marking keys on the two halves and carry Rack 2 through the Extend tab', () => {
  assert.equal(step('inspect'), undefined);
  const keys = step('rack1-framework').how;
  assert.equal(keys, 'Open Overlays and choose Show Crop Candidates. Tab visits suggestions in this rack. With none showing, it visits marked Crop Trees. ' +
    'Shift+Tab goes back. C keeps a tree. Use 1–5 to tick rivals and Spacebar to add just those ticks.');
  assert.equal(step('walk-mark').overhead.how, keys, 'the second half repeats the same keys on the map');
  assert.deepEqual(LESSON.steps.filter(s => /Spacebar/.test(JSON.stringify(s))).map(s => s.id), ['rack1-framework', 'walk-mark']);
  assert.match(step('marks-above').how, /^Choose Overhead \(O\)\./, 'Overhead is taught before the player works alone');
  assert.doesNotMatch(JSON.stringify(LESSON), /Tab → C/, 'the old arrow sequence is gone');
  assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('standInspectionOpened')));
  // Rack 2 through Extend with Rack 1 as the sample, and by hand when there is no sample. The rack keys are named on the
  // comparison card and checked in the shortcuts guide and the key map.
  const rack2 = step('rack2-thinning');
  assert.equal(rack2.how, 'Extend Treatment uses your Rack 1 marks to suggest trees to keep and fell in Rack 2. ' +
    'On larger stands, this saves you marking each rack from scratch. Open the Extend tab. Use Rack 1 as the source and tick Rack 2 as the target. Check the preview, then choose Apply Marks & Stage Removals.');
  assert.equal(rack2.why, 'Look for crowns that already have room in Rack 2. You can leave their neighbours in place.');
  assert.match(rack2.whenNoSample.how, /add a rival where a crown needs more room/);
  assert.equal(LESSON.steps[LESSON.steps.indexOf(rack2) - 1].id, 'rack2-habitat');
  assert.equal(step('rack2-habitat').extendTreatment, undefined, 'the Habitat Tree card leaves Extend for the next one');
  assert.equal(rack2.extendTreatment, true);
  assert.match(step('rack-overview').how, /Use Q \/ E to switch racks\./);
  assert.match(new Map(SHORTCUTS).get('Q / E'), /previous \/ next rack/);
  assert.deepEqual({ ...shortcutAction({ key: 'q', code: 'KeyQ' }) }, { action: 'rack', delta: -1 });
  assert.deepEqual({ ...shortcutAction({ key: 'e', code: 'KeyE' }) }, { action: 'rack', delta: 1 });
});

test('Year 4 closes the stage with no History gate, and old completed stages stay complete', () => {
  assert.equal(LESSON.steps.at(-1), step('advance1'));
  assert.deepEqual(step('advance1').check.all.map(c => [c.id, c.params?.year]), [['woodlandIsStarter', undefined], ['yearAtLeast', 4]]);
  assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('historyOpened')));
  // As an earlier build stored them: finished before the solo, marks-above and Rack comparison cards existed.
  const added = ['solo-one', 'solo-two', 'marks-above', 'rack-overview'];
  const entry = { completed: true, activeStepId: null, baselines: {},
    completedStepIds: [...LESSON.steps.map(s => s.id).filter(id => !added.includes(id)), 'overlays', 'historyOpen', 'historyFinale'] };
  migrateLessonEntry(LESSON, entry);
  assert.equal(entry.completed, true);
  assert.equal(entry.activeStepId, null);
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
// Player copy sits in the prompt, how and why, the map alternative and the cards shown instead of the usual one.
const stepCopy = s => [s.prompt, s.note, s.how, s.why, s.overhead?.prompt, s.overhead?.how, s.afterWalk?.prompt, s.afterWalk?.how, s.whenNoSample?.how,
  ...Object.values(s.whenExtend || {}).map(card => card.how)];
const art = new Map(controls(LESSONS.flatMap(l => [l.intro, ...(l.steps || []).flatMap(stepCopy)]).filter(Boolean).join('\n'))
  .map(icon => [icon.attrs['data-tutorial-icon'], icon]));
// The exact set is pinned, so a lost or an extra control both fail. The four-stage course (2026-12-27) names the Overhead key O
// (2198d73bb) and the Rack tab (b1d900664). Its opening no longer teaches the wheel or the right-button orbit, so no lesson
// names those two; their badges are still drawn and are checked below.
const CONTROL_ICONS = Object.freeze(['1', '2', '3', '4', '5', 'a', 'advance-year', 'arrow-down', 'arrow-left', 'arrow-right',
  'arrow-up', 'c', 'd', 'e', 'extend-treatment', 'g', 'h', 'left-click', 'minus', 'o', 'overlays', 'plus', 'q', 'rack', 'retain-as-crop-tree',
  'right-click', 's', 'spacebar', 't', 'tab', 'w', 'work-plan']);
test('all lessons share 32 styled controls without treating ordinary letters and years as keys', () => {
  assert.equal(art.size, 32);
  assert.deepEqual([...art.keys()].sort(), [...CONTROL_ICONS]);
  for (const name of ['plus', 'minus', 'arrow-up', 'arrow-left', 'arrow-down', 'arrow-right']) assert.ok(art.has(name), name);
  assert.equal(controls('Class C • Year 1 • A crop • Rack 2 • 5 metres').length, 0);
  assert.equal(controls('Tab, Shift+Tab, W A S D, 1–5, Spacebar').length, 12);
  assert.deepEqual(controls('Shift and press 3, Enter or Space').map(icon => icon.attrs['data-tutorial-icon']), ['3', 'spacebar']);
  const unnamed = controls('Roll the scroll wheel, then use the right button to orbit.');
  assert.deepEqual(unnamed.map(icon => icon.attrs['data-tutorial-icon']), ['wheel', 'drag-orbit']);
  for (const icon of [...art.values(), ...unnamed]) {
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
