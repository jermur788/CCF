// Opening introduction: an opening title screen (page 0) and three painted pages (1-3), shown in a modal dialog while the
// simulator loads behind it.
//
// This module only shows and hides #intro-screen. It never calls an api/multi/* route and never reads or writes
// simulation state, so closing it leaves the simulator exactly as it would have loaded without an introduction.
//
// The document policy is img-src data:, no font-src and no inline code, so both kinds of asset are fetched from the
// same origin and handed to the page as bytes: each painting becomes a data: URL, each font a FontFace built from an
// ArrayBuffer (no font URL is ever requested by CSS).

// Each painting is matched to its <img data-intro-art="N"> by page number: 0 is the opening title, 1-3 the pages after it.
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

async function loadPainting(dialog, { page, route }) {
  const response = await fetch(route);
  if (!response.ok) throw new Error('painting ' + page + ' returned ' + response.status);
  const image = dialog.querySelector('[data-intro-art="' + page + '"]');
  image.src = await readAsDataUrl(await response.blob());
  // UI Redesign Slice 2: the Starting Menu shows page 1's painting as its backdrop; it reuses the same data: URL.
  for (const copy of document.querySelectorAll('[data-intro-art-copy="' + page + '"]')) copy.src = image.src;
}

async function loadFont(file) {
  const response = await fetch(file.route);
  if (!response.ok) throw new Error(file.route + ' returned ' + response.status);
  const face = new FontFace(file.family, await response.arrayBuffer(), file.descriptors);
  await face.load();
  document.fonts.add(face);
}

// A failed asset must not break the introduction: the stage keeps its base colour and the text still works.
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

function loadAssets(dialog) {
  Promise.allSettled(ART.map((painting) => loadPainting(dialog, painting)))
    .then((results) => noteFailures(dialog, 'art', results));
  ensureBundledFonts()
    .then((results) => noteFailures(dialog, 'fonts', results));
}

export function initIntro() {
  const dialog = document.getElementById('intro-screen');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const pages = Array.from(dialog.querySelectorAll('[data-intro-page]'));
  let current = 0;

  function showPage(index) {
    current = index;
    pages.forEach((page, position) => { page.hidden = position !== index; });
    const primary = pages[index].querySelector(index === pages.length - 1 ? '[data-intro-begin]' : '[data-intro-next]');
    if (primary) primary.focus();
  }

  // Begin closes the introduction and tells the page (main.js opens the Starting Menu). It still sends no request.
  function begin() {
    dialog.dataset.introActive = 'false';
    dialog.close();
    const heading = document.getElementById('map-heading');
    if (heading) heading.focus();
    dialog.dispatchEvent(new CustomEvent('intro-begin'));
  }

  // "Replay the introduction" (Starting Menu): the whole sequence again from the opening title; Begin returns to the
  // Starting Menu.
  dialog.addEventListener('intro-replay', () => {
    if (dialog.open) return;
    dialog.dataset.introActive = 'true';
    dialog.showModal();
    showPage(0);
  });

  dialog.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-intro-next') && current < pages.length - 1) showPage(current + 1);
    else if (button.hasAttribute('data-intro-back') && current > 0) showPage(current - 1);
    else if (button.hasAttribute('data-intro-begin')) begin();
  });

  // Escape is handled here rather than left to the dialog: on the opening title it must do nothing, and elsewhere it goes
  // Back.
  // Cancelling the key press also stops Chromium closing the dialog on a repeated, unconfirmed Escape.
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (current > 0) showPage(current - 1);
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
  showPage(0);
}
