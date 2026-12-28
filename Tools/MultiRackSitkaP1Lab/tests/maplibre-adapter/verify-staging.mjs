#!/usr/bin/env node
/**
 * Integration staging verifier for PM7 Part 1 (repair cycle 7). Node built-ins only.
 *
 * Part 1 adds .js modules under src/Ui/multi/map/maplibre/. The live /multi module-graph gate
 * (build/2d-gate/module-graph.mjs, mirrored here, never imported or edited) requires every .js module
 * under src/Ui/multi/ to be gate-shaped AND registered (route, embedded resource) AND reachable from
 * main.js. The registrations and the import edge are Part 2 files outside the Part 1 fence, so this
 * script checks the two halves separately:
 *
 *   1. Part 1 shape (always; any problem is a FAIL, exit 1):
 *      - every .js module under map/maplibre/ obeys the gate's per-module rules (LF only, no BOM, no
 *        dynamic import, no re-export, static single-line top-of-file named imports with ./ or ../ .js
 *        specifiers that stay inside src/Ui/multi/ and exist), plus no "import(" anywhere in the raw text;
 *      - specs/multi-2d-maplibre-adapter-v1/integration-staging.json lists every such module exactly once,
 *        with the exact route key, EmbeddedResource Include and LogicalName the gate derives;
 *      - every module is reachable from the Part 1 entry (adapter.js) by static imports, acyclic;
 *      - every listed static asset exists, and the loader keeps its one static import and no eval/import().
 *   2. Part 2 registrations (checked against the shell files of a checkout):
 *      - branch mode (default; this checkout): each missing registration is reported PENDING and the
 *        script still exits 0, but prints "DIRECT MERGE NOT AUTHORISED" with the exact pending list;
 *        --require-integrated turns PENDING into FAIL;
 *      - candidate mode (--candidate <checkout>): every registration must be present (FAIL otherwise).
 *
 * Usage: node verify-staging.mjs [--candidate <repo-or-lab-root>] [--require-integrated] [--json <out>]
 *        [--manifest <path>] [--modules <src/Ui/multi dir for the Part 1 scan>]
 * Exit: 0 = Part 1 shape OK (and, in candidate mode or with --require-integrated, fully integrated);
 *       1 = a FAIL; 64 = usage error.
 */

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const LAB_ROOT = resolve(HERE, '../..');
export const REPO_ROOT = resolve(LAB_ROOT, '../..');
export const MANIFEST_PATH = process.env.CCF_MAPLIBRE_MANIFEST || join(REPO_ROOT, 'specs/multi-2d-maplibre-adapter-v1/integration-staging.json');
const PART1_DIR = 'map/maplibre';

/** Same comment/string stripper as module-graph.mjs at 135b8561 (so dynamic import / re-export are judged alike). */
export function stripCommentsAndStrings(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let str = null;
  while (i < n) {
    const c = src[i];
    const nxt = i + 1 < n ? src[i + 1] : '';
    if (str) {
      if (c === '\\') { out += '  '; i += 2; }
      else if (c === str) { out += ' '; str = null; i += 1; }
      else { out += c === '\n' ? '\n' : ' '; i += 1; }
    } else if (c === '/' && nxt === '/') {
      while (i < n && src[i] !== '\n') { out += ' '; i += 1; }
    } else if (c === '/' && nxt === '*') {
      out += '  '; i += 2;
      while (i < n - 1 && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i += 1; }
      out += '  '; i += 2;
    } else if (c === "'" || c === '"' || c === '`') {
      str = c; out += ' '; i += 1;
    } else {
      out += c; i += 1;
    }
  }
  return out;
}

function listJs(dir, base = dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listJs(full, base));
    else if (name.endsWith('.js')) out.push(relative(base, full).replace(/\\/g, '/'));
  }
  return out;
}

const IMPORT_RE = /^import\s+\{[^}]+\}\s+from\s+'([^']+)';$/;
const ANY_IMPORT_RE = /^\s*import\b/;

/**
 * The gate's per-module rules for one file (path relative to the src/Ui/multi root).
 * Returns { problems: string[], deps: string[] } (deps resolved relative to the multi root).
 */
export function scanModule(multiRoot, mod) {
  const problems = [];
  const deps = [];
  const raw = readFileSync(join(multiRoot, mod));
  if (raw.length >= 3 && raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) problems.push(`${mod}: UTF-8 BOM forbidden`);
  if (raw.includes(0x0d)) problems.push(`${mod}: CR byte forbidden`);
  const text = raw.toString('utf8');
  const stripped = stripCommentsAndStrings(text);
  if (/\bimport\s*\(/.test(stripped)) problems.push(`${mod}: dynamic import() is forbidden`);
  else if (/\bimport\s*\(/.test(text)) problems.push(`${mod}: the text "import(" appears in a comment or string (Part 1 keeps none, so a source-text scan can never match)`);
  if (/\bexport\s+(?:\*|\{[^}]*\})\s+from\b/.test(stripped)) problems.push(`${mod}: re-export is forbidden`);
  const lines = text.split('\n');
  let inHeader = true;
  let inBlock = false;
  for (let idx = 0; idx < lines.length; idx++) {
    const ln = lines[idx];
    const t = ln.trim();
    if (inBlock) { if (t.includes('*/')) inBlock = false; continue; }
    if (t === '' || t.startsWith('//')) continue;
    if (t.startsWith('/*')) { if (!t.includes('*/')) inBlock = true; continue; }
    if (!ANY_IMPORT_RE.test(ln)) { inHeader = false; continue; }
    if (!inHeader) { problems.push(`${mod}:${idx + 1}: import declaration must be at top of file`); continue; }
    const m = IMPORT_RE.exec(ln);
    if (!m) { problems.push(`${mod}:${idx + 1}: import must be a single-line static named import using a single-quoted relative specifier: ${ln}`); continue; }
    const spec = m[1];
    if (!(spec.startsWith('./') || spec.startsWith('../')) || !spec.endsWith('.js')) {
      problems.push(`${mod}:${idx + 1}: forbidden specifier ${spec} (must start with ./ or ../ and end with .js)`);
      continue;
    }
    const modDir = posix.dirname(mod);
    const resolved = posix.normalize(modDir === '.' ? spec : posix.join(modDir, spec));
    if (resolved.startsWith('..') || resolved.startsWith('/')) { problems.push(`${mod}:${idx + 1}: specifier ${spec} escapes src/Ui/multi/ (${resolved})`); continue; }
    if (!existsSync(join(multiRoot, resolved))) { problems.push(`${mod}:${idx + 1}: imported target does not exist: ${resolved}`); continue; }
    deps.push(resolved);
  }
  return { problems, deps };
}

/** Static-import reachability + cycle check from `entry` over `edges` (Map mod -> deps). */
function reach(edges, entry) {
  const color = new Map();
  const cycles = [];
  const visit = (u, stack) => {
    color.set(u, 1);
    for (const v of edges.get(u) || []) {
      if (color.get(v) === 1) cycles.push(stack.slice(stack.indexOf(v)).concat(v).join(' -> '));
      else if (!color.get(v)) visit(v, stack.concat(v));
    }
    color.set(u, 2);
  };
  if (edges.has(entry)) visit(entry, [entry]);
  return { reached: new Set([...color.keys()]), cycles };
}

function cspDirectives(playerApiText) {
  const m = /PagePolicy\s*=\s*((?:"(?:[^"\\]|\\.)*"\s*\+?\s*)+);/.exec(playerApiText);
  if (!m) return null;
  const policy = [...m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => x[1]).join('');
  const dirs = {};
  for (const part of policy.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) dirs[name] = values;
  }
  return { policy, dirs };
}

/** Resolve a checkout argument (repo root or lab root) to the lab root. */
export function labRootOf(path) {
  const p = resolve(path);
  if (existsSync(join(p, 'src/Ui/multi'))) return p;
  if (existsSync(join(p, 'Tools/MultiRackSitkaP1Lab/src/Ui/multi'))) return join(p, 'Tools/MultiRackSitkaP1Lab');
  return null;
}

/**
 * Run every check. Options: { manifestPath, multiRoot (Part 1 scan), candidateLab, requireIntegrated }.
 * Returns { ok, part1: {...}, integration: {...}, problems, pending, mode }.
 */
export function runStaging({ manifestPath = MANIFEST_PATH, multiRoot = join(LAB_ROOT, 'src/Ui/multi'), candidateLab = null, requireIntegrated = false } = {}) {
  const problems = [];
  const notes = [];
  // ---- 1. Part 1 shape ------------------------------------------------------------------------
  let manifest = null;
  try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch (err) { problems.push(`manifest unreadable: ${err.message}`); }
  const modules = listJs(join(multiRoot, PART1_DIR)).map((f) => PART1_DIR + '/' + f);
  if (modules.length === 0) problems.push(`no .js modules found under ${join(multiRoot, PART1_DIR)}`);
  const edges = new Map();
  for (const mod of modules) {
    const { problems: p, deps } = scanModule(multiRoot, mod);
    problems.push(...p);
    edges.set(mod, deps);
  }
  const listed = manifest && Array.isArray(manifest.modules) ? manifest.modules : [];
  if (manifest) {
    if (manifest.mergeStatus !== 'DO NOT MERGE PART 1 ALONE') problems.push('manifest mergeStatus must be exactly "DO NOT MERGE PART 1 ALONE"');
    const counts = new Map();
    for (const e of listed) counts.set(e.file, (counts.get(e.file) || 0) + 1);
    for (const [file, n] of counts) if (n > 1) problems.push(`manifest lists ${file} ${n} times (must be exactly once)`);
    for (const mod of modules) if (!counts.has(mod)) problems.push(`manifest does not list module ${mod}`);
    for (const e of listed) {
      if (!modules.includes(e.file)) problems.push(`manifest lists ${e.file}, which is not a .js module under ${PART1_DIR}/`);
      const route = 'multi/' + e.file;
      if (e.route !== route) problems.push(`manifest route for ${e.file} is ${e.route}, gate requires ${route}`);
      if (!e.embeddedResource || e.embeddedResource.include !== route) problems.push(`manifest EmbeddedResource Include for ${e.file} must be ${route}`);
      const logical = 'SitkaP1.Ui.' + route.replace(/\//g, '.');
      if (!e.embeddedResource || e.embeddedResource.logicalName !== logical) problems.push(`manifest LogicalName for ${e.file} must be ${logical}`);
    }
    const edge = manifest.requiredImportEdge || {};
    if (edge.from !== 'main.js' || edge.to !== manifest.partOneEntry || edge.statement !== "import { createMapLibreAdapter } from './map/maplibre/adapter.js';") {
      problems.push('manifest requiredImportEdge must be main.js -> map/maplibre/adapter.js with the exact single-line statement');
    } else if (!IMPORT_RE.test(edge.statement)) {
      problems.push('manifest requiredImportEdge statement is not gate-shaped');
    }
    for (const a of manifest.staticAssets || []) {
      if (!existsSync(join(multiRoot, a.file))) problems.push(`static asset ${a.file} does not exist`);
      if (a.route !== 'multi/' + a.file || !a.embeddedResource || a.embeddedResource.include !== a.route
        || a.embeddedResource.logicalName !== 'SitkaP1.Ui.' + a.route.replace(/\//g, '.')) problems.push(`static asset ${a.file} has an inexact route/resource`);
    }
    const entry = manifest.partOneEntry;
    const { reached, cycles } = reach(edges, entry);
    for (const c of cycles) problems.push(`cycle in the Part 1 module graph: ${c}`);
    for (const mod of modules) if (!reached.has(mod)) problems.push(`module ${mod} is not reachable from the Part 1 entry ${entry}`);
    for (const [mod, deps] of edges) {
      for (const d of deps) if (!d.startsWith(PART1_DIR + '/')) notes.push(`${mod} imports shell module ${d} (it must already be routed in the shell)`);
    }
  }
  const loaderPath = join(multiRoot, PART1_DIR, 'vendor/maplibre-gl-6.20.0/maplibre-gl-loader.mjs');
  if (existsSync(loaderPath)) {
    const loader = readFileSync(loaderPath, 'utf8');
    const imports = [...loader.matchAll(/^\s*import\b.*$/gm)].map((m) => m[0].trim());
    if (JSON.stringify(imports) !== JSON.stringify(["import * as maplibregl from './maplibre-gl.mjs';"])) problems.push(`loader must have exactly one static import of ./maplibre-gl.mjs (found ${JSON.stringify(imports)})`);
    if (/\bimport\s*\(|\beval\s*\(|new\s+Function\b/.test(loader)) problems.push('loader contains import(, eval( or new Function');
  } else {
    problems.push('vendor/maplibre-gl-6.20.0/maplibre-gl-loader.mjs is missing');
  }
  const part1Ok = problems.length === 0;

  // ---- 2. Part 2 registrations ----------------------------------------------------------------
  const mode = candidateLab ? 'candidate' : 'branch';
  const lab = candidateLab || LAB_ROOT;
  const items = [];
  const add = (kind, what, present, detail = '') => items.push({ kind, what, present, detail });
  if (manifest) {
    const read = (rel) => { const p = join(lab, rel); return existsSync(p) ? readFileSync(p, 'utf8') : ''; };
    const routesText = read('src/Ui/MultiRoutes.cs');
    const csprojText = read('src/Ui/SitkaP1.Ui.csproj');
    const routes = new Set([...routesText.matchAll(/"(multi\/[a-zA-Z0-9_./-]+\.js)"/g)].map((m) => m[1]));
    const resources = new Map();
    for (const m of csprojText.matchAll(/<EmbeddedResource\s+Include="(multi\/[^"]+)"\s+LogicalName="([^"]+)"\s*\/>/g)) resources.set(m[1], m[2]);
    for (const e of listed) {
      add('route', `MultiRoutes.cs route "${e.route}"`, routes.has(e.route));
      const ln = resources.get(e.embeddedResource.include);
      add('resource', `SitkaP1.Ui.csproj <EmbeddedResource Include="${e.embeddedResource.include}" LogicalName="${e.embeddedResource.logicalName}" />`,
        ln === e.embeddedResource.logicalName, ln && ln !== e.embeddedResource.logicalName ? `LogicalName is ${ln}` : '');
    }
    for (const a of manifest.staticAssets || []) {
      add('asset-route', `MultiRoutes.cs serves "${a.route}" as ${a.contentType}`, routesText.includes(`"${a.route}"`));
      add('asset-resource', `SitkaP1.Ui.csproj <EmbeddedResource Include="${a.embeddedResource.include}" LogicalName="${a.embeddedResource.logicalName}" />`,
        resources.get(a.embeddedResource.include) === a.embeddedResource.logicalName);
    }
    // Import edge: the candidate's whole module graph, parsed with the gate's import rule, must reach every Part 1 module from main.js.
    const candMulti = join(lab, 'src/Ui/multi');
    const candEdges = new Map();
    for (const mod of listJs(candMulti)) candEdges.set(mod, scanModule(candMulti, mod).deps);
    const { reached } = reach(candEdges, 'main.js');
    const mainText = read('src/Ui/multi/main.js');
    const exactEdge = mainText.split('\n').includes(manifest.requiredImportEdge.statement);
    const unreachable = listed.map((e) => e.file).filter((f) => !reached.has(f));
    add('import-edge', `static import edge main.js -> ${manifest.partOneEntry} (${manifest.requiredImportEdge.statement})`, unreachable.length === 0,
      unreachable.length ? `unreachable from main.js: ${unreachable.join(', ')}${exactEdge ? '' : '; main.js has no such import line'}` : (exactEdge ? 'exact line in main.js' : 'reached through another module'));
    const html = read('src/Ui/multi/multi.html');
    add('stylesheet', 'multi.html <link rel="stylesheet" href="multi/map/maplibre/adapter.css">', /<link\s+rel="stylesheet"\s+href="multi\/map\/maplibre\/adapter\.css">/.test(html));
    const csp = cspDirectives(read('src/Ui/PlayerApi.cs'));
    for (const [name, wanted] of Object.entries(manifest.csp.required)) {
      const have = csp ? (csp.dirs[name] || (name === 'worker-src' ? csp.dirs['script-src'] : null)) : null;
      const missing = have ? wanted.filter((v) => !have.includes(v)) : wanted;
      add('csp', `PlayerApi.cs PagePolicy ${name} includes ${wanted.join(' ')}`, missing.length === 0, missing.length ? `missing ${missing.join(' ')}${csp ? ` (have "${name} ${(have || []).join(' ')}")` : ' (PagePolicy not found)'}` : '');
    }
    if (csp && /'unsafe-inline'|'unsafe-eval'|'wasm-unsafe-eval'/.test(csp.policy)) add('csp', 'PlayerApi.cs PagePolicy has no unsafe-* source', false, csp.policy);
  }
  const pending = items.filter((x) => !x.present);
  const integrated = manifest !== null && pending.length === 0;
  const integrationRequired = mode === 'candidate' || requireIntegrated;
  if (integrationRequired && !integrated) for (const x of pending) problems.push(`not integrated: ${x.what}${x.detail ? ' - ' + x.detail : ''}`);
  return { ok: problems.length === 0, mode, part1Ok, integrated, integrationRequired, problems, notes, items, pending, modules,
    manifestModules: listed.map((e) => e.file), labChecked: lab };
}

function main() {
  const args = process.argv.slice(2);
  const opts = {};
  let jsonOut = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--candidate') {
      const lab = labRootOf(args[++i] || '');
      if (!lab) { console.error('USAGE ERROR: --candidate must be a repo root or Tools/MultiRackSitkaP1Lab root'); process.exit(64); }
      opts.candidateLab = lab;
    } else if (a === '--require-integrated') opts.requireIntegrated = true;
    else if (a === '--json') jsonOut = resolve(args[++i]);
    else if (a === '--manifest') opts.manifestPath = resolve(args[++i]);
    else if (a === '--modules') opts.multiRoot = resolve(args[++i]);
    else { console.error(`USAGE ERROR: unknown option ${a}`); process.exit(64); }
  }
  const r = runStaging(opts);
  console.log(`STAGING mode=${r.mode} checkout=${r.labChecked}`);
  console.log(`${r.part1Ok ? 'PASS' : 'FAIL'} [part1] ${r.modules.length} .js modules under map/maplibre gate-shaped; manifest lists ${r.manifestModules.length} (each exactly once: ${r.part1Ok})`);
  for (const n of r.notes) console.log('NOTE ' + n);
  for (const x of r.items) console.log(`${x.present ? 'PRESENT' : r.integrationRequired ? 'FAIL   ' : 'PENDING'} [${x.kind}] ${x.what}${x.detail ? ' - ' + x.detail : ''}`);
  for (const p of r.problems) console.log('FAIL ' + p);
  if (!r.integrated) {
    console.log(`DIRECT MERGE NOT AUTHORISED: ${r.pending.length} Part 2 registration(s) pending (see PENDING lines). Part 1 is not mergeable alone; combine it with the Part 2 registrations or obtain an integrator-approved waiver.`);
  }
  console.log(`STAGING_SUMMARY: part1=${r.part1Ok ? 'PASS' : 'FAIL'}, integration=${r.integrated ? 'INTEGRATED' : r.integrationRequired ? 'FAIL' : 'PENDING (Part 2)'}, pending=${r.pending.length}, problems=${r.problems.length}`);
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(r, null, 2) + '\n');
  process.exit(r.ok ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
