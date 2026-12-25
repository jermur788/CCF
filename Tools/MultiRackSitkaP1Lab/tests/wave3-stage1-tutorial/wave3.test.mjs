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
// Stage 1 cards (S1 test cleanup, 2026-12-22). The approved Stage 1 flow has no separate camera card any more: e1c8f8ccd
// ("Guide the first six Stage 1 decisions", APPROVED in review/multi-2d-s1-ui-tutorial-forms-encyclopedia-20261221) removed
// camera, observe, trees, competitors, walk-review and prune, and the Wave 1 commits 7ae5b06a1 and f2e6fe157 (APPROVED in
// review/multi-2d-s1-tutorial-loop-and-clarity-20261222) set today's card order and copy. The T key's camera behaviour now
// lives in the shortcuts guide and the key map.
// Sub-Job 2B (2026-12-25, owner playtest): the old optional History card between advance1 and growthResponse is gone, so the
// order is now pinned exactly. Two navigation cards open the stage and Rack 2's Habitat Tree has its own card.
// Playtest R3 (2026-12-23): the Overhead scan of Rack 1 after the second 3D walk ('overhead-scan') comes before draft-review.
const CARDS = Object.freeze(['look-around', 'overhead-view', 'stand-metrics', 'check-marks', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark',
  'overhead-scan', 'draft-review', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'rack2-walk', 'advance1', 'growthResponse']);
test('Stage 1 cards in order, merged Rack 1 guidance and separate Habitat explanation', () => {
  const ids = LESSON.steps.map(s => s.id);
  assert.deepEqual(ids, CARDS);
  assert.equal(new Set(ids).size, ids.length, 'card ids are unique');
  // Track B 2026-12-23 (owner): player prompts point at the highlighted example tree instead of printing its raw tree ID.
  assert.equal(step('crop').note, 'A Crop Tree is one you keep to grow for timber. Click the highlighted tree in Rack 1. In the Tree tab on the right, read its diameter, stem form and crown. Choose Retain as Crop Tree.');
  // Playtest R3 (2026-12-23): the Crop Tree "why" names the forester's three signs and frames the choice as judgement.
  assert.equal(step('crop').why, 'Foresters often look for three signs in a Crop Tree: a straight stem, a place among the tallest trees around it (dominant height) and a full, balanced crown. A straight trunk can yield long logs. Giving a strong crown room helps the trunk grow thicker.\n\nThere is rarely one right tree. Weigh these signs against each other: choosing is a forester’s judgement.');
  assert.doesNotMatch(step('crop').note, /Habitat/);
  assert.doesNotMatch(step('crop').note, /Overlays|Candidates/, 'the opening Crop card leaves the candidate overlays off');
  assert.ok(step('rack1-framework').how.includes('Open Overlays and turn on Show Crop Candidates:'), 'the merged Rack 1 card opens Crop Candidates');
  // Track B 2026-12-23 (owner): the 2D Habitat card teaches what the map shows (the light green candidate ring, crown room) and
  // what it cannot (bark, branches, holes), with no eye-level cue and no raw tree ID in the note.
  assert.equal(step('habitat').note, 'A Habitat Tree is kept for wildlife, not for timber. Open Overlays and turn on Show Habitat Candidates. One tree in Rack 1 gets a dashed green ring: the simulator suggests it as a Habitat Tree. Click it, then choose Designate as Habitat Tree or press H. Its dashed ring then turns into an unbroken double ring.\n\nFrom above you can’t see bark, branches or holes in the trunk. The Woodland Map is good at something else: it shows where each tree stands and how much room its crown has. You will look at trees up close on a 3D walk.');
  assert.doesNotMatch(step('habitat').note + step('rack1-framework').note + step('rack1-framework').how, /thick side branches|R1-99/);
  assert.ok(LESSON.steps.every(s => s.id !== 'camera'), 'no separate camera card');
  assert.match(new Map(SHORTCUTS).get('T'), /straight down at the selected tree.*nothing selected.*whole stand/);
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

test('no inspection hold; teach fast marking once in Overhead and carry Rack 2 through the Extend tab', () => {
  assert.equal(step('inspect'), undefined);
  const rest = LESSON.steps.slice(LESSON.steps.indexOf(step('habitat')) + 1);
  assert.equal(rest[0].id, 'rack1-framework');
  // Wave 1 7ae5b06a1 (APPROVED): the merged Rack 1 card sends the player to Overhead in its how text, not with T.
  assert.match(rest[0].how, /^Choose Overhead to see the strip\. Open Overlays and turn on Show Crop Candidates: [^.]+\. Click a candidate or press Tab/);
  assert.equal(rest[0].fastRhythm.rows.length, 4);
  assert.doesNotMatch(JSON.stringify(LESSON), /Tab → C/, 'the old arrow sequence is gone');
  assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('standInspectionOpened')));
  // Rack 2 through Extend Treatment with Rack 1 as the sample (note 7ae5b06a1, how e1c8f8ccd, both APPROVED). The by-hand
  // route no longer names Q or E, so the rack keys are checked in the shortcuts guide and the key map instead.
  const rack2 = step('rack2-thinning');
  // Sub-Job 2B (2026-12-25): this card teaches only Extend; Rack 2's Habitat Tree is the card before it.
  assert.match(rack2.note, /^Open Extend Treatment\. It uses your Rack 1 marks as a sample and suggests a matching thinning for Rack 2/);
  assert.match(rack2.note, /Nothing is cut yet\.$/);
  assert.match(rack2.how, /mark Rack 2 by hand/);
  assert.equal(LESSON.steps[LESSON.steps.indexOf(rack2) - 1].id, 'rack2-habitat');
  assert.equal(step('rack2-habitat').extendTreatment, undefined, 'the Habitat Tree card leaves Extend for the next one');
  assert.equal(rack2.showMe.pane, 'extend');
  assert.equal(rack2.extendTreatment, true);
  assert.match(new Map(SHORTCUTS).get('Q / E'), /previous \/ next rack/);
  assert.deepEqual({ ...shortcutAction({ key: 'q', code: 'KeyQ' }) }, { action: 'rack', delta: -1 });
  assert.deepEqual({ ...shortcutAction({ key: 'e', code: 'KeyE' }) }, { action: 'rack', delta: 1 });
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
// longer names, + 6 = 32). e1c8f8ccd (APPROVED, see the card test above) removed the camera card, the only copy that named T,
// left-click and drag-orbit, so 32 - 3 = 29. Extend Treatment is named again by the current Stage 1 copy. The exact set is
// pinned, so a lost or an extra control both fail.
const CONTROL_ICONS = Object.freeze(['1', '2', '3', '4', '5', 'a', 'advance-year', 'arrow-down', 'arrow-left', 'arrow-right',
  'arrow-up', 'c', 'd', 'drag-orbit', 'e', 'extend-treatment', 'g', 'h', 'left-click', 'minus', 'overlays', 'plus', 'q', 'retain-as-crop-tree',
  'right-click', 's', 'spacebar', 't', 'tab', 'w', 'wheel', 'work-plan']);
// Playtest R3 (2026-12-23): the Overhead scan step names its key, T (30 controls).
// Sub-Job 2B (2026-12-25): the look-around card names the left button and the right-button orbit again (32 controls).
test('all lessons share 32 styled controls without treating ordinary letters and years as keys', () => {
  assert.equal(art.size, 32);
  assert.deepEqual([...art.keys()].sort(), [...CONTROL_ICONS]);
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
