#!/usr/bin/env node
/**
 * Apply the Part 2 registrations listed in integration-staging.json to a DISPOSABLE copy of a lab
 * checkout (repair cycle 7). It exists only to prove that the manifest is complete: after it runs,
 * verify-staging.mjs --candidate <copy> must report INTEGRATED and the live module-graph gate must
 * pass on the copy. It is not the Part 2 implementation: the C# it writes is never compiled, and it
 * refuses to touch anything outside the system temp directory.
 *
 * Usage: node simulate-part2.mjs <lab-root-copy under the temp dir> [--part1 <lab root to copy map/maplibre from>]
 */

import { cpSync, existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAB_ROOT, MANIFEST_PATH } from './verify-staging.mjs';

export function simulatePart2(copyLab, { part1Lab = LAB_ROOT, manifestPath = MANIFEST_PATH } = {}) {
  const root = realpathSync(resolve(copyLab));
  if (!root.startsWith(realpathSync(tmpdir()) + sep)) throw new Error(`refusing to modify ${root}: not under ${tmpdir()}`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const ui = join(root, 'src/Ui');
  const edit = (rel, fn) => {
    const p = join(ui, rel);
    const before = readFileSync(p, 'utf8');
    const after = fn(before);
    if (after === before) throw new Error(`simulation edit changed nothing in ${rel}`);
    writeFileSync(p, after);
  };
  // 1. Part 1 files, exactly as on the Part 1 branch.
  const dest = join(ui, 'multi/map/maplibre');
  if (existsSync(dest)) rmSync(dest, { recursive: true });
  cpSync(join(part1Lab, 'src/Ui/multi/map/maplibre'), dest, { recursive: true });
  // 2. Module routes (gate-visible) and static assets with their content types.
  const moduleLines = manifest.modules.map((m) => `        ("${m.route}", MultiEmbeddedAsset("${m.embeddedResource.logicalName}")),\n`).join('');
  const assetLines = manifest.staticAssets.map((a) => `        routes.Add("${a.route}", new("GET", context => WriteAssetAsync(context, MultiEmbeddedAsset("${a.embeddedResource.logicalName}"), "${a.contentType}"))); // simulation\n`).join('');
  edit('MultiRoutes.cs', (s) => s
    .replace('        ("multi/store.js",', moduleLines + '        ("multi/store.js",')
    .replace('        routes.Add("api/multi/view",', assetLines + '        routes.Add("api/multi/view",'));
  // 3. Embedded resources.
  const resLines = [...manifest.modules, ...manifest.staticAssets]
    .map((x) => `    <EmbeddedResource Include="${x.embeddedResource.include}" LogicalName="${x.embeddedResource.logicalName}" />\n`).join('');
  edit('SitkaP1.Ui.csproj', (s) => s.replace('    <EmbeddedResource Include="multi/store.js"', resLines + '    <EmbeddedResource Include="multi/store.js"'));
  // 4. The one static import edge, appended to main.js's top import block.
  edit('multi/main.js', (s) => {
    const lines = s.split('\n');
    const last = lines.reduce((k, l, i) => (l.startsWith('import ') ? i : k), -1);
    lines.splice(last + 1, 0, manifest.requiredImportEdge.statement);
    return lines.join('\n');
  });
  // 5. The adapter stylesheet and the CSP image sources.
  edit('multi/multi.html', (s) => s.replace('<link rel="stylesheet" href="multi.css">', '<link rel="stylesheet" href="multi.css">\n<link rel="stylesheet" href="multi/map/maplibre/adapter.css">'));
  edit('PlayerApi.cs', (s) => s.replace("img-src data:;", "img-src data: blob: 'self';"));
  return root;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--part1');
  const part1Lab = i >= 0 ? resolve(args[i + 1]) : LAB_ROOT;
  const target = args.find((a, k) => !a.startsWith('--') && args[k - 1] !== '--part1');
  if (!target) { console.error('USAGE: simulate-part2.mjs <lab-root-copy under the temp dir> [--part1 <lab root>]'); process.exit(64); }
  console.log('SIMULATED PART 2 applied to ' + simulatePart2(target, { part1Lab }));
}
