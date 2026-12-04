// R2 mutation replay for the Scenario 1 Chapter 2 whole-woodland planting repair.
//
// Usage (from any directory; needs only Node 20+; writes ONLY under the OS temp dir, never into the repository):
//   node Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/r2/mutation-replay.mjs [repoRoot]
//
// For each mutation it copies the checked-out Tools/MultiRackSitkaP1Lab/src/Ui tree and the Chapter 2 test into a fresh temp
// directory, breaks exactly one part of the repair (each `from` text must occur exactly once or the script stops), runs
// tests/tutorial-planting/chapter2.test.mjs there and requires a NON-ZERO exit (the suite must catch the mutation). An
// unmutated control copy must exit 0. Exit status of this script: 0 only when the control passes and every mutant is caught.
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repo = resolve(process.argv[2] || process.cwd());
const lab = join(repo, 'Tools', 'MultiRackSitkaP1Lab');
const CHECKS = 'src/Ui/multi/tutorial/checks.js';
const RUNNER = 'src/Ui/multi/tutorial/runner.js';

const MUTANTS = [
  { id: 'M1-frame-planted-decides', file: CHECKS, why: 'the displayed racks decide again (the R1 defect)',
    from: "const evidence = snapshot ? snapshot.wholeWoodland : null;\n  if (!evidenceMatchesView(evidence, snapshot && snapshot.view)) return null;\n  return evidence.planted.filter(isLivingBroadleaf).map((juvenile) => juvenile.juvenileId);",
    to: "const frame = snapshot && snapshot.ecology && Array.isArray(snapshot.ecology.planted) ? snapshot.ecology.planted : null;\n  if (frame === null) return null;\n  return frame.filter(isLivingBroadleaf).map((juvenile) => juvenile.juvenileId);" },
  { id: 'M2-unread-baseline-is-empty', file: CHECKS, why: 'a baseline that was never read is treated as "no saplings before"',
    from: "if (baseline.sessionId !== snapshot.view.sessionId || !Array.isArray(baseline.plantedIds)) return false;",
    to: "if (baseline.sessionId !== snapshot.view.sessionId) return false;" },
  { id: 'M3-evidence-identity-ignored', file: CHECKS, why: 'evidence read at another work revision is accepted',
    from: "evidence.ecologicalYear === own.ecologicalYear && evidence.annualRevision === own.annualRevision &&\n    evidence.workRevision === own.workRevision;",
    to: "evidence.ecologicalYear === own.ecologicalYear && evidence.annualRevision === own.annualRevision;" },
  { id: 'M4-partial-racks-accepted', file: CHECKS, why: 'evidence from fewer racks than the stand has is accepted',
    from: "reads.length !== rackIds.length) return null;\n  let identity = null;",
    to: "reads.length === 0) return null;\n  let identity = null;" },
  { id: 'M5-runner-never-reads', file: RUNNER, why: 'the runner never fetches the whole-woodland evidence',
    from: "if (lessonNeedsWholeEvidence(lesson, entry, step)) ensureWholeEvidence(st.view);",
    to: "" },
  { id: 'M6-baseline-never-completed', file: RUNNER, why: 'a baseline taken before the read is never completed',
    from: "if (planted !== null) { pending.plantedIds = planted; dirty = true; }",
    to: "" },
  { id: 'M7-baseline-completed-at-any-revision', file: CHECKS, why: 'an unread baseline is completed from evidence of a later woodland state',
    from: "if (evidence.sessionId !== baseline.sessionId || evidence.workRevision !== baseline.workRevision ||\n      evidence.annualRevision !== baseline.annualRevision || evidence.ecologicalYear !== baseline.year) return null;",
    to: "if (evidence.sessionId !== baseline.sessionId) return null;" },
  { id: 'M8-open-order-lists-ignored', file: CHECKS, why: 'an open planting order no longer blocks completion',
    from: "if (ecology.pendingPlanting.length > 0 || ecology.approvedPlanting.length > 0) return false;",
    to: "" },
];

function freshCopy() {
  const root = mkdtempSync(join(tmpdir(), 'ch2-mutation-'));
  const dest = join(root, 'Tools', 'MultiRackSitkaP1Lab');
  mkdirSync(join(dest, 'tests', 'tutorial-planting'), { recursive: true });
  cpSync(join(lab, 'src', 'Ui'), join(dest, 'src', 'Ui'), { recursive: true });
  cpSync(join(lab, 'tests', 'tutorial-planting', 'chapter2.test.mjs'), join(dest, 'tests', 'tutorial-planting', 'chapter2.test.mjs'));
  return { root, dest };
}

function runSuite(dest) {
  const run = spawnSync(process.execPath, ['--no-warnings', 'tests/tutorial-planting/chapter2.test.mjs'], { cwd: dest, encoding: 'utf8', timeout: 120000 });
  const out = (run.stdout || '') + (run.stderr || '');
  const failedLines = out.split('\n').filter((line) => line.startsWith('not ok') || /AssertionError|Error:/.test(line)).slice(0, 3);
  return { status: run.status, failedLines };
}

let bad = 0;
const control = freshCopy();
const base = runSuite(control.dest);
console.log((base.status === 0 ? 'PASS' : 'FAIL') + ' control (no mutation) exit=' + base.status);
if (base.status !== 0) bad++;
rmSync(control.root, { recursive: true, force: true });

for (const mutant of MUTANTS) {
  const copy = freshCopy();
  const path = join(copy.dest, mutant.file);
  const text = readFileSync(path, 'utf8');
  const count = text.split(mutant.from).length - 1;
  if (count !== 1) { console.log('ERROR ' + mutant.id + ': mutation target occurs ' + count + ' times (expected 1)'); process.exit(2); }
  writeFileSync(path, text.replace(mutant.from, () => mutant.to));
  const result = runSuite(copy.dest);
  const caught = result.status !== 0;
  if (!caught) bad++;
  console.log((caught ? 'CAUGHT   ' : 'SURVIVED ') + mutant.id + ' (' + mutant.why + ') exit=' + result.status +
    (caught && result.failedLines.length > 0 ? '\n           ' + result.failedLines[0].trim() : ''));
  rmSync(copy.root, { recursive: true, force: true });
}

console.log(bad === 0 ? '\nALL MUTANTS CAUGHT, control green' : '\n' + bad + ' problem(s)');
process.exit(bad === 0 ? 0 : 1);
