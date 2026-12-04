// R3 mutation replay. Usage (from the repo root): node Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/r3/mutation-replay.mjs .
// For each mutant: copy src/Ui + the test into a fresh OS-temp dir (nothing under the repo is touched), break ONE property with an exact single-match replacement,
// run the suite, and require a non-zero exit. A control run (no mutation) must pass.
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const root = process.argv[2];
const lab = join(root, 'Tools', 'MultiRackSitkaP1Lab');
const CHECKS = 'src/Ui/multi/tutorial/checks.js';
const RUNNER = 'src/Ui/multi/tutorial/runner.js';

const mutants = [
  ['M1 any stored baseline is trusted', CHECKS,
    "  if (!baseline || typeof baseline !== 'object' || Array.isArray(baseline) || typeof baseline.sessionId !== 'string') return false;\n  if (!isCount(baseline.workRevision) || !isCount(baseline.annualRevision) || !isCount(baseline.year)) return false;",
    "  if (!baseline || typeof baseline !== 'object') return false;\n  return true;\n  if (!isCount(baseline.workRevision) || !isCount(baseline.annualRevision) || !isCount(baseline.year)) return false;"],
  ['M2 untrusted stored baselines are never restarted', RUNNER,
    'const untrusted = untrustedBaselineStep(lesson, entry, step, st.view.sessionId);', 'const untrusted = null;'],
  ['M3 the work-log path ignores the baseline work revision', CHECKS,
    '.filter((planting) => planting.workRevision > baseline.workRevision)', '.filter(() => true)'],
  ['M4 unknown pre-work saplings are read as an empty set', CHECKS,
    '  const executed = executedPlantingIds(snapshot, baseline);\n  return executed !== null && now.some((id) => executed.has(id));',
    '  return now.length > 0;'],
  ['M5 the evidence read sends the plan-state revision again', RUNNER,
    "'&sessionId=' + encodeURIComponent(view.sessionId) +\n    '&ecologicalYear='",
    "'&sessionId=' + encodeURIComponent(view.sessionId) + '&planStateRevision=' + encodeURIComponent(String(view.planStateRevision)) +\n    '&ecologicalYear='"],
  ['M6 replies at different plan-state revisions are rejected again', CHECKS,
    '    else if (JSON.stringify(identity) !== JSON.stringify(own)) return null;',
    '    else if (JSON.stringify(identity) !== JSON.stringify(own) || fence.planStateRevision !== reads[0].payload.fence.planStateRevision) return null;'],
  ['M7 the runner never reads the execution record', RUNNER,
    'if (usesWholeEvidence(step) && plantingLogWanted(snapshot, checkBase)) ensurePlantingLog(st.view, checkBase);', ''],
  ['M8 the retry pause schedules no render', RUNNER,
    '  window.setTimeout(queueRender, delay);\n}\n\nfunction noteReadSuccess', '  if (slot.failures <= EVIDENCE_RETRY_MS.length) window.setTimeout(queueRender, delay);\n}\n\nfunction noteReadSuccess'],
  ['M9 open planting orders are ignored', CHECKS,
    '  return ecology.pendingPlanting.length === 0 && ecology.approvedPlanting.length === 0;', '  return true;'],
  ['M10 a record from another session is accepted', CHECKS,
    'return Boolean(log) && Array.isArray(log.plantings) && Boolean(own) && log.sessionId === own.sessionId &&', 'return Boolean(log) && Array.isArray(log.plantings) && Boolean(own) &&'],
  ['M11 a record read at another work revision is accepted', CHECKS,
    '    log.toYear === own.ecologicalYear && log.workRevision === own.workRevision;', '    log.toYear === own.ecologicalYear;'],
  ['M12 a restart keeps the completion of the restarted steps', RUNNER,
    '  entry.completedStepIds = entry.completedStepIds.filter((id) => lesson.steps.findIndex((s) => s.id === id) < index);', ''],
  ['M13 Spot Clear rows count as planting', CHECKS,
    "        if (row.kind !== 'Plant') continue;", "        if (row.kind !== 'Plant' && row.kind !== 'SpotClear') continue;"],
  ['M14 the displayed racks decide again', CHECKS,
    '  const evidence = snapshot ? snapshot.wholeWoodland : null;\n  if (!evidenceMatchesView(evidence, snapshot && snapshot.view)) return null;\n  return evidence.planted.filter(isLivingBroadleaf).map((juvenile) => juvenile.juvenileId);',
    '  return (snapshot.ecology.planted || []).filter(isLivingBroadleaf).map((juvenile) => juvenile.juvenileId);'],
];

function run(dir) {
  const result = spawnSync(process.execPath, ['tests/tutorial-planting/chapter2.test.mjs'], { cwd: join(dir, 'Tools', 'MultiRackSitkaP1Lab'), encoding: 'utf8', timeout: 170000 });
  const out = (result.stdout || '') + (result.stderr || '');
  const lines = out.split('\n');
  const failed = lines.filter((line) => line.startsWith('not ok')).map((line) => line.slice(0, 110));
  // A static assertion that throws aborts the run: report which assertion, and never count a syntax/import error as a catch.
  const thrown = lines.find((line) => /^(AssertionError|SyntaxError|ReferenceError|TypeError|Error)/.test(line.trim()) || /ERR_ASSERTION/.test(line));
  const detail = lines.find((line) => /^\s*(actual|expected|message)|AssertionError/.test(line));
  if (failed.length === 0 && thrown) failed.push((thrown.trim() + ' | ' + (lines[lines.indexOf(thrown) + 1] || '').trim()).slice(0, 150));
  const brokenMutant = /SyntaxError|ReferenceError|Cannot find|ERR_MODULE_NOT_FOUND|is not defined|is not a function/.test(out) && !/AssertionError/.test(out);
  return { code: result.status, failed, brokenMutant, tail: out.split('\n').filter((l) => /assertions PASS/.test(l)).join('') };
}

function fresh() {
  const dir = mkdtempSync(join(tmpdir(), 'r3mut-'));
  mkdirSync(join(dir, 'Tools', 'MultiRackSitkaP1Lab', 'tests', 'tutorial-planting'), { recursive: true });
  cpSync(join(lab, 'src', 'Ui'), join(dir, 'Tools', 'MultiRackSitkaP1Lab', 'src', 'Ui'), { recursive: true });
  cpSync(join(lab, 'tests', 'tutorial-planting', 'chapter2.test.mjs'), join(dir, 'Tools', 'MultiRackSitkaP1Lab', 'tests', 'tutorial-planting', 'chapter2.test.mjs'));
  return dir;
}

const control = fresh();
const base = run(control);
console.log((base.code === 0 ? 'PASS control' : 'FAIL control') + ' — ' + base.tail);
rmSync(control, { recursive: true, force: true });
let survived = 0;
for (const [name, file, from, to] of mutants) {
  const dir = fresh();
  const path = join(dir, 'Tools', 'MultiRackSitkaP1Lab', file);
  const text = readFileSync(path, 'utf8');
  const count = text.split(from).length - 1;
  if (count !== 1) { console.log('SKIP ' + name + ' — pattern matched ' + count + ' times (fix the mutant)'); survived++; rmSync(dir, { recursive: true, force: true }); continue; }
  writeFileSync(path, text.replace(from, () => to));
  const result = run(dir);
  if (result.code === 0) { console.log('SURVIVED ' + name); survived++; }
  else if (result.brokenMutant) { console.log('BROKEN   ' + name + ' — the mutant itself does not run; not a valid catch'); survived++; }
  else console.log('CAUGHT   ' + name + '  ← ' + (result.failed[0] || 'exit ' + result.code + ' (no assertion text)'));
  rmSync(dir, { recursive: true, force: true });
}
console.log(survived === 0 && base.code === 0 ? '\nALL ' + mutants.length + ' MUTANTS CAUGHT, control green' : '\n' + survived + ' PROBLEM(S)');
process.exit(survived === 0 && base.code === 0 ? 0 : 1);
