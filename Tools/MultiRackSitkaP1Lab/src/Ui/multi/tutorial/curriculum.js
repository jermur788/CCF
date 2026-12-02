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
    // Panel composition (CCF-2D-UI-REDESIGN amendment 2): the original panel's headings, each over one clause of the caption.
    eyebrow: 'Introduction',
    plots: Object.freeze([
      Object.freeze({ heading: 'Before', text: 'An even-aged Sitka plantation' }),
      Object.freeze({ heading: 'Selective transformation', text: 'Selective thinning that keeps the best trees and opens gaps where young trees start' }),
      Object.freeze({ heading: 'Developed CCF structure', text: 'A developed continuous-cover woodland with trees of many ages and sizes, including broadleaves' }),
    ]),
    icons: Object.freeze(['leaf', 'cycle', 'coniferCluster', 'sprout']),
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
    // Each point is "Title — explanation": the title goes above its photo, the explanation below it.
    eyebrow: 'Introduction',
    icons: Object.freeze(['binoculars', 'coniferCheck', 'logs', 'sprout', 'growthChart']),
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
    // The three clauses of the caption: left island, the arrow between the islands, right island.
    eyebrow: 'Scenario One',
    plots: Object.freeze([
      Object.freeze({ heading: 'Initial state', text: 'The even-aged Sitka plantation you start with' }),
      Object.freeze({ heading: 'Long-term goal', text: 'The long-term goal of Sitka, oak and beech growing together under continuous cover' }),
    ]),
    between: Object.freeze({ heading: 'Repeated selective management', text: 'over many years' }),
    icons: Object.freeze(['treeRings', 'logs', 'growthChart']),
  }),
]);

// ---- introduction panels (TUTORIAL-POLISH-20261202; authentic art and panel composition since CCF-2D-UI-REDESIGN) -------
// Each page IS the authentic Scenario One onboarding panel (the Unity runtime images from
// Assets/ForestPrototype/UI/Resources/Onboarding/page-1..3.png, embedded byte-for-byte and served on their own explicit routes):
// page 1 the progression, page 2 the cycle, page 3 the transformation. The picture fills the whole dialog, and the page text,
// captions, icons, counter and buttons are real page elements laid over the empty dark areas the picture leaves for them, as in
// the original Unity panel. The pictures are teaching pictures, not engine output, and decorative (aria-hidden, empty alt): the
// visible overlay text carries the meaning. The page's style-src 'self' policy allows CSSOM property assignment
// (element.style.*) but not style="" attributes, so measured positions are set through applyStyle().
// The page's Content-Security-Policy allows images only as data: URLs (img-src data:), exactly as for the map's crown and icon
// art. So each picture is fetched once from its route, turned into a data: URL in the browser and cached for the session; the
// <img> never points at an http(s) route, and no image bytes live in this source file.

// The DOM stand-in in tests/ui-smoke-multiarea.sh has no .style, so a missing CSSOM is skipped rather than thrown.
export function applyStyle(node, properties) {
  if (node && node.style) Object.assign(node.style, properties);
  return node;
}

const INTRO_ART = Object.freeze({
  progression: 'multi/tutorial/assets/intro/page-1.png',
  cycle: 'multi/tutorial/assets/intro/page-2.png',
  transformation: 'multi/tutorial/assets/intro/page-3.png',
});
// Intrinsic size of the three runtime images (1672 x 941). multi.css gives the dialog exactly this aspect ratio, so the picture
// fills it edge to edge without cropping or distortion, and the percentages in INTRO_LAYOUT hold at every window size.
const INTRO_ART_WIDTH = 1672;
const INTRO_ART_HEIGHT = 941;
const INTRO_ART_UNAVAILABLE = 'Illustration unavailable';

// Per-picture state for this page session: { state: 'loading' | 'ready' | 'failed', url, error }. Each route is fetched at most
// once; re-rendering a page reuses the cached data: URL.
const introArtCache = new Map();

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

// Shows a finished (or failed) load on every picture of that kind currently in the document.
function applyIntroArt(kind) {
  const entry = introArtCache.get(kind);
  if (!entry || entry.state === 'loading' || typeof document === 'undefined' || !document.querySelectorAll) return;
  for (const img of document.querySelectorAll('img[data-intro-art="' + kind + '"]')) showIntroArt(img, entry);
}

function showIntroArt(img, entry) {
  img.setAttribute('data-intro-state', entry.state);
  if (entry.state === 'ready') {
    if (img.getAttribute('src') !== entry.url) img.setAttribute('src', entry.url);
    applyStyle(img, { background: 'transparent' });
    return;
  }
  if (entry.state === 'failed' && img.parentNode && !img.parentNode.querySelector('[data-intro-unavailable]')) {
    // Truthful failure: the overlay text stays, a short note says the picture could not be loaded; no substitute art is drawn.
    applyStyle(img, { display: 'none' });
    img.parentNode.insertBefore(el('p', { class: 'small-note', 'data-intro-unavailable': entry.error || 'error' }, INTRO_ART_UNAVAILABLE), img);
  }
}

// Starts (once) the fetch of one picture. A DOM without fetch/FileReader (the smoke-test stand-in) keeps the loading box.
function loadIntroArt(kind) {
  if (introArtCache.has(kind) || !INTRO_ART[kind]) return;
  if (typeof fetch !== 'function' || typeof FileReader === 'undefined') return;
  introArtCache.set(kind, { state: 'loading', url: null, error: null });
  fetch(INTRO_ART[kind], { credentials: 'same-origin', cache: 'force-cache' })
    .then((response) => { if (!response.ok) throw new Error('HTTP ' + response.status); return response.blob(); })
    .then(blobToDataUrl)
    .then((url) => {
      if (!url.startsWith('data:image/png;base64,')) throw new Error('not a PNG');
      introArtCache.set(kind, { state: 'ready', url, error: null });
    })
    .catch((error) => introArtCache.set(kind, { state: 'failed', url: null, error: String((error && error.message) || error) }))
    .finally(() => applyIntroArt(kind));
}

// ---- measured panel geometry -------------------------------------------------------------------------------------------
// Where each picture has art and where it leaves empty dark panel, measured from the PNG pixels (the measurement and its
// results are recorded in the ui-redesign IMPLEMENTATION-HANDOFF, Amendment 2). Every number is a percentage of the picture's
// width (x) or height (y). Boxes are [left, top, right, bottom]; bands are [top, bottom]; columns are [left, right].
//   content  the text margins (the left/right edges of the art)
//   art      the art itself; the overlay never puts text over these boxes (each is marked data-band="art")
//   head     eyebrow, title and lead, above the art
//   below    captions and cards under the art; foot: the footer row on the panel's bottom edge
const INTRO_LAYOUT = Object.freeze({
  // page-1.png: dark panel x 3.77-96.17, y 6.70-94.79; one three-plot strip y 28.91-63.12.
  progression: Object.freeze({
    content: [5.14, 94.86],
    art: [[5.14, 28.91, 94.86, 63.12]],
    head: [8.2, 27.9],
    below: [63.9, 86.4],
    foot: [87.0, 94.7],
    // Plots 5.14-32.48, 36.54-63.04 and 66.39-94.86 (the arrows sit between them); captions may use the arrow gaps.
    columns: [[5.14, 33.6], [35.2, 64.6], [65.6, 94.86]],
  }),
  // page-2.png: dark panel x 3.77-96.17, y 6.70-94.79; five photos y 38.89-71.94.
  cycle: Object.freeze({
    content: [5.14, 94.86],
    art: [[5.14, 38.89, 22.79, 71.94], [23.92, 38.89, 40.97, 71.94], [42.05, 38.89, 58.79, 71.94],
      [59.99, 38.89, 76.44, 71.94], [77.57, 38.89, 94.86, 71.94]],
    head: [8.2, 29.6],
    // One numbered card per photo, from just above it (number and title) to just below it (explanation and icon).
    steps: [30.2, 86.4],
    foot: [87.0, 94.7],
    columns: [[5.14, 22.79], [23.92, 40.97], [42.05, 58.79], [59.99, 76.44], [77.57, 94.86]],
  }),
  // page-3.png: dark panel x 3.77-94.20, y 6.70-96.39 (narrower and taller); two islands y 24.65-62.59.
  transformation: Object.freeze({
    content: [5.08, 92.88],
    art: [[5.08, 24.65, 39.47, 62.59], [57.48, 24.65, 92.88, 62.59]],
    head: [8.2, 23.9],
    between: [39.9, 28.5, 57.0, 60.5],
    below: [62.9, 81.4],
    choices: [81.8, 88.6],
    foot: [89.2, 96.0],
    columns: [[5.08, 39.47], [57.48, 92.88]],
  }),
});

// Absolute position of one overlay band, as percentages of the dialog (= picture) box.
function bandStyle(x, y) {
  return { left: x[0] + '%', width: (x[1] - x[0]) + '%', top: y[0] + '%', height: (y[1] - y[0]) + '%' };
}

// A grid track list that puts each column exactly over its measured range inside a band spanning `span`; the columns go in
// tracks 2, 4, 6… (helper columnOf), with the gaps and margins as the odd tracks.
function columnTemplate(columns, span) {
  const width = span[1] - span[0];
  const pct = (v) => (Math.max(0, v) / width * 100).toFixed(3) + '%';
  const tracks = [pct(columns[0][0] - span[0])];
  columns.forEach((column, i) => {
    tracks.push(pct(column[1] - column[0]));
    tracks.push(pct((i + 1 < columns.length ? columns[i + 1][0] : span[1]) - column[1]));
  });
  return tracks.join(' ');
}
const columnOf = (i) => String(2 * i + 2);

// Where runner.js puts the footer navigation and the page-3 choices (they live in #tutorial-opening-actions, not the overlay).
// The navigation uses the footer band right of INTRO_NAV_LEFT (%); multi.css caps the footer text short of it.
const INTRO_NAV_LEFT = 58;
export function introNavStyle(page) {
  const layout = INTRO_LAYOUT[page.illustration];
  return layout ? bandStyle([INTRO_NAV_LEFT, layout.content[1]], layout.foot) : null;
}
export function introChoicesStyle(page) {
  const layout = INTRO_LAYOUT[page.illustration];
  return layout && layout.choices ? bandStyle(layout.content, layout.choices) : null;
}

// ---- line icons ----------------------------------------------------------------------------------------------------------
// Small single-colour UI glyphs redrawn after the original panel's icons (24 x 24, stroked in currentColor by multi.css).
// They belong to the text overlay, never to the illustration figure.
const ring = (r) => 'M' + (12 - r) + ' 12a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0';
const disc = (x, y, r) => 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0';
const INTRO_ICONS = Object.freeze({
  book: ['M3 5.5c3-1.2 6-1 9 1v13c-3-2-6-2.2-9-1z', 'M21 5.5c-3-1.2-6-1-9 1v13c3-2 6-2.2 9-1z'],
  coniferPair: ['M8 2.5 4.5 9H7l-3 6.5h8L9 9h2.5z', 'M8 15.5V21', 'M16 2.5 12.5 9H15l-3 6.5h8L17 9h2.5z', 'M16 15.5V21'],
  leaf: ['M5 19C5 11 10 5.5 19 5c0 9-5.5 14-14 14z', 'M5 19l9-9'],
  cycle: ['M19.5 10.5A8 8 0 0 0 6 6.3', 'M6 3v3.5h3.5', 'M4.5 13.5A8 8 0 0 0 18 17.7', 'M18 21v-3.5h-3.5'],
  coniferCluster: ['M12 3 8.5 10h2l-3 6h9l-3-6h2z', 'M12 16v4.5', 'M6 8.5 3.5 13H5l-2 4h5', 'M6 17v3.5', 'M18 8.5l2.5 4.5H19l2 4h-5', 'M18 17v3.5'],
  sprout: ['M12 21v-8', 'M12 13c0-4.5-3-7-7.5-7 0 4.5 3 7 7.5 7z', 'M12 11c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6z', 'M8 21h8'],
  treeRings: [ring(9), ring(6), ring(3), 'M12 12l6.5-5'],
  logs: [disc(7, 16.5, 3.5), disc(15.5, 16.5, 3.5), disc(11.25, 9.5, 3.5), disc(7, 16.5, 1), disc(15.5, 16.5, 1), disc(11.25, 9.5, 1)],
  growthChart: ['M4 20.5h16', 'M6 20.5V17', 'M10 20.5v-5', 'M14 20.5v-4', 'M18 20.5v-8', 'M5 12.5l4-3.5 3.5 2.5L19 5', 'M15.5 5H19v3.5'],
  binoculars: [disc(6.5, 15.5, 3.5), disc(17.5, 15.5, 3.5), 'M10 15h4', 'M3.5 14 6 6h3l1 8', 'M20.5 14 18 6h-3l-1 8'],
  coniferCheck: ['M10 3 6 10h2.5L5 16.5h10L11.5 10H14z', 'M10 16.5V21', 'M14.5 18.5l2.5 2.5 4.5-5'],
  arrow: ['M4 12h15', 'M14 7l5 5-5 5'],
});

export function introIcon(name, className) {
  const box = svg('svg', { class: 'intro-icon' + (className ? ' ' + className : ''), viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'aria-hidden': 'true', focusable: 'false', 'data-intro-icon': name });
  for (const d of INTRO_ICONS[name] || []) box.append(svg('path', { d }));
  return box;
}

// ---- the panel picture -------------------------------------------------------------------------------------------------
// The full-panel picture plus one invisible data-band="art" marker over each piece of art (used by the layout test to prove no
// text covers the art). All three pictures are requested the first time any page is shown, so Next and Back show them without
// waiting.
export function renderIntroIllustration(page) {
  if (!INTRO_ART[page.illustration]) return null;
  for (const kind of Object.keys(INTRO_ART)) loadIntroArt(kind);
  // No src until the data: URL is ready: the dialog's own panel colour shows meanwhile (no layout jump, no broken-image icon).
  const art = el('img', { class: 'tutorial-intro-art', 'data-intro-art': page.illustration, 'data-intro-state': 'loading', alt: '',
    'aria-hidden': 'true', decoding: 'async', width: String(INTRO_ART_WIDTH), height: String(INTRO_ART_HEIGHT) });
  const layout = INTRO_LAYOUT[page.illustration];
  const bands = layout.art.map((box) => applyStyle(el('div', { class: 'tutorial-intro-band', 'data-band': 'art', 'aria-hidden': 'true' }),
    bandStyle([box[0], box[2]], [box[1], box[3]])));
  const figure = el('figure', { class: 'tutorial-intro-figure', 'data-intro-figure': page.illustration, 'aria-hidden': 'true' }, art, ...bands);
  const entry = introArtCache.get(page.illustration);
  if (entry && entry.state !== 'loading') showIntroArt(art, entry);
  return figure;
}

// ---- the text overlay --------------------------------------------------------------------------------------------------

function band(className, x, y, block, ...children) {
  return applyStyle(el('div', { class: 'tutorial-intro-block ' + className, 'data-intro-block': block }, ...children), bandStyle(x, y));
}

function headBlock(page, layout, title, extra) {
  return band('intro-head', layout.content, layout.head, 'head',
    el('div', { class: 'intro-head-top' }, introIcon('coniferPair', 'intro-mark'),
      el('div', null, el('p', { class: 'intro-eyebrow' }, page.eyebrow), title)),
    el('p', { class: 'intro-lead' }, page.lead),
    ...(extra || []));
}

// Captions centred under each plot: the original heading over the matching clause of the approved caption.
function plotCaptions(page, layout, span) {
  const row = el('div', { class: 'intro-plot-captions' }, ...page.plots.map((plot, i) => applyStyle(
    el('div', { class: 'intro-plot-caption', 'data-intro-plot': String(i + 1) },
      el('p', { class: 'intro-cap-heading' }, plot.heading), el('p', { class: 'intro-cap-text' }, plot.text)),
    { gridColumn: columnOf(i) })));
  return applyStyle(row, { gridTemplateColumns: columnTemplate(layout.columns, span) });
}

// The list items as icon cards (page 1: the four main ideas; page 3: the three "You will" points). Text unchanged.
function iconCards(page) {
  return el('div', { class: 'intro-ideas' },
    el('p', { class: 'intro-list-heading' }, page.listHeading),
    el('ul', { class: 'intro-cards', 'data-intro-cards': String(page.points.length) }, ...page.points.map((point, i) =>
      el('li', { class: 'intro-card', 'data-intro-card': String(i + 1) },
        el('span', { class: 'intro-icon-ring' }, introIcon(page.icons[i])), el('span', { class: 'intro-card-text' }, point)))));
}

// Page 2: one numbered card per photo. Each point is "Title — explanation"; the title sits above the photo and the explanation
// (with its icon) below it. One <ol>, so the five steps stay an ordered list for assistive technology.
function stepCards(page, layout) {
  const span = layout.content;
  const height = layout.steps[1] - layout.steps[0];
  const art = layout.art[0];
  // Rows: number and title down to just above the photo; the photo itself; the explanation below it (all in % of the band).
  const headRow = ((art[1] - 0.4 - layout.steps[0]) / height * 100).toFixed(3) + '%';
  const photoRow = ((art[3] - art[1] + 0.8) / height * 100).toFixed(3) + '%';
  const list = el('ol', { class: 'intro-steps', 'data-intro-steps': String(page.points.length) }, ...page.points.map((point, i) => {
    const cut = point.indexOf(' — ');
    const title = cut > 0 ? point.slice(0, cut) : point;
    const rest = cut > 0 ? point.slice(cut + 3) : '';
    return applyStyle(el('li', { class: 'intro-step', 'data-intro-step': String(i + 1) },
      el('div', { class: 'intro-step-head' }, el('span', { class: 'intro-step-num', 'aria-hidden': 'true' }, String(i + 1)),
        el('strong', { class: 'intro-step-title' }, title)),
      el('div', { class: 'intro-step-photo', 'aria-hidden': 'true' }),
      el('div', { class: 'intro-step-body' }, introIcon(page.icons[i]), el('p', { class: 'intro-step-text' }, rest))),
    { gridColumn: columnOf(i), gridTemplateRows: headRow + ' ' + photoRow + ' 1fr' });
  }));
  applyStyle(list, { gridTemplateColumns: columnTemplate(layout.columns, span) });
  return band('intro-steps-band', span, layout.steps, 'steps', list);
}

// Builds every overlay element of one page. title and note are the dialog's existing #tutorial-opening-title and
// #tutorial-opening-note elements (moved into the head and footer); the navigation and page-3 choices are added by runner.js.
export function renderIntroOverlay(page, title, note) {
  const layout = INTRO_LAYOUT[page.illustration];
  const parts = [renderIntroIllustration(page)];
  if (page.illustration === 'progression') {
    parts.push(headBlock(page, layout, title));
    parts.push(band('intro-below', layout.content, layout.below, 'below',
      plotCaptions(page, layout, layout.content),
      el('p', { class: 'intro-caption', 'data-intro-caption': '' }, page.caption),
      iconCards(page)));
  } else if (page.illustration === 'cycle') {
    parts.push(headBlock(page, layout, title, [
      el('p', { class: 'intro-caption', 'data-intro-caption': '' }, el('strong', null, page.listHeading), ' ', page.caption)]));
    parts.push(stepCards(page, layout));
  } else {
    parts.push(headBlock(page, layout, title));
    const b = layout.between;
    parts.push(band('intro-between', [b[0], b[2]], [b[1], b[3]], 'between',
      el('div', { class: 'intro-between-arrows' }, introIcon('arrow'), introIcon('cycle', 'intro-between-cycle'), introIcon('arrow')),
      el('p', { class: 'intro-cap-heading' }, page.between.heading),
      el('p', { class: 'intro-cap-text' }, page.between.text)));
    parts.push(band('intro-below', layout.content, layout.below, 'below', plotCaptions(page, layout, layout.content), iconCards(page)));
  }
  // The footer spans the panel (its divider line runs under the buttons too); multi.css keeps its text clear of the buttons.
  parts.push(band('intro-foot', layout.content, layout.foot, 'foot', el('span', { class: 'intro-foot-mark' }, introIcon('book')),
    el('div', { class: 'intro-foot-text' }, page.footer ? el('p', { class: 'intro-footer' }, page.footer) : null, note)));
  return parts;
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
