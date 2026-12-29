// 2D polish sweep (2026-12-20) item 1: the "Approve whole ... Work Plan" button names the real rack count.
// Runs under plain node with no packages: node tests/polish-sweep-20261220/approve-label.test.mjs
// Core's MultiApprove label always says "two-area"; the page's approvePlanLabel() (dom.js) keeps Scenario 1's two-rack text
// and rewrites only the rack phrase on one-rack and three-or-more-rack stands. The three call sites (approve button accessible name,
// busy text and the "Done:" announcement) must all use that one helper.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const multiUrl = new URL('../../src/Ui/multi/', import.meta.url);
const { state } = await import(new URL('store.js', multiUrl));
const { approvePlanLabel, label } = await import(new URL('dom.js', multiUrl));

// The exact Core string (src/Core/MultiArea/MultiAreaContracts.cs MultiAreaLabels.MultiApprove).
const CORE_APPROVE = 'Approve whole two-area Work Plan — 0 trees felled';
const SUFFIX = ' — 0 trees felled';

let passed = 0;
let failed = 0;
function check(name, body) {
  try {
    body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name + '\n  ' + String(error && error.message ? error.message : error).split('\n').join('\n  '));
  }
}

function standWith(racks) {
  state.labels = { MultiApprove: CORE_APPROVE };
  state.view = null;
  state.standOverview = { areas: Array.from({ length: racks }, (_, i) => ({ areaId: 'r' + (i + 1), label: 'Lane ' + (i + 1) })) };
}

check('AL-01 two-rack stand (Scenario 1, MA-1-MIXED) keeps the existing two-rack wording', () => {
  standWith(2);
  assert.equal(approvePlanLabel(), 'Approve whole two-rack Work Plan' + SUFFIX);
  assert.equal(approvePlanLabel(), label('MultiApprove'), 'two-rack text must be exactly what the page showed before');
});

check('AL-02 one-rack stand drops the rack count', () => {
  standWith(1);
  assert.equal(approvePlanLabel(), 'Approve whole Work Plan' + SUFFIX);
});

check('AL-03 three-rack stand says 3-rack', () => {
  standWith(3);
  assert.equal(approvePlanLabel(), 'Approve whole 3-rack Work Plan' + SUFFIX);
});

check('AL-04 five-rack stand says 5-rack', () => {
  standWith(5);
  assert.equal(approvePlanLabel(), 'Approve whole 5-rack Work Plan' + SUFFIX);
});

check('AL-05 rack count falls back to the live view when there is no stand overview', () => {
  standWith(0);
  state.standOverview = null;
  state.view = { areas: [{ areaId: 'a' }, { areaId: 'b' }, { areaId: 'c' }, { areaId: 'd' }] };
  assert.equal(approvePlanLabel(), 'Approve whole 4-rack Work Plan' + SUFFIX);
});

check('AL-06 no labels loaded yet gives empty text (as label() does), never a crash', () => {
  state.labels = null;
  state.standOverview = { areas: [{ areaId: 'r1' }, { areaId: 'r2' }, { areaId: 'r3' }] };
  assert.equal(approvePlanLabel(), '');
});

check('AL-07 player text never says areas / lanes / corridors', () => {
  for (const racks of [1, 2, 3, 7]) {
    standWith(racks);
    assert.doesNotMatch(approvePlanLabel(), /\b(areas?|lanes?|corridors?)\b/i);
  }
});

check('AL-08 approve button, busy text and announcement all use approvePlanLabel()', () => {
  const workPlan = readFileSync(new URL('panels/work-plan.js', multiUrl), 'utf8');
  const commands = readFileSync(new URL('commands.js', multiUrl), 'utf8');
  assert.match(workPlan, /approve\.setAttribute\('aria-label', approvePlanLabel\(\) \+ ' · ' \+ plural\(pendingCount, 'order', 'orders'\)\);/);
  assert.match(commands, /run\('api\/multi\/plan\/approve', \{ fence: currentFence\(\) \}, approvePlanLabel\(\),/);
  assert.match(commands, /announce\('Done: ' \+ approvePlanLabel\(\) \+ '\. Approved: '/);
  for (const [name, text] of [['work-plan.js', workPlan], ['commands.js', commands]]) {
    assert.doesNotMatch(text, /label\('MultiApprove'\)/, name + ' must not read MultiApprove directly');
  }
});

console.log(`approve-label: ${passed} passed, ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
