#!/usr/bin/env node
// Static contract for the three-page opening introduction (plain Node, no packages).
// Reads the page, stylesheet, module, routes and project file and checks what the page policy and the packet require.
// Prints one line per assertion and INTRO-CONTRACT-SUMMARY checks=<n> failed=<n>; exits non-zero on any failure.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const labRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ui = join(labRoot, 'src/Ui');
const text = (path) => readFileSync(join(ui, path), 'utf8');

const html = text('multi/multi.html');
const css = text('multi/intro/intro.css');
const js = text('multi/intro/intro.js');
const mainJs = text('multi/main.js');
const runnerJs = text('multi/tutorial/runner.js');
const routes = text('MultiRoutes.cs');
const csproj = text('SitkaP1.Ui.csproj');

let checks = 0;
let failed = 0;
function check(name, ok, detail = '') {
  checks += 1;
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : detail ? ' :: ' + detail : ''}`);
}
const count = (source, pattern) => (source.match(pattern) || []).length;

// The intro dialog block of multi.html (the "intro markup").
const dialogMatch = /<dialog id="intro-screen"[\s\S]*?<\/dialog>/.exec(html);
check('multi.html contains the #intro-screen dialog', dialogMatch !== null);
const dialog = dialogMatch ? dialogMatch[0] : '';

// ---- page policy: no inline code, no remote URLs ----
check('multi.html has exactly one <script', count(html, /<script/gi) === 1, `found ${count(html, /<script/gi)}`);
check('multi.html keeps the module entry script tag', html.includes('<script type="module" src="multi/main.js"></script>'));
check('multi.html has zero <style', count(html, /<style/gi) === 0);
check('multi.html has zero style= attributes', count(html, /\sstyle\s*=/gi) === 0);
check('multi.html has zero onclick= attributes', count(html, /\sonclick\s*=/gi) === 0);
check('intro markup has zero http:// or https:// URLs', count(dialog, /https?:\/\//gi) === 0);
check('intro.css has zero http:// or https:// URLs', count(css, /https?:\/\//gi) === 0);
check('intro.js has zero http:// or https:// URLs', count(js, /https?:\/\//gi) === 0);
check('intro.css has zero @import', count(css, /@import/gi) === 0);
check('intro.css has zero @font-face rules', count(css, /@font-face/gi) === 0);
check('intro.css has zero url( references', count(css, /url\(/gi) === 0);
check("intro.js has zero fetch('api/ calls", count(js, /fetch\(\s*['"`]api\//g) === 0);
check('intro.js has zero /api/ references', count(js, /\/api\//g) === 0);
check('intro.js has zero import statements or import() calls', count(js, /\bimport\b/g) === 0);
check('intro.js sets no inline style attribute', count(js, /\.style\b|setAttribute\(\s*['"]style/g) === 0);
check('multi.html links the intro stylesheet', html.includes('<link rel="stylesheet" href="multi/intro/intro.css">'));
check('multi.html has the data: favicon link', html.includes('<link rel="icon" href="data:,">'));
check('main.js has the named intro import', mainJs.includes("import { initIntro } from './intro/intro.js';"));
check('main.js calls initIntro() before initTutorial()', /initIntro\(\);\s*initTutorial\(\);/.test(mainJs));
check('runner.js suppresses the tutorial auto-open when the intro was shown (durable introShown) or is active (fallback)',
  /function maybeOpenOpening\(\) \{[\s\S]*?getElementById\('intro-screen'\)[\s\S]*?dataset\.introShown === 'true'[\s\S]*?dataset\.introActive === 'true'[\s\S]*?ui\.openingShown = true;\s*return;/.test(runnerJs));
check('intro.js sets the durable introShown marker after showModal()',
  /dialog\.showModal\(\);\s*(?:\/\/[^\n]*\n\s*)*dialog\.dataset\.introShown = 'true';/.test(js));
check('intro.js never clears introShown', !/introShown\s*=\s*'false'|delete\s+[\w.]*dataset\.introShown|removeAttribute\('data-intro-shown'\)/.test(js)
  && count(js, /dataset\.introShown\s*=/g) === 1);

// ---- three pages, exact wording ----
check('three data-intro-page sections', count(dialog, /data-intro-page="[123]"/g) === 3);
check('page 1 is visible, pages 2 and 3 are hidden',
  /data-intro-page="1">/.test(dialog) && /data-intro-page="2" hidden>/.test(dialog) && /data-intro-page="3" hidden>/.test(dialog));
check('three painting <img> without a src',
  count(dialog, /<img class="art" data-intro-art="[123]" alt="" width="2560" height="1440" decoding="async">/g) === 3);
const wording = [
  'INTRODUCTION', 'What is Continuous-Cover Forestry?',
  'Continuous-cover forestry keeps a forest continuously wooded while it is managed. Instead of clear-felling the whole stand, trees are removed selectively and new generations establish beneath and between those that remain.',
  'The forest is renewed gradually over time, creating a mixed-aged, more resilient and productive woodland.',
  'Keep forest cover', 'Manage repeatedly over time', 'Encourage regeneration', 'Build varied structure',
  '<b>BEFORE</b><span>Even-aged Sitka plantation</span>',
  '<b>SELECTIVE TRANSFORMATION</b><span>Mature trees retained; openings allow regeneration</span>',
  '<b>DEVELOPED CCF STRUCTURE</b><span>Productive trees, broadleaf diversity and new generations</span>',
  'CCF is a long-term process of repeated decisions, observation and adaptation.',
  'How CCF works over time',
  'CCF is a cycle of decisions, observation and adaptation. Retain continuous forest cover as you create space for new generations and review how the stand develops.',
  'Observe the stand', 'Read its structure, regeneration and growing conditions.',
  'Retain and select', 'Keep productive trees and select competing trees for removal.',
  'Create space and light', 'Remove selected competitors to make suitable conditions for young trees.',
  'Regenerate and establish', 'Encourage natural regeneration and establish other species for a diverse forest.',
  'Review and repeat', 'Observe the response, adapt decisions and repeat management over many years.',
  'Retained trees, regeneration and varied ages and sizes build a continuously covered forest over time.',
  'SCENARIO ONE', 'Scenario One — Transforming a Sitka Plantation',
  'You begin with an even-aged Sitka plantation. Your task is to retain the best Sitka, create the conditions for change, and work out how to establish both Oak and Beech so that the future forest contains all three.',
  'REPEATED SELECTIVE MANAGEMENT', 'Over many years',
  '<b>INITIAL STATE</b><span class="sub">Even-aged Sitka plantation</span>',
  '<b>LONG-TERM GOAL</b><span class="sub">Sitka, Oak and Beech under continuous cover</span>',
  '<h4>Initial state</h4><ul><li>Largely one species</li><li>Similar ages and sizes</li><li>Regular plantation spacing</li></ul>',
  "<h4>Key idea</h4><p>Transformation is gradual. Repeat management cycles, observe the forest's response and adapt your next decisions.</p>",
  '<h4>Target state</h4><ul><li>Productive Sitka retained</li><li>Both Oak and Beech established</li><li>Varied ages and sizes</li><li>Regeneration beneath and between trees</li><li>Continuous cover and varied structure</li></ul>',
  'Establish and retain all three species while maintaining a productive, continuously covered forest.',
];
for (const phrase of wording) check(`wording: ${phrase.slice(0, 60)}`, dialog.includes(phrase));
check('page 1 and 2 titles use <h3 class="title">, page 3 uses "title sm"',
  dialog.includes('<h3 class="title">What is') && dialog.includes('<h3 class="title">How CCF') && dialog.includes('<h3 class="title sm">Scenario One'));
check('five numbered steps on page 2', count(dialog, /<li><span class="n">[1-5]<\/span><strong>/g) === 5);
// INTRO-LAUNCH-FIX-20261204 (owner request): the dotted loop line and return arrow on page 2 are removed.
const page2Match = /<div class="scr" data-intro-page="2" hidden>[\s\S]*?<div class="scr" data-intro-page="3"/.exec(dialog);
const page2 = page2Match ? page2Match[0] : '';
check('page 2 block found', page2.length > 0);
check('page 2 has no loop overlay: no <svg>, dashed <path> or <polygon> arrow head',
  !/<svg/i.test(page2) && !/<path/i.test(page2) && !/<polygon/i.test(page2) && !page2.includes('stroke-dasharray'));
check('the intro markup has no class="over" overlay anywhere', !dialog.includes('class="over"'));
check('page 2 keeps its painting, five steps and Back/Next',
  page2.includes('<img class="art" data-intro-art="2" alt="" width="2560" height="1440" decoding="async">') &&
  count(page2, /<li><span class="n">[1-5]<\/span><strong>/g) === 5 && page2.includes('data-intro-back>Back</button>') && page2.includes('data-intro-next>Next</button>'));
check('intro.css has no dead .over rule', !/\.over\b/.test(css));
check('page 3 has .ln, plan3 and mid3 markers', dialog.includes('class="mid3"') && dialog.includes('<div class="ln"></div>') && dialog.includes('class="soil plan3"'));
check('pips: page 1/2/3 each have the matching dot on',
  dialog.includes('<span class="pips" aria-hidden="true"><i class="on"></i><i></i><i></i></span>') &&
  dialog.includes('<span class="pips" aria-hidden="true"><i></i><i class="on"></i><i></i></span>') &&
  dialog.includes('<span class="pips" aria-hidden="true"><i></i><i></i><i class="on"></i></span>'));
check('Next on pages 1-2, Back on pages 2-3, Begin on page 3',
  count(dialog, /data-intro-next>Next<\/button>/g) === 2 && count(dialog, /data-intro-back>Back<\/button>/g) === 2 &&
  count(dialog, /data-intro-begin>Begin<\/button>/g) === 1);

// ---- stylesheet: wrapper and the verbatim positions ----
check('.stages top is 46.5cqw', css.includes('.pv .stages{top:46.5cqw;'));
check('.steps top is 40.3cqw', css.includes('.pv .steps{top:40.3cqw;'));
check('.plan3 top is 32.6cqw', css.includes('.pv .plan3{top:32.6cqw;'));
check('.scr uses opsz 17 and .title uses opsz 38',
  /\.pv \.scr\{[^}]*font-variation-settings:"opsz" 17\}/.test(css) && /\.pv \.title\{font-variation-settings:"opsz" 38;/.test(css));
check('stage is a 16:9 inline-size container',
  css.includes('width: min(100vw, calc(100vh * 16 / 9))') && css.includes('height: min(100vh, calc(100vw * 9 / 16))') &&
  css.includes('container-type: inline-size'));
check('backdrop is the dark simulator colour', css.includes('.intro-dialog::backdrop { background: #0b1412; }'));
check('.pv custom properties are all present',
  ['--ink:#12302B', '--ink2:#1E3F3A', '--eye:#2F5F57', '--lt:#EEF3E6', '--lt2:#D2DCCB', '--acc:#F2D472', '--onacc:#12302B', '--ghost:#8FA39A', '--base:#C9DADC'].every((p) => css.includes(p)));
check('font stacks map to Figtree and Newsreader', css.includes('--news:"Newsreader"') && css.includes('--fig:"Figtree"'));
check('intro.js registers FontFace for Newsreader normal/italic and Figtree',
  js.includes("family: 'Newsreader'") && js.includes("family: 'Figtree'") && js.includes("weight: '200 800'") &&
  js.includes("weight: '300 900'") && js.includes("style: 'italic'") && js.includes('document.fonts.add'));
check('intro.js converts paintings with FileReader.readAsDataURL', js.includes('readAsDataURL'));

// ---- assets: exact bytes and pinned hashes ----
const assets = [
  ['art/ccf-intro-page-1-2560x1440.webp', 601140, '9a369c2fc563233371c9d20124a457447d8034c90377bc9570a6f1e231d4cbac', 'image/webp'],
  ['art/ccf-intro-page-2-2560x1440.webp', 639354, 'c3e430e7f16aa523024bfe98da09377b49bf8faef46c6a82db188f9dcbfe30d3', 'image/webp'],
  ['art/ccf-intro-page-3-2560x1440.webp', 560132, '522cd28761a137e91a388b8e8b0a12cf1c296b13f5188be0ddff738ab9d409eb', 'image/webp'],
  ['fonts/newsreader-latin-roman.woff2', 132000, '6e4f2958c3a7c4a80acde4e5a679abe7e01bc1e30b92be3c7a8b696ef401d101', 'font/woff2'],
  ['fonts/newsreader-latin-italic.woff2', 146872, '5dfcd10d24af8c82927ba57f7983dd997f7b200594c09c35a1b1ed9fc4597506', 'font/woff2'],
  ['fonts/figtree-latin.woff2', 20156, '4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd', 'font/woff2'],
];
for (const [file, bytes, sha, contentType] of assets) {
  const path = join(ui, 'multi/intro', file);
  let size = -1;
  let hash = '';
  try { size = statSync(path).size; hash = createHash('sha256').update(readFileSync(path)).digest('hex'); } catch { /* reported below */ }
  check(`asset ${file} is ${bytes} bytes`, size === bytes, `got ${size}`);
  check(`asset ${file} has the pinned SHA-256`, hash === sha, `got ${hash}`);
  const logical = 'SitkaP1.Ui.multi.intro.' + file.replace(/\//g, '.');
  check(`route and content type for ${file}`, routes.includes(`("multi/intro/${file}", MultiEmbeddedAsset("${logical}"), "${contentType}")`));
  check(`csproj embeds ${file}`, csproj.includes(`<EmbeddedResource Include="multi/intro/${file}" LogicalName="${logical}" />`));
}
for (const licence of ['fonts/OFL-Newsreader.txt', 'fonts/OFL-Figtree.txt']) {
  let size = 0;
  try { size = statSync(join(ui, 'multi/intro', licence)).size; } catch { /* reported below */ }
  check(`licence text ${licence} exists`, size > 0);
  check(`licence text ${licence} is not served or embedded`, !routes.includes(licence) && !csproj.includes(licence));
}
check('intro.js route (text/javascript) and LogicalName are exact',
  routes.includes('("multi/intro/intro.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.intro.js"), "text/javascript; charset=utf-8")') &&
  csproj.includes('<EmbeddedResource Include="multi/intro/intro.js" LogicalName="SitkaP1.Ui.multi.intro.intro.js" />'));
check('intro.css route (text/css) and LogicalName are exact',
  routes.includes('("multi/intro/intro.css", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.intro.css"), "text/css; charset=utf-8")') &&
  csproj.includes('<EmbeddedResource Include="multi/intro/intro.css" LogicalName="SitkaP1.Ui.multi.intro.intro.css" />'));
check('intro routes are served by the existing WriteAssetAsync',
  routes.includes('foreach (var (route, asset, contentType) in MultiIntroAssets)') && routes.includes('WriteAssetAsync(context, asset, contentType)'));
check('masters-png and reference screenshots are not embedded', !/masters-png|reference-screenshots|painting-source/.test(csproj + routes));

// ---- UI Redesign Slice 2: the Starting Menu replaced Learn's older start-choice dialog ----
const curriculumJs = text('multi/tutorial/curriculum.js');
const startMenuMatch = /<section id="start-menu"[\s\S]*?<\/section>/.exec(html);
const startMenu = startMenuMatch ? startMenuMatch[0] : '';
check('#tutorial-opening is gone; the Starting Menu is a non-dialog section with the guided, controls, New, Load and Encyclopedia choices',
  !html.includes('id="tutorial-opening"') && startMenu.includes('hidden>') && !/<dialog id="start-menu"/.test(html) &&
  startMenu.includes('id="start-guided"') && startMenu.includes('Start Guided Tutorial') && startMenu.includes('id="start-controls"') &&
  startMenu.includes('id="woodland-open"') && startMenu.includes('id="saves-open"') && startMenu.includes('id="start-encyclopedia"') &&
  startMenu.includes('Where would you like to begin?') && startMenu.includes('id="start-settings"') && startMenu.includes('id="start-replay-intro"'));
check('intro Begin tells the page (intro-begin) and main.js opens the Starting Menu from it',
  /function begin\(\) \{[\s\S]*?dialog\.dispatchEvent\(new CustomEvent\('intro-begin'\)\)/.test(text('multi/intro/intro.js')) &&
  text('multi/main.js').includes("byId('intro-screen').addEventListener('intro-begin', openStartMenu);"));
check('runner.js has no pagination: no page counter, Back, Next or intro body',
  !/tutorial-intro-(next|back|page|body)|introPageOf|introNext|introBack|ui\.introPage/.test(runnerJs));
check('curriculum.js no longer carries the legacy page copy or pager strings',
  !/INTRO_PAGES|introPageOf|introNext|introBack|introNote|renderIntroIllustration/.test(curriculumJs));
check('runner.js records the Starting Menu choice through chooseOpening() with the stored OPENING_CHOICES keys, and no dialog renderer is left',
  /export function chooseOpening\(key\) \{[\s\S]*?OPENING_CHOICES\.find[\s\S]*?progress\.opening = choice\.key;/.test(runnerJs) &&
  !/function renderOpeningChoices|tutorial-opening/.test(runnerJs));
check('the three choices keep their labels and stored keys',
  curriculumJs.includes("{ key: 'guided', label: 'Start Guided Tutorial'") && curriculumJs.includes("{ key: 'controls', label: 'Just Show Me the Controls'") &&
  curriculumJs.includes("{ key: 'none', label: 'Explore on My Own'"));

// ---- INTRO-LAUNCH-FIX-20261204: a Start chosen while the page is still loading is not dropped ----
check('createStarterQuietly no longer returns silently while the start-up read is pending',
  !/async function createStarterQuietly\(starter\) \{\s*if \(!starter \|\| !state\.view \|\| state\.busy/.test(runnerJs) &&
  /async function createStarterQuietly\(starter\) \{[\s\S]*?if \(!pageIsIdle\(\)\) \{[\s\S]*?ui\.starterLoading = true;[\s\S]*?await waitForIdlePage\(\)/.test(runnerJs));

// ---- INTRO-LAUNCH-FIX-20261204 review repair: the wait is visible before the first read and its deadline is not silent ----
const storeJs = text('multi/store.js');
check('the starter wait keeps its real 30 s default (STARTER_WAIT_MS = 30000; no test seam overrides it)',
  /\nconst STARTER_WAIT_MS = 30000;\n/.test(runnerJs) && (runnerJs.match(/STARTER_WAIT_MS\s*=/g) || []).length === 1 &&
  /const deadline = Date\.now\(\) \+ STARTER_WAIT_MS;/.test(runnerJs));
check('renderStarterWait draws the waiting card into #learn-step only while there is no woodland read, then syncs the dock',
  /function renderStarterWait\(\) \{\s*if \(state\.view\) return;[\s\S]*?data-tutorial-starter-wait[\s\S]*?byId\('learn-step'\)\.replaceChildren\([\s\S]*?hooks\.syncTutorialDock\(\);\s*\}/.test(runnerJs));
check('the dock waiting card shows the loading note while waiting, and the wait note with the starter button once it ran out',
  /function renderStarterWait\(\) \{[\s\S]*?if \(ui\.starterLoading\) \{\s*card\.append\(starterLoadingNote\('tutorial-step-prompt'\)\);\s*\} else \{\s*card\.append\(starterWaitNote\('tutorial-step-prompt'\), el\('p', \{ class: 'actions' \}, starterButton\(lesson\)\)\);/.test(runnerJs));
check('createStarterQuietly shows the waiting state at once and records an expired wait in a finally block',
  /async function createStarterQuietly\(starter\) \{[\s\S]*?ui\.starterLoading = true;[\s\S]*?showStarterState\(\);[\s\S]*?try \{\s*ready = await waitForIdlePage\(\);\s*\} finally \{\s*ui\.starterLoading = false;\s*ui\.starterWaitExpired = !ready;\s*showStarterState\(\);\s*\}/.test(runnerJs));
check('the step card repeats the wait note above its starter button once the read has arrived, and its render key includes it',
  /ui\.starterWaitExpired \? starterWaitNote\(\) : null;/.test(runnerJs) && /ui\.starterTransportLost, ui\.starterWaitExpired, st\.view\.sessionId/.test(runnerJs));
check('CHROME.starterWaitExpired tells the player the page was still loading and how to try again',
  /starterWaitExpired: 'The page was still loading, so the tutorial woodland was not created\. Choose “Create the starter woodland” to try again/.test(curriculumJs));
check('main.js exposes syncTutorialDock through the sealed store hooks',
  /\n  hooks\.syncTutorialDock = syncTutorialDock;\n/.test(mainJs) && /\n    syncTutorialDock: null,/.test(storeJs));

console.log(`INTRO-CONTRACT-SUMMARY checks=${checks} failed=${failed}`);
process.exit(failed === 0 ? 0 : 1);
