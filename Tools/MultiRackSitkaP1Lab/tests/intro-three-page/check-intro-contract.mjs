#!/usr/bin/env node
// Static contract for the opening introduction: the opening title screen (page 0) and the three painted pages (plain Node,
// no packages).
// Reads the page, stylesheet, module, routes and project file and checks what the page policy and the packet require.
// Prints one line per assertion and INTRO-CONTRACT-SUMMARY checks=<n> failed=<n>; exits non-zero on any failure.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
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

// ---- four screens (opening title + three pages), exact wording ----
check('four data-intro-page sections, numbered 0-3', count(dialog, /data-intro-page="[0-9]+"/g) === 4 && count(dialog, /data-intro-page="[0123]"/g) === 4);
check('the screens are in order 0, 1, 2, 3',
  (dialog.match(/data-intro-page="([0-9]+)"/g) || []).join() === 'data-intro-page="0",data-intro-page="1",data-intro-page="2",data-intro-page="3"');
check('page 0 is visible, pages 1, 2 and 3 are hidden',
  /data-intro-page="0">/.test(dialog) && /data-intro-page="1" hidden>/.test(dialog) && /data-intro-page="2" hidden>/.test(dialog) && /data-intro-page="3" hidden>/.test(dialog));
check('four painting <img> without a src',
  count(dialog, /<img class="art" data-intro-art="[0123]" alt="" width="2560" height="1440" decoding="async">/g) === 4);

// ---- page 0: the opening title screen (owner-chosen painting and title lockup, option 3) ----
const page0Match = /<div class="scr title-screen" data-intro-page="0">[\s\S]*?<div class="scr" data-intro-page="1"/.exec(dialog);
const page0 = page0Match ? page0Match[0] : '';
check('page 0 block found (class "scr title-screen")', page0.length > 0);
check('page 0 has its painting, the live title and a Continue button, and nothing else',
  page0.includes('<img class="art" data-intro-art="0" alt="" width="2560" height="1440" decoding="async">') &&
  page0.includes('<h2 class="title0"><span class="t-kick">The </span><span class="t-main">Continuous Cover </span><span class="t-sub">Forester</span></h2>') &&
  page0.includes('<div class="foot foot0">') && page0.includes('<button class="btn" type="button" data-intro-next>Continue</button>') &&
  count(page0, /<button/g) === 1 && count(page0, /<p[\s>]/g) === 0 && !page0.includes('class="pips"') && !page0.includes('class="eyebrow"'));
check('the title text appears only on page 0 and is not baked into any route name',
  count(dialog, /Continuous\s+Cover/g) === 1 && count(dialog, /Forester/g) === 1);
// One CSS rule's body, with comments removed, so a commented-out declaration does not count.
const cssBare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const cssRule = (selector) => { const at = cssBare.indexOf(selector + '{'); return at < 0 ? '' : cssBare.slice(at, cssBare.indexOf('}', at) + 1); };
check('the title shade is decorative only and the "THE" / "FORESTER" parts are tracked Figtree capitals',
  cssRule('.pv .title-screen::before').includes('pointer-events:none') &&
  ['.pv .title0 .t-kick', '.pv .title0 .t-sub'].every((sel) => cssRule(sel).includes('font-family:var(--fig)') && cssRule(sel).includes('text-transform:uppercase')) &&
  !cssRule('.pv .title0 .t-main').includes('text-transform'));
check('page 0 title steps in from the left with two separate Newsreader lines',
  cssRule('.pv .title-screen').includes('--x:11cqw;--step:4.2cqw') &&
  cssRule('.pv .title0').includes('position:absolute;z-index:2;left:var(--x);bottom:17cqw;margin:0;') &&
  cssRule('.pv .title0').includes('font-family:var(--news);font-weight:500;font-variation-settings:"opsz" 72;color:#F7EFD9;white-space:nowrap;') &&
  cssRule('.pv .title0 .t-main').includes('font-size:8.64cqw;line-height:.9;letter-spacing:-.022em') &&
  cssRule('.pv .title0 .t-cover').includes('margin-left:var(--step)') &&
  js.includes("words.replaceWith(make('span', 't-main t-continuous', 'Continuous '), make('span', 't-main t-cover', 'Cover '))") &&
  css.includes('.pv .foot0{justify-content:flex-end}'));
check('page 0 title and shade have a single bottom position each',
  cssRule('.pv .title-screen::before').includes('content:"";position:absolute;left:-14cqw;bottom:-3cqw;') &&
  count(cssBare, /\.title0\{[^}]*bottom:/g) === 1 && count(cssBare, /\.title-screen::before\{[^}]*bottom:/g) === 1);
check('page 0 only: the Continue bar is lifted 2.4cqw (.pv .title-screen .foot0{bottom:2.4cqw})',
  cssRule('.pv .title-screen .foot0') === '.pv .title-screen .foot0{bottom:2.4cqw}' && count(cssBare, /\.foot0\b[^{]*\{/g) === 2,
  cssRule('.pv .title-screen .foot0') || 'rule missing');
check('pages 1-3 keep the shared footer at the stage bottom (.pv .foot bottom:0, height 6cqw; .pv .foot0 adds no bottom)',
  cssRule('.pv .foot').includes('bottom:0;height:6cqw') && cssRule('.pv .foot0') === '.pv .foot0{justify-content:flex-end}' &&
  count(cssBare, /\.foot\b[^{]*\{[^}]*bottom:/g) === 1,
  cssRule('.pv .foot'));
check('intro.js loads all four paintings by page number (0-3)',
  [0, 1, 2, 3].every((n) => js.includes(`{ page: ${n}, route: 'multi/intro/art/ccf-intro-page-${n === 0 ? '0-title' : n}-2560x1440.webp${n === 2 ? '?v=20261230' : n ? '?v=20261229' : ''}' }`)) &&
  js.includes(`'[data-intro-art="' + page + '"]'`));
check('the Starting Menu backdrop still copies page 1\'s painting', html.includes('<img class="start-menu-art" data-intro-art-copy="1"'));
const wording = [
  'INTRODUCTION', 'What is Continuous-Cover Forestry?',
  '<p class="body">Continuous-cover forestry (CCF) keeps trees standing across the woodland. You take out a few trees at a time so light can reach young trees growing below.</p>',
  '<p class="state">Over time, trees of different ages can grow side by side.</p>',
  'Keep forest cover', 'Manage repeatedly over time', 'Encourage regeneration', 'Build varied structure',
  '<b>BEFORE</b><span>Even-aged Sitka plantation</span>',
  '<b>SELECTIVE TRANSFORMATION</b><span>Mature trees retained; openings allow regeneration</span>',
  '<b>DEVELOPED CCF STRUCTURE</b><span>Productive trees, broadleaf diversity and new generations</span>',
  'CCF is a long-term process of repeated decisions, observation and adaptation.',
  'How CCF works over time',
  '<p class="body wide">Marking means choosing which trees to keep and which to propose for cutting. Your marks form a draft Work Plan. You can change them before you approve and execute the plan.</p>',
  '<strong>Look up</strong>', '<span class="d">The leafy top of a tree is its crown. Look for crowns touching.</span>',
  '<strong>Crop Tree</strong>', '<span class="d">Keep a strong tree to grow for future timber.</span>',
  '<strong>Competitor</strong>', '<span class="d">A rival crowds your Crop Tree. Mark one for removal to give its crown room.</span>',
  '<strong>Habitat Tree</strong>', '<span class="d">Keep a tree with features such as thick branches that can shelter wildlife.</span>',
  '<strong>Review and repeat</strong>', '<span class="d">Check the plan, carry it out and let time pass. See what grew.</span>',
  'Retained trees, regeneration and varied ages and sizes build a continuously covered forest over time.',
  'SCENARIO ONE', 'Scenario One — Transforming a Sitka Plantation',
  '<p class="body wide">You’re taking over two racks of Sitka spruce. Most trees are much the same age. Choose some to grow on, keep others for wildlife and see what happens when you give their crowns more room. Later, look for places where younger trees could grow. Start in Rack 1.</p>',
  'REPEATED SELECTIVE MANAGEMENT', 'Over many years',
  '<b>INITIAL STATE</b><span class="sub">Even-aged Sitka plantation</span>',
  '<b>LONG-TERM GOAL</b><span class="sub">Sitka, Oak and Beech under continuous cover</span>',
  '<h4>Initial state</h4><ul><li>Largely one species</li><li>Similar ages and sizes</li><li>Regular plantation spacing</li></ul>',
  "<h4>Key idea</h4><p>Transformation is gradual. Repeat management cycles, observe the forest's response and adapt your next decisions.</p>",
  '<h4>Target state</h4><ul><li>Productive Sitka retained</li><li>Both Oak and Beech established</li><li>Varied ages and sizes</li><li>Regeneration beneath and between trees</li><li>Continuous cover and varied structure</li></ul>',
  // The Scenario One briefing ends with just the two buttons, without an objectives line.
  `<div class="foot foot0">
          <button class="btn ghost" type="button" data-briefing-back>Back</button>
          <button class="btn" type="button" data-briefing-begin>Begin Scenario 1</button>
        </div>`,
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
// Playtest R3 (2026-12-23): the Scenario 1 briefing (page 3) moved out of the opening to after Start Scenario 1, so page 2
// is the last opening page and ends at the Starting Menu.
check('page 2 keeps its painting, five steps and Back/Starting Menu',
  page2.includes('<img class="art" data-intro-art="2" alt="" width="2560" height="1440" decoding="async">') &&
  count(page2, /<li><span class="n">[1-5]<\/span><strong>/g) === 5 && page2.includes('data-intro-back>Back</button>') && page2.includes('data-intro-begin>Starting Menu</button>'));
check('intro.css has no dead .over rule', !/\.over\b/.test(css));
check('page 3 has .ln, plan3 and mid3 markers', dialog.includes('class="mid3"') && dialog.includes('<div class="ln"></div>') && dialog.includes('class="soil plan3"'));
check('pips: opening pages 1/2 each have the matching dot on; the briefing has none',
  dialog.includes('<span class="pips" aria-hidden="true"><i class="on"></i><i></i></span>') &&
  dialog.includes('<span class="pips" aria-hidden="true"><i></i><i class="on"></i></span>') &&
  count(dialog, /class="pips"/g) === 2);
check('loading screen, two pages, then the Starting Menu; the briefing has Back and Begin Scenario 1',
  count(dialog, /data-intro-next>Continue<\/button>/g) === 1 &&
  count(dialog, /data-intro-next>Next<\/button>/g) === 1 && count(dialog, /data-intro-back>Back<\/button>/g) === 1 &&
  count(dialog, /data-intro-begin>Starting Menu<\/button>/g) === 1 && count(dialog, /data-intro-next/g) === 2 &&
  count(dialog, /data-briefing-back>Back<\/button>/g) === 1 && count(dialog, /data-briefing-begin>Begin Scenario 1<\/button>/g) === 1);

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
  // Original title and approved 2026-12-29 introduction paintings.
  ['art/ccf-intro-page-0-title-2560x1440.webp', 799962, 'fb6d605f2a3394b0733d525a878efce0760df082e48837d168b8c0be7a016118', 'image/webp'],
  ['art/ccf-intro-page-1-2560x1440.webp', 3922640, '4c5c8d275d0aac487fa8285021eec110d1498c261391da426b7d8f35d1e3de71', 'image/webp'],
  ['art/ccf-intro-page-2-2560x1440.webp', 3826990, '2490e82518348787b88e27814ed02bdcad8f4f2869786fb863087ddd0b3d2f08', 'image/webp'],
  ['art/ccf-intro-page-3-2560x1440.webp', 3623896, '614953d672e30f767af242ede92d2d23d966a4a9e8da5d8ee0bb08ef8f2b176f', 'image/webp'],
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
{
  // Only the four runtime paintings live in the art folder: no masters, drafts, previews or tools from the handoff.
  const artFiles = readdirSync(join(ui, 'multi/intro/art')).sort();
  check('the art folder holds exactly the four runtime WebP paintings',
    artFiles.join() === ['ccf-intro-page-0-title-2560x1440.webp', 'ccf-intro-page-1-2560x1440.webp', 'ccf-intro-page-2-2560x1440.webp', 'ccf-intro-page-3-2560x1440.webp'].join(), artFiles);
  check('exactly four WebP routes and four WebP embedded resources',
    count(routes, /"multi\/intro\/art\/[^"]+\.webp"/g) === 4 && count(csproj, /Include="multi\/intro\/art\/[^"]+\.webp"/g) === 4);
}

// ---- UI Redesign Slice 2: the Starting Menu replaced Learn's older start-choice dialog ----
const curriculumJs = text('multi/tutorial/curriculum.js');
const startMenuMatch = /<section id="start-menu"[\s\S]*?<\/section>/.exec(html);
const startMenu = startMenuMatch ? startMenuMatch[0] : '';
check('#tutorial-opening is gone; the Starting Menu is a non-dialog section with the guided, controls, New, Load and Encyclopedia choices',
  !html.includes('id="tutorial-opening"') && startMenu.includes('hidden>') && !/<dialog id="start-menu"/.test(html) &&
  startMenu.includes('id="start-guided"') && startMenu.includes('Start Scenario 1 (Guided Tutorial)') && startMenu.includes('id="start-controls"') &&
  startMenu.includes('Custom Woodland Builder') && startMenu.includes('Load / Continue Save') &&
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
