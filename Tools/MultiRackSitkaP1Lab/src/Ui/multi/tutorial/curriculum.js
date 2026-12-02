// Tutorial lesson registry, opening choices, Curriculum Menu and chrome strings (SPEC-multi-2d-tutorial-part1-v1 §5.1).
// Adding a lesson = one data module under lessons/, one import line and one LESSONS entry here (plus route/resource
// registration). Every tutorial string that is not lesson copy lives in CHROME, so a later language pack can replace it.
import { el, svg } from '../dom.js';
import { LESSON as LESSON_CONTROLS } from './lessons/controls.js';
import { LESSON as LESSON_01 } from './lessons/01-reading-releasing.js';
import { LESSON as LESSON_02 } from './lessons/02-next-generation.js';
import { LESSON as LESSON_03 } from './lessons/03-timber-habitat.js';
import { LESSON as LESSON_04 } from './lessons/04-whole-woodland.js';

// Startable lessons first, then outlines. No lesson is locked behind another.
export const LESSONS = Object.freeze([LESSON_CONTROLS, LESSON_01, LESSON_02, LESSON_03, LESSON_04]);

export function lessonById(lessonId) {
  return LESSONS.find((lesson) => lesson.lessonId === lessonId) || null;
}

export function isStartable(lesson) {
  return Boolean(lesson) && lesson.availability === 'available' && Array.isArray(lesson.steps) && lesson.steps.length > 0;
}

export const CHROME = Object.freeze({
  openingTitle: 'How would you like to start?',
  openingNote: 'Every lesson is also in the Learn tab, whenever you want it.',
  // Three-page introduction (pager chrome; the page copy is INTRO_PAGES below).
  introPageOf: (n, total) => 'Page ' + n + ' of ' + total,
  introBack: 'Back',
  introNext: 'Next',
  introNote: 'You can read this introduction again at any time from the Learn tab.',
  introMenuText: 'New to continuous-cover forestry?',
  introMenuOpen: 'Read the introduction',
  // Tutorial starter woodland created without opening the New Woodland dialog (TUTORIAL-POLISH-20261202).
  starterLoading: 'Setting up the tutorial woodland…',
  starterWhat: 'Tutorial woodland',
  starterTransport: 'The page server did not answer, so the tutorial woodland may not have been set up. Check that the page server is still running, then choose “Create the starter woodland” to try again.',
  // Live step progress (engine counts only). The engine does not link a felled tree to a particular Crop Tree, so the
  // second line counts every tree chosen to fell rather than "Crop Trees with competitors".
  progressCrops: (n, target) => 'Crop Trees marked: ' + n + ' of ' + target + (n >= target ? ' ✓' : ''),
  progressFells: (n, target) => 'Trees chosen to fell (in the Work Plan or already felled): ' + n + ' of ' + target + (n >= target ? ' ✓' : ''),
  progressReleaseNote: 'These counts update as you work. Aim for 1–2 trees to fell around each Crop Tree.',
  progressWaiting: (n) => 'Trees still waiting in the Work Plan: ' + n,
  progressExecuted: (done) => 'Work Plan carried out in this wave: ' + (done ? 'yes ✓' : 'not yet'),
  learnTab: 'Learn',
  learnTabNews: 'Learn (new step)',
  learnHeading: 'Learn',
  noLesson: 'No lesson is running. Choose one from the list below.',
  aboutLesson: 'About this lesson',
  stepOf: (n, total) => 'Step ' + n + ' of ' + total,
  lessonComplete: 'Lesson complete. Well done.',
  showMeHow: 'Show me how',
  whyMatters: 'Why does this matter?',
  explainMore: 'More about this',
  continue: 'Continue',
  waiting: 'Waiting for this to happen in the woodland…',
  cannotCheck: 'This step cannot be checked right now.',
  starterNeeded: 'This lesson uses its own small starter woodland. Your current woodland is a different one.',
  createStarter: 'Create the starter woodland',
  pauseLesson: 'Pause this lesson',
  showAll: 'Show all controls',
  simplifyAgain: 'Simplify again',
  simplifiedNote: 'Some controls are hidden to keep this lesson simple.',
  menuHeading: 'Lessons',
  statusAvailable: 'Available',
  statusInProgress: 'In progress',
  statusComplete: 'Complete',
  statusOutline: 'Planned — not available yet',
  start: 'Start',
  resume: 'Resume',
  review: 'Open',
  reset: 'Reset Tutorial Progress',
  resetConfirm: 'Reset all tutorial progress? This clears only the tutorial progress kept in this browser. Your woodland, Work Plan and saved games are not changed.',
  resetDo: 'Reset progress',
  resetCancel: 'Keep progress',
  storageNote: 'Progress cannot be kept in this browser right now, so it lasts until you close the page.',
  thenNowHeading: 'Then vs. Now',
  thenNowEmpty: 'Mark your first Crop Tree to record a "Then" picture of it.',
  thenNowOther: 'This comparison belongs to another woodland, so no numbers are shown.',
  thenNowCaution: 'This picture was taken in an earlier session. If you have loaded or restarted the woodland since, it may belong to another woodland.',
  thenNowMissing: 'This tree is not in the current view.',
  thenCol: 'Then',
  nowCol: 'Now',
  rowYear: 'Year',
  rowTree: 'Crop Tree',
  rowStatus: 'Status',
  rowDbh: 'Trunk diameter (DBH)',
  rowHeight: 'Height',
  rowCrown: 'Crown radius',
  rowAvgDbh: 'Woodland Average DBH',
  rowBasal: 'Woodland Basal Area',
  rowLiving: 'Living trees',
  rowCrops: 'Crop Trees',
  // Plain words keyed by the engine's tree status code (never shown raw).
  status: Object.freeze({
    Living: 'Living',
    PendingFell: 'Living · in the Work Plan to fell',
    ApprovedFell: 'Living · approved to fell',
    Felled: 'Felled',
    NaturalDead: 'Died naturally',
  }),
});

// The three equal opening choices (spec §5.2), shown on page 3 of the introduction. No Beginner/Expert labels. The keys are
// the values persistence.js stores in `opening`; they are unchanged so saved tutorial progress stays valid.
export const OPENING_CHOICES = Object.freeze([
  Object.freeze({ key: 'guided', label: 'Start Guided Tutorial', lessonId: '01-reading-releasing', createStarter: true }),
  Object.freeze({ key: 'controls', label: 'Just Show Me the Controls', lessonId: 'controls', createStarter: false }),
  Object.freeze({ key: 'none', label: 'Explore on My Own', lessonId: null, createStarter: false }),
]);

// The three-page opening introduction (MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201). Adapted for the 2D bird's-eye rack
// simulator from the approved Scenario One onboarding copy (origin/main Assets/ForestPrototype/UI/ScenarioOneOnboardingCopy.cs
// and specs/scenario-one-three-page-onboarding-v1), in plain everyday words. Player-facing text says "rack", never "lane".
export const INTRO_PAGES = Object.freeze([
  Object.freeze({
    title: 'What is continuous-cover forestry?',
    lead: 'Continuous-cover forestry keeps a woodland wooded the whole time it is managed. Instead of clear-felling every tree at once, you fell selected trees and let new trees grow up beneath and between the ones that stay.',
    listHeading: 'Its main ideas:',
    points: Object.freeze([
      'Keep the woodland covered with trees.',
      'Harvest selected trees, not the whole woodland.',
      'Let young trees grow naturally from seed.',
      'Build a mix of tree ages and sizes.',
    ]),
    footer: 'It is a long-term way of working: make a decision, watch how the woodland responds, and adjust.',
    illustration: 'progression',
    caption: 'From left to right: an even-aged Sitka plantation; selective thinning that keeps the best trees and opens gaps where young trees start; and a developed continuous-cover woodland with trees of many ages and sizes, including broadleaves.',
  }),
  Object.freeze({
    title: 'How it works over time',
    lead: 'Continuous-cover forestry is a repeating cycle. Each pass keeps the woodland covered while making a little more room for the next generation.',
    listHeading: 'Each cycle:',
    ordered: true,
    points: Object.freeze([
      'Observe — see how crowded the trees are and how big they have grown.',
      'Choose Crop Trees — pick strong, well-spaced trees to keep and favour.',
      'Make space — fell some of the neighbours crowding each Crop Tree.',
      'Encourage young trees — more light can let seedlings start beneath and between the trees you keep.',
      'Review and repeat — come back a few years later, see what changed, and decide again.',
    ]),
    footer: 'Change is gradual. One thinning does not transform a woodland; repeated, careful cycles do.',
    illustration: 'cycle',
    caption: 'The five-stage cycle: observe the stand, retain and select, create space and light, regenerate and establish, then review and repeat.',
  }),
  Object.freeze({
    title: 'What happens in this woodland',
    lead: 'The guided tutorial starts you in a small Sitka spruce plantation with two racks. Its trees were planted together and evenly spaced, so they are much the same age and size.',
    listHeading: 'You will:',
    points: Object.freeze([
      'Look down on the woodland from above. The map shows every tree in both racks.',
      'Mark Crop Trees and add the trees you want felled to the Work Plan. Nothing is cut until you approve and carry out the plan.',
      'Guide the plantation through several thinnings, a few years apart, and watch how it responds.',
    ]),
    footer: null, // page 3 ends with CHROME.openingTitle and the three choices
    illustration: 'transformation',
    caption: 'From left to right: the even-aged Sitka plantation you start with; repeated selective management over many years; and the long-term goal of Sitka, oak and beech growing together under continuous cover.',
  }),
]);

// ---- introduction illustrations (TUTORIAL-POLISH-20261202) ---------------------------------------------------------------
// Simple diagrams that follow the composition of the approved Scenario One onboarding references (origin/main
// specs/scenario-one-three-page-onboarding-v1/references/page-*-locked.png): page 1 a three-step progression, page 2 the
// five-stage cycle, page 3 start state -> repeated management -> long-term goal. They are teaching pictures, not engine
// output: no tree in them is a real tree of the woodland. Each one is decorative (aria-hidden); the visible figcaption next
// to it carries the same meaning for screen readers. multi.css is not changed: the page's style-src 'self' policy allows
// CSSOM property assignment (element.style.*) but not style="" attributes, so sizing is set through applyStyle().

// The DOM stand-in in tests/ui-smoke-multiarea.sh has no .style, so a missing CSSOM is skipped rather than thrown.
export function applyStyle(node, properties) {
  if (node && node.style) Object.assign(node.style, properties);
  return node;
}

const ART = Object.freeze({
  sitka: '#2f6f4e', sitkaLight: '#3f8a5f', oak: '#8fbf4f', beech: '#c9a54a', young: '#6fb37a', trunk: '#7a5a3c',
  ground: '#3a3226', groundEdge: '#5b4b34', light: '#6b6a3c', stump: '#cbb48c', arrow: '#91c6fa', text: '#e2ecf7',
  muted: '#b6c6d8', node: '#20354f',
});

function round1(value) {
  return Math.round(value * 10) / 10;
}

function points(list) {
  return list.map(([x, y]) => round1(x) + ',' + round1(y)).join(' ');
}

// A conifer (Sitka spruce): a narrow cone over a short trunk, standing on baseY.
function conifer(x, baseY, h, fill) {
  const g = svg('g', { 'data-art': 'conifer' });
  g.append(svg('rect', { x: round1(x - h * 0.03), y: round1(baseY - h * 0.16), width: round1(h * 0.06), height: round1(h * 0.16), fill: ART.trunk }));
  g.append(svg('polygon', { points: points([[x, baseY - h], [x - h * 0.2, baseY - h * 0.14], [x + h * 0.2, baseY - h * 0.14]]), fill }));
  return g;
}

// A broadleaf (oak or beech): a rounded crown over a trunk. Beech is drawn a little taller and narrower than oak.
function broadleaf(x, baseY, h, fill, narrow) {
  const g = svg('g', { 'data-art': 'broadleaf' });
  g.append(svg('rect', { x: round1(x - h * 0.04), y: round1(baseY - h * 0.45), width: round1(h * 0.08), height: round1(h * 0.45), fill: ART.trunk }));
  g.append(svg('ellipse', { cx: round1(x), cy: round1(baseY - h * 0.64), rx: round1(h * (narrow ? 0.26 : 0.34)), ry: round1(h * 0.36), fill }));
  return g;
}

function seedling(x, baseY) {
  return svg('polygon', { 'data-art': 'seedling', points: points([[x, baseY - 12], [x - 5, baseY], [x + 5, baseY]]), fill: ART.young });
}

function stump(x, baseY) {
  return svg('ellipse', { 'data-art': 'stump', cx: x, cy: baseY - 1, rx: 5, ry: 2.5, fill: ART.stump });
}

function ground(x, y, width) {
  return svg('rect', { x, y, width, height: 14, rx: 7, fill: ART.ground, stroke: ART.groundEdge, 'stroke-width': 1 });
}

function arrowRight(x1, x2, y) {
  const g = svg('g', { 'data-art': 'arrow' });
  g.append(svg('line', { x1, y1: y, x2: x2 - 8, y2: y, stroke: ART.arrow, 'stroke-width': 3, 'stroke-linecap': 'round' }));
  g.append(svg('polygon', { points: points([[x2, y], [x2 - 11, y - 7], [x2 - 11, y + 7]]), fill: ART.arrow }));
  return g;
}

// An arrowhead whose tip is at (x, y), pointing along the unit direction (dx, dy).
function arrowHead(x, y, dx, dy, size) {
  const nx = -dy;
  const ny = dx;
  return svg('polygon', { points: points([[x, y], [x - dx * size + nx * size * 0.55, y - dy * size + ny * size * 0.55],
    [x - dx * size - nx * size * 0.55, y - dy * size - ny * size * 0.55]]), fill: ART.arrow });
}

// A clockwise arc on a circle (angles in degrees, screen coordinates) with an arrowhead at its end.
function arcArrow(cx, cy, r, fromDeg, toDeg, width) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const at = (deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
  const [x1, y1] = at(fromDeg);
  const [x2, y2] = at(toDeg);
  const g = svg('g', { 'data-art': 'arc-arrow' });
  g.append(svg('path', { d: 'M ' + round1(x1) + ' ' + round1(y1) + ' A ' + r + ' ' + r + ' 0 ' + (toDeg - fromDeg > 180 ? 1 : 0) + ' 1 ' +
    round1(x2) + ' ' + round1(y2), fill: 'none', stroke: ART.arrow, 'stroke-width': width, 'stroke-linecap': 'round' }));
  g.append(arrowHead(x2, y2, -Math.sin(rad(toDeg)), Math.cos(rad(toDeg)), width * 3.2));
  return g;
}

function label(x, y, text, size, fill, weight) {
  return svg('text', { x, y, 'text-anchor': 'middle', 'font-size': size, 'font-weight': weight || 400, fill: fill || ART.muted,
    'font-family': 'system-ui, sans-serif' }, text);
}

// Even-aged plantation: two staggered rows of identical conifers on regular spacing.
function plantationPanel(x0) {
  const g = svg('g', { 'data-art': 'plantation' });
  g.append(ground(x0, 190, 180));
  for (let i = 0; i < 7; i++) g.append(conifer(x0 + 22 + i * 23, 186, 100, ART.sitka));
  for (let i = 0; i < 7; i++) g.append(conifer(x0 + 12 + i * 26, 198, 108, ART.sitkaLight));
  return g;
}

// Selective transformation: the best conifers kept, stumps where rivals were felled, a sunlit opening with young trees.
function thinnedPanel(x0) {
  const g = svg('g', { 'data-art': 'thinned' });
  g.append(ground(x0, 190, 180));
  g.append(svg('ellipse', { cx: x0 + 92, cy: 195, rx: 34, ry: 6, fill: ART.light }));
  for (const [dx, h] of [[26, 118], [56, 124], [140, 122], [166, 108]]) g.append(conifer(x0 + dx, 196, h, ART.sitka));
  for (const dx of [36, 72, 118, 154]) g.append(stump(x0 + dx, 197));
  g.append(conifer(x0 + 92, 196, 40, ART.young));
  g.append(broadleaf(x0 + 112, 196, 34, ART.oak, false));
  for (const dx of [64, 78, 104, 126]) g.append(seedling(x0 + dx, 197));
  return g;
}

// Developed continuous cover: large, middle-sized and young trees together, conifers and broadleaves mixed.
function continuousPanel(x0, withBeech) {
  const g = svg('g', { 'data-art': 'continuous' });
  g.append(ground(x0, 190, 180));
  g.append(conifer(x0 + 30, 196, 132, ART.sitka));
  g.append(broadleaf(x0 + 60, 196, 92, ART.oak, false));
  g.append(conifer(x0 + 92, 196, 112, ART.sitka));
  g.append(broadleaf(x0 + 124, 196, withBeech ? 98 : 80, withBeech ? ART.beech : ART.oak, Boolean(withBeech)));
  g.append(conifer(x0 + 156, 196, 116, ART.sitkaLight));
  g.append(conifer(x0 + 76, 196, 54, ART.young));
  g.append(broadleaf(x0 + 144, 196, 46, ART.oak, false));
  g.append(conifer(x0 + 108, 196, 30, ART.young));
  for (const dx of [44, 136, 172]) g.append(seedling(x0 + dx, 197));
  return g;
}

function progressionArt() {
  const box = svg('svg', { viewBox: '0 0 690 250' });
  box.append(plantationPanel(10), arrowRight(206, 248, 130), thinnedPanel(255), arrowRight(451, 493, 130), continuousPanel(500, false));
  box.append(label(100, 232, 'Before', 15, ART.arrow, 600), label(345, 232, 'Transformation', 15, ART.arrow, 600),
    label(590, 232, 'Continuous cover', 15, ART.arrow, 600));
  return box;
}

// Small icons drawn inside the cycle nodes, centred on (x, y).
function cycleIcon(index, x, y) {
  const g = svg('g', { 'data-art': 'cycle-icon' });
  const stroke = { fill: 'none', stroke: ART.text, 'stroke-width': 2, 'stroke-linecap': 'round' };
  if (index === 0) { // observe: an eye
    g.append(svg('ellipse', { cx: x, cy: y, rx: 14, ry: 8, ...stroke }), svg('circle', { cx: x, cy: y, r: 4, fill: ART.text }));
  } else if (index === 1) { // retain and select: a kept conifer with a tick
    g.append(conifer(x - 4, y + 12, 26, ART.sitkaLight));
    g.append(svg('path', { d: 'M ' + (x + 5) + ' ' + (y + 1) + ' l 4 4 l 8 -9', ...stroke }));
  } else if (index === 2) { // create space and light: the sun
    g.append(svg('circle', { cx: x, cy: y, r: 6, fill: ART.beech }));
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      g.append(svg('line', { x1: round1(x + Math.cos(a) * 9), y1: round1(y + Math.sin(a) * 9), x2: round1(x + Math.cos(a) * 14),
        y2: round1(y + Math.sin(a) * 14), stroke: ART.beech, 'stroke-width': 2, 'stroke-linecap': 'round' }));
    }
  } else if (index === 3) { // regenerate and establish: a seedling
    g.append(svg('line', { x1: x, y1: y + 12, x2: x, y2: y - 2, stroke: ART.young, 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
    g.append(svg('ellipse', { cx: x - 6, cy: y - 4, rx: 7, ry: 3.5, fill: ART.oak, transform: 'rotate(-30 ' + (x - 6) + ' ' + (y - 4) + ')' }));
    g.append(svg('ellipse', { cx: x + 6, cy: y - 7, rx: 7, ry: 3.5, fill: ART.oak, transform: 'rotate(30 ' + (x + 6) + ' ' + (y - 7) + ')' }));
  } else { // review and repeat: a circular arrow
    g.append(arcArrow(x, y, 11, 200, 500, 2.5));
  }
  return g;
}

// Each stage label with its lines and where it sits around its node (above, beside or below), so no label crosses the ring.
const CYCLE_STAGES = Object.freeze([
  Object.freeze({ lines: ['Observe the stand'], place: 'above' }),
  Object.freeze({ lines: ['Retain and', 'select'], place: 'right' }),
  Object.freeze({ lines: ['Create space', 'and light'], place: 'below' }),
  Object.freeze({ lines: ['Regenerate and', 'establish'], place: 'below' }),
  Object.freeze({ lines: ['Review and', 'repeat'], place: 'left' }),
]);

function labelLines(x, y, lines, anchor) {
  const text = svg('text', { x, y, 'text-anchor': anchor, 'font-size': 14, 'font-weight': 600, fill: ART.text,
    'font-family': 'system-ui, sans-serif' });
  lines.forEach((line, i) => text.append(svg('tspan', { x, dy: i === 0 ? 0 : 17 }, line)));
  return text;
}

function cycleArt() {
  const box = svg('svg', { viewBox: '0 0 560 380' });
  const cx = 280;
  const cy = 205;
  const r = 120;
  const nodeR = 32;
  const angles = CYCLE_STAGES.map((_, i) => -90 + i * 72);
  for (let i = 0; i < angles.length; i++) box.append(arcArrow(cx, cy, r, angles[i] + 19, angles[i] + 72 - 19, 3));
  box.append(label(cx, cy - 4, 'Repeat over', 15, ART.muted, 600), label(cx, cy + 16, 'many years', 15, ART.muted, 600));
  angles.forEach((deg, i) => {
    const x = round1(cx + r * Math.cos((deg * Math.PI) / 180));
    const y = round1(cy + r * Math.sin((deg * Math.PI) / 180));
    box.append(svg('circle', { cx: x, cy: y, r: nodeR, fill: ART.node, stroke: ART.arrow, 'stroke-width': 2 }));
    box.append(cycleIcon(i, x, y));
    box.append(svg('circle', { cx: round1(x - 24), cy: round1(y - 24), r: 11, fill: ART.arrow }));
    box.append(label(round1(x - 24), round1(y - 19.5), String(i + 1), 13, '#04121f', 700));
    const stage = CYCLE_STAGES[i];
    if (stage.place === 'above') box.append(labelLines(x, round1(y - nodeR - 12), stage.lines, 'middle'));
    else if (stage.place === 'below') box.append(labelLines(x, round1(y + nodeR + 20), stage.lines, 'middle'));
    else if (stage.place === 'right') box.append(labelLines(round1(x + nodeR + 10), round1(y - 2), stage.lines, 'start'));
    else box.append(labelLines(round1(x - nodeR - 10), round1(y - 2), stage.lines, 'end'));
  });
  return box;
}

function transformationArt() {
  const box = svg('svg', { viewBox: '0 0 640 270' });
  box.append(plantationPanel(10), arrowRight(204, 248, 120), arrowRight(392, 436, 120), continuousPanel(450, true));
  box.append(arcArrow(320, 112, 34, -70, 70, 3.5), arcArrow(320, 112, 34, 110, 250, 3.5));
  box.append(label(320, 172, 'Repeated selective', 14, ART.arrow, 600), label(320, 190, 'management', 14, ART.arrow, 600),
    label(320, 208, 'over many years', 13, ART.muted, 400));
  box.append(label(100, 232, 'Start: even-aged Sitka', 15, ART.arrow, 600), label(545, 232, 'Long-term goal', 15, ART.arrow, 600));
  // Species key for the goal picture.
  const key = [['Sitka', ART.sitka], ['Oak', ART.oak], ['Beech', ART.beech]];
  key.forEach(([name, fill], i) => {
    const x = 452 + i * 64;
    box.append(svg('rect', { x, y: 248, width: 12, height: 12, rx: 3, fill }));
    box.append(svg('text', { x: x + 17, y: 259, 'font-size': 13, fill: ART.muted, 'font-family': 'system-ui, sans-serif' }, name));
  });
  return box;
}

const INTRO_ART = Object.freeze({ progression: progressionArt, cycle: cycleArt, transformation: transformationArt });

// One bounded illustration box for an introduction page: the decorative diagram and its visible caption.
export function renderIntroIllustration(page) {
  const draw = INTRO_ART[page.illustration];
  if (!draw) return null;
  const art = draw();
  art.setAttribute('aria-hidden', 'true');
  art.setAttribute('focusable', 'false');
  art.setAttribute('data-intro-art', page.illustration);
  applyStyle(art, { display: 'block', width: '100%', height: 'auto', maxHeight: 'min(44vh, 26rem)' });
  const figure = el('figure', { class: 'tutorial-intro-figure', 'data-intro-figure': page.illustration }, art,
    el('figcaption', { class: 'small-note' }, page.caption));
  return applyStyle(figure, { flex: '1 1 22rem', minWidth: '0', margin: '0', padding: '.75rem', border: '1px solid var(--edge)',
    borderRadius: '10px', background: 'var(--panel-2)' });
}

function lessonStatus(lesson, progress) {
  if (!isStartable(lesson)) return CHROME.statusOutline;
  const entry = progress.lessons[lesson.lessonId];
  if (entry && entry.completed) return CHROME.statusComplete;
  if (progress.activeLessonId === lesson.lessonId || (entry && entry.completedStepIds.length > 0)) return CHROME.statusInProgress;
  return CHROME.statusAvailable;
}

// Pure DOM through dom.js el(). handlers: { onStart(lessonId), onOpenIntro(), onAskReset(), onConfirmReset(), onCancelReset() }.
export function renderCurriculumMenu(container, progress, resetAsked, handlers) {
  const rows = LESSONS.map((lesson) => {
    const startable = isStartable(lesson);
    const entry = progress.lessons[lesson.lessonId];
    const active = progress.activeLessonId === lesson.lessonId;
    const buttonText = entry && entry.completed ? CHROME.review : (active || (entry && entry.completedStepIds.length > 0)) ? CHROME.resume : CHROME.start;
    const button = startable && !active
      ? el('button', { type: 'button', class: 'secondary small', 'data-tutorial-start': lesson.lessonId,
        'data-focus-key': 'tutorial-start:' + lesson.lessonId }, buttonText)
      : null;
    if (button) button.addEventListener('click', () => handlers.onStart(lesson.lessonId));
    return el('li', { class: 'tutorial-lesson' + (startable ? '' : ' outline'), 'data-tutorial-lesson': lesson.lessonId,
      'data-availability': lesson.availability },
      el('p', { class: 'tutorial-lesson-title' }, el('strong', null, lesson.title), ' ',
        el('span', { class: 'tag tutorial-lesson-status' }, lessonStatus(lesson, progress))),
      el('p', { class: 'small-note' }, startable ? lesson.blurb : lesson.outline),
      button);
  });
  const introButton = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-intro-open',
    'data-focus-key': 'tutorial-intro-open' }, CHROME.introMenuOpen);
  introButton.addEventListener('click', handlers.onOpenIntro);
  const parts = [el('h3', { class: 'tutorial-menu-heading' }, CHROME.menuHeading),
    el('p', { class: 'small-note', 'data-tutorial-intro-entry': '' }, CHROME.introMenuText, ' ', introButton),
    el('ul', { class: 'tutorial-lessons' }, ...rows)];
  if (resetAsked) {
    const doBtn = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-reset-do', 'data-focus-key': 'tutorial-reset-do' }, CHROME.resetDo);
    const cancelBtn = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-reset-cancel', 'data-focus-key': 'tutorial-reset-cancel' }, CHROME.resetCancel);
    doBtn.addEventListener('click', handlers.onConfirmReset);
    cancelBtn.addEventListener('click', handlers.onCancelReset);
    parts.push(el('div', { class: 'tutorial-reset-confirm', role: 'group', 'aria-label': CHROME.reset },
      el('p', { class: 'small-note' }, CHROME.resetConfirm), el('p', { class: 'actions' }, doBtn, cancelBtn)));
  } else {
    const resetBtn = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-reset', 'data-focus-key': 'tutorial-reset' }, CHROME.reset);
    resetBtn.addEventListener('click', handlers.onAskReset);
    parts.push(el('p', { class: 'tutorial-reset-row' }, resetBtn));
  }
  container.replaceChildren(...parts);
}
