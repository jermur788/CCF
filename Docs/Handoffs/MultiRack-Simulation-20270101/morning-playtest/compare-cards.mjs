// Run from the repository root with Node 22. Read both snapshots from Git without switching the checkout.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = '1a52ffbe87f453e874cfee1b78fc167bbabaac1f';
const path = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
const source = (ref, file) => git('show', ref + ':' + path + file);
async function snapshot(ref) {
  const temp = mkdtempSync(join(tmpdir(), 'ccf-cards-'));
  try {
    const files = git('ls-tree', '-r', '--name-only', ref, path).trim().split('\n');
    for (const file of files.filter(f => f.endsWith('.js') && !f.includes('/vendor/'))) {
      const out = join(temp, file.slice(path.length));
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, git('show', ref + ':' + file));
    }
    const { lessonsOfScenario } = await import(pathToFileURL(join(temp, 'tutorial/curriculum.js')));
    const stages = lessonsOfScenario('scenario-1');
    assert.equal(stages.length, 4);
    for (const { stage, steps } of stages) console.log(ref, 'stage', stage, steps.length, steps.map(s => s.id).join(' '));
    // Include all nested overhead, after-walk, alternate, and completion cards.
    const cards = JSON.stringify(stages);
    console.log(ref, 'cards', stages.reduce((n, s) => n + s.steps.length, 0), 'SHA-256', createHash('sha256').update(cards).digest('hex'));
    return cards;
  } finally { rmSync(temp, { recursive: true }); }
}
assert.equal(await snapshot(base), await snapshot('HEAD'));
const lesson = 'tutorial/lessons/01-reading-releasing.js';
assert.equal(source(base, lesson), source('HEAD', lesson));
// Also compare conditional text assembled in the runner. Allow exactly the new cue with no text override.
const cue = `  if (step.id === 'inspect-young-trees' && state.mapMode !== 'tree') return { ...step,
    spotlight: 'return-to-trees' };
`;
const stepCard = ref => source(ref, 'tutorial/runner.js').match(/function stepCard\([\s\S]*?\n\}/)[0];
assert.equal(stepCard(base), stepCard('HEAD').replace(cue, ''));
console.log('PASS zero differences in Scenario 1 lessons and conditional card wording');
