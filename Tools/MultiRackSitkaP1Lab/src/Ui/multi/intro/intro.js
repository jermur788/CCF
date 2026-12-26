// Page 0 shows loading progress. The two painted pages after it always end at the Starting Menu. Page 3 is the Scenario 1
// briefing: it is never part of the opening, and shows only when main.js sends 'intro-briefing' after the player has chosen
// Start (or Restart) Scenario 1 on the Starting Menu. It ends with 'briefing-begin' or 'briefing-back'.
// This module only shows and hides #intro-screen and the loading screen (#opening-veil, see "The loading screen" below). It
// never calls an api/multi/* route and never reads or writes simulation state, so closing it leaves the simulator exactly as
// it would have loaded without an introduction.
//
// The document policy is img-src data:, no font-src and no inline code, so both kinds of asset are fetched from the
// same origin and handed to the page as bytes: each painting becomes a data: URL, each font a FontFace built from an
// ArrayBuffer (no font URL is ever requested by CSS).

// Each painting is matched to its <img data-intro-art="N"> by page number: 0 is the opening title, 1–3 the introduction.
const ART = [
  { page: 0, route: 'multi/intro/art/ccf-intro-page-0-title-2560x1440.webp' },
  { page: 1, route: 'multi/intro/art/ccf-intro-page-1-2560x1440.webp' },
  { page: 2, route: 'multi/intro/art/ccf-intro-page-2-2560x1440.webp' },
  { page: 3, route: 'multi/intro/art/ccf-intro-page-3-2560x1440.webp' },
];

const FONT_FILES = [
  { family: 'Newsreader', route: 'multi/intro/fonts/newsreader-latin-roman.woff2', descriptors: { style: 'normal', weight: '200 800' } },
  { family: 'Newsreader', route: 'multi/intro/fonts/newsreader-latin-italic.woff2', descriptors: { style: 'italic', weight: '200 800' } },
  { family: 'Figtree', route: 'multi/intro/fonts/figtree-latin.woff2', descriptors: { style: 'normal', weight: '300 900' } },
];

function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function loadPainting(dialog, { page, route }, signal) {
  const response = await fetch(route, { signal });
  if (!response.ok) throw new Error('painting ' + page + ' returned ' + response.status);
  const image = dialog.querySelector('[data-intro-art="' + page + '"]');
  const src = await readAsDataUrl(await response.blob());
  signal.throwIfAborted();
  // The loading screen and Starting Menu reuse the title and first painting respectively.
  const copies = document.querySelectorAll('[data-intro-art-copy="' + page + '"]');
  for (const target of [image, ...copies]) {
    target.addEventListener('error', () => target.removeAttribute('src'), { once: true });
    target.src = src;
  }
  // Warm the actual image while its page is hidden. The sync hint also covers a click
  // during decoding or a later visit after the browser has evicted the decoded pixels.
  await image.decode();
}

async function preparePainting(dialog, painting) {
  // A stalled fetch or decoder must not hold the progress bar forever. Navigation never waits here.
  const controller = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('painting ' + painting.page + ' timed out'));
    }, 10000);
  });
  try {
    await Promise.race([loadPainting(dialog, painting, controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
    loadStepSettled();
  }
}

async function loadFont(file) {
  const response = await fetch(file.route);
  if (!response.ok) throw new Error(file.route + ' returned ' + response.status);
  const face = new FontFace(file.family, await response.arrayBuffer(), file.descriptors);
  await face.load();
  document.fonts.add(face);
}

// A failed asset must not break the introduction: the stage keeps its fallback background and the text still works.
function noteFailures(dialog, kind, results) {
  if (!results.some((result) => result.status === 'rejected')) return;
  const failed = dialog.dataset.introError ? dialog.dataset.introError.split(' ') : [];
  if (!failed.includes(kind)) failed.push(kind);
  dialog.dataset.introError = failed.join(' ');
}

// The whole /multi workspace shares these three faces, not just the introduction. The first call starts the fetches; every
// later call gets the same promise, so the fonts are requested once per page load. It never rejects: it resolves to the
// allSettled results, and a failed face simply leaves the page on the fallback system fonts named in the stylesheets.
let bundledFonts = null;
export function ensureBundledFonts() {
  if (!bundledFonts) {
    bundledFonts = typeof FontFace === 'function' && typeof document !== 'undefined' && document.fonts
      ? Promise.allSettled(FONT_FILES.map((file) => loadFont(file)))
      : Promise.resolve([{ status: 'rejected', reason: new Error('FontFace is not available') }]);
  }
  return bundledFonts;
}

// The title's loading bar counts real work, one step each: every painting, the typefaces and the page's first woodland read
// (main.js reports that one through openingReadSettled). A failed item counts as settled too, because the introduction and
// the page both carry on without it, so the bar always reaches its finished state.
const LOAD_STEPS = ART.length + 2;
let settledSteps = 0;
function loadStepSettled() {
  settledSteps += 1;
  renderStartupProgress();
}
function renderStartupProgress() {
  const bar = document.getElementById('intro-progress');
  if (bar) {
    bar.value = settledSteps;
    if (settledSteps >= LOAD_STEPS) document.getElementById('intro-progress-label').textContent = 'Ready';
  }
  // The loading screen counts the same start-up steps while it is showing the start-up.
  const veil = document.getElementById(LOADING_SCREEN_ID);
  const veilBar = document.getElementById('opening-progress');
  if (veil && veilBar && veil.dataset.loadingReason === 'startup') {
    veilBar.max = LOAD_STEPS;
    veilBar.value = settledSteps;
  }
}
export const openingReadSettled = loadStepSettled;

function loadAssets(dialog) {
  Promise.allSettled(ART.map((painting) => preparePainting(dialog, painting)))
    .then((results) => noteFailures(dialog, 'art', results));
  ensureBundledFonts()
    .then((results) => noteFailures(dialog, 'fonts', results));
  ensureBundledFonts().then(loadStepSettled);
}

// ---- The loading screen ----------------------------------------------------------------------------------------------------
// The one loading screen of the /multi page: #opening-veil in multi.html, the approved V4e title painting (page 0's art,
// multi/intro/art/ccf-intro-page-0-title-2560x1440.webp) behind the title lockup and one status line with a progress bar.
// multi.html shows it from the first paint, before any script runs (the painting arrives as soon as this module has read it;
// until then the dark stage colour and the title stand in, never a blank page). main.js decides when it is needed (start-up,
// Scenario 1's start, every 3D walk and the 2.5D stand's preparation) and when it may come down; this module only draws it.
// Its status line is a polite live region, so each new status is read out; the bar is indeterminate except at start-up,
// where it counts the same steps as page 0.
const LOADING_SCREEN_ID = 'opening-veil';

export function showLoadingScreen(status, reason) {
  const veil = document.getElementById(LOADING_SCREEN_ID);
  if (!veil) return;
  // A screen that is already up keeps its quote; a screen coming up picks the next one.
  if (veil.hidden || !currentQuote) showNextQuote();
  veil.dataset.loadingReason = reason || 'loading';
  const bar = document.getElementById('opening-progress');
  if (bar && reason !== 'startup') bar.removeAttribute('value');
  if (reason === 'startup') renderStartupProgress();
  if (status) setLoadingScreenStatus(status);
  veil.setAttribute('aria-busy', 'true');
  veil.hidden = false;
}

export function setLoadingScreenStatus(status) {
  const note = document.getElementById('opening-veil-status');
  if (note && status && note.textContent !== status) note.textContent = status;
}

export function hideLoadingScreen() {
  const veil = document.getElementById(LOADING_SCREEN_ID);
  if (!veil) return;
  veil.hidden = true;
  veil.removeAttribute('aria-busy');
  delete veil.dataset.loadingReason;
}

export function loadingScreenShown() {
  const veil = document.getElementById(LOADING_SCREEN_ID);
  return Boolean(veil && !veil.hidden);
}

// ---- Forestry quotes ---------------------------------------------------------------------------------------------------
// One quote per loading or 3D transition screen, from the data-only bank in ../forestry-quotes.js. The first launch ever
// always shows the Morozov entry; after that each new screen picks at random, never the same quote twice in a row when the
// bank has two or more. The choice is remembered in localStorage (QUOTE_STORAGE_KEY); if storage is blocked or holds
// anything unexpected the page still works, and treats the launch as a first one. A screen never swaps its quote while it is
// showing: only showLoadingScreen on a hidden screen, the start-up and a replayed introduction pick a new one.
export const QUOTE_STORAGE_KEY = 'ccf.multi.forestry-quotes.v1';
const FIRST_QUOTE_AUTHOR = 'Morozov';

function usableQuotes(quotes) {
  return (Array.isArray(quotes) ? quotes : []).filter((quote) => quote && typeof quote.text === 'string' &&
    quote.text.trim() !== '' && typeof quote.attribution === 'string');
}

// Reads what the last launch remembered. Anything unreadable counts as "never shown".
export function readQuoteMemory(storage) {
  try {
    const raw = storage ? storage.getItem(QUOTE_STORAGE_KEY) : null;
    const value = raw ? JSON.parse(raw) : null;
    if (value && value.firstShown === true && (value.last === null || typeof value.last === 'string')) {
      return { firstShown: true, last: value.last };
    }
  } catch { /* blocked or corrupt storage: fall through */ }
  return { firstShown: false, last: null };
}

export function writeQuoteMemory(storage, quote) {
  const memory = { firstShown: true, last: quote ? quote.text : null };
  try { if (storage) storage.setItem(QUOTE_STORAGE_KEY, JSON.stringify(memory)); } catch { /* storage blocked */ }
  return memory;
}

// Pure choice (unit-tested): the Morozov entry on a first launch, otherwise any quote except the one shown last. A last
// quote that has since been removed from the bank simply rules nothing out. Returns null for an empty bank.
export function chooseQuote(quotes, memory, random = Math.random) {
  const pool = usableQuotes(quotes);
  if (!pool.length) return null;
  if (!memory || memory.firstShown !== true) return pool.find((quote) => quote.attribution.includes(FIRST_QUOTE_AUTHOR)) || pool[0];
  if (pool.length === 1) return pool[0];
  const others = pool.filter((quote) => quote.text !== memory.last);
  const choices = others.length ? others : pool;
  const index = Math.min(choices.length - 1, Math.max(0, Math.floor(Number(random()) * choices.length) || 0));
  return choices[index];
}

function quoteStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

let quoteMemory = null; // this page's copy, so rotation still works when storage is blocked
let quoteBank = []; // handed over by main.js (useQuoteBank), so this module stays free of imports
let currentQuote = null;

function renderQuote(quote) {
  if (typeof globalThis.document?.querySelectorAll !== 'function') return;
  for (const block of document.querySelectorAll('[data-forestry-quote]')) {
    const text = block.querySelector('[data-quote-text]');
    const by = block.querySelector('[data-quote-attribution]');
    if (text && text.textContent !== (quote ? quote.text : '')) text.textContent = quote ? quote.text : '';
    if (by && by.textContent !== (quote ? quote.attribution : '')) by.textContent = quote ? quote.attribution : '';
    block.hidden = !quote;
    if (quote) block.dataset.quoteAuthor = quote.attribution; else delete block.dataset.quoteAuthor;
  }
}

// Picks the next quote for a screen that is about to show, remembers it and draws it on every quote block.
export function showNextQuote() {
  const storage = quoteStorage();
  if (!quoteMemory) quoteMemory = readQuoteMemory(storage);
  const quote = chooseQuote(quoteBank, quoteMemory);
  if (quote) quoteMemory = writeQuoteMemory(storage, quote);
  currentQuote = quote;
  renderQuote(quote);
  return quote;
}

// The quote now on screen (both the loading screen and page 0 show the same one), or null.
export function shownQuote() {
  return currentQuote;
}

// main.js hands over the bank (../forestry-quotes.js) as its very first statement, well before the simulator has finished
// loading, and the start-up screen gets its quote at once.
export function useQuoteBank(quotes) {
  quoteBank = usableQuotes(quotes);
  showStartupQuote();
}

function showStartupQuote() {
  if (typeof globalThis.document?.getElementById !== 'function' || currentQuote) return;
  const veil = document.getElementById(LOADING_SCREEN_ID);
  if (veil && !veil.hidden) showNextQuote();
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// multi.html still holds the earlier three-page markup. These are the only differences, made before the dialog is shown.
function prepareMarkup(dialog) {
  const page = (number) => dialog.querySelector('[data-intro-page="' + number + '"]');

  // Title: one line per word, so that each can start further right than the one above (intro.css). The heading still reads
  // "The Continuous Cover Forester".
  const words = page(0).querySelector('.t-main');
  words.replaceWith(make('span', 't-main t-continuous', 'Continuous '), make('span', 't-main t-cover', 'Cover '));

  const loading = make('div', 'title-load');
  const label = make('label', '', 'Loading the simulator…');
  label.id = 'intro-progress-label';
  label.htmlFor = 'intro-progress';
  const bar = make('progress');
  bar.id = 'intro-progress';
  bar.max = LOAD_STEPS;
  bar.value = settledSteps;
  loading.append(label, bar);
  page(0).querySelector('.title0').after(loading);

  // The loading screen (#opening-veil) is in multi.html with its painting slot and loading line, so it is in the very first
  // paint. Its title is page 0's prepared heading, copied here, so the lockup has one source; page 0 and the loading screen
  // also share intro.css, the painting (data-intro-art-copy="0") and the start-up count.
  const veilLoad = document.querySelector('#opening-veil .title-load');
  if (veilLoad && !veilLoad.parentElement.querySelector('.title0')) {
    veilLoad.before(page(0).querySelector('.title0').cloneNode(true));
  }

  for (const number of [1, 2]) {
    const dots = page(number).querySelector('.pips');
    dots.before(make('span', 'page-count', number + ' of 2'));
  }
}

export function initIntro() {
  const dialog = document.getElementById('intro-screen');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  prepareMarkup(dialog);
  const pages = Array.from(dialog.querySelectorAll('[data-intro-page]'));
  const briefing = pages[3];
  let current = pages[0];

  function showPage(page) {
    current = page;
    for (const other of pages) other.hidden = other !== page;
    dialog.setAttribute('aria-label', page === pages[0] ? 'Loading the simulator' : page === briefing ? 'Scenario 1 briefing' : 'CCF Introduction');
    page.querySelector('[data-intro-next], [data-intro-begin], [data-briefing-begin]').focus();
  }

  function goBack() {
    if (current === briefing) leaveBriefing('briefing-back');
    else if (current !== pages[0]) showPage(pages[pages.indexOf(current) - 1]);
  }

  // Neither way out of the briefing changes anything here: main.js starts Scenario 1 or returns to the Starting Menu, which
  // stays open underneath.
  function leaveBriefing(outcome) {
    dialog.close();
    dialog.dispatchEvent(new CustomEvent(outcome));
  }

  // The end of the opening closes the introduction and tells the page (main.js opens the Starting Menu). It sends no request.
  function begin() {
    dialog.dataset.introActive = 'false';
    dialog.close();
    const heading = document.getElementById('map-heading');
    if (heading) heading.focus();
    dialog.dispatchEvent(new CustomEvent('intro-begin'));
  }

  // "Replay the introduction" (Starting Menu): the opening again from the title. It ends at the Starting Menu as before.
  dialog.addEventListener('intro-replay', () => {
    if (dialog.open) return;
    if (!loadingScreenShown()) showNextQuote();
    dialog.dataset.introActive = 'true';
    dialog.showModal();
    showPage(pages[0]);
  });

  // Start or Restart Scenario 1 (main.js): the briefing over the Starting Menu, before anything about Scenario 1 starts.
  dialog.addEventListener('intro-briefing', () => {
    if (dialog.open) return;
    dialog.showModal();
    showPage(briefing);
  });

  dialog.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-intro-next')) showPage(pages[pages.indexOf(current) + 1]);
    else if (button.hasAttribute('data-intro-back')) goBack();
    else if (button.hasAttribute('data-intro-begin')) begin();
    else if (button.hasAttribute('data-briefing-back')) leaveBriefing('briefing-back');
    else if (button.hasAttribute('data-briefing-begin')) leaveBriefing('briefing-begin');
  });

  // Escape is handled here rather than left to the dialog: on the opening title it must do nothing, and elsewhere it goes
  // Back. It stops here, or the page would also apply it to the Starting Menu under the dialog.
  // Cancelling the key press also stops Chromium closing the dialog on a repeated, unconfirmed Escape.
  // A held Enter repeats: it must not run on from the button that opened a page to the next page's button.
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) goBack();
  });
  dialog.addEventListener('cancel', (event) => event.preventDefault());
  dialog.addEventListener('close', () => { dialog.dataset.introActive = 'false'; });

  // The tutorial runner reads introActive on its first render, so it is set before anything else can run.
  dialog.dataset.introActive = 'true';
  loadAssets(dialog);
  dialog.showModal();
  // Durable record that the painted intro was the startup presentation. Unlike introActive it is never cleared, so the
  // older tutorial opening stays suppressed even if Begin is pressed before the simulator's first render arrives.
  dialog.dataset.introShown = 'true';
  showPage(pages[0]);
}
