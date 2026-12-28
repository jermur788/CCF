// A picture of what the owner sees, for the assistant: this page and the game page inside it, drawn again by the browser. It
// can hold nothing but the workbench: no other tab, window or part of the desktop. Browsers do not let a page photograph
// itself, so each document is copied (styles, map picture, typed text and scroll positions included) into an SVG image and
// painted on a canvas.

const LONGEST_SIDE = 1920;
const TIME_LIMIT_MS = 10000;
const SVG = 'http://www.w3.org/2000/svg';

// The game page adds these from script, so its stylesheets do not name the files (multi/intro/intro.js).
const GAME_FONTS = [
  ['Newsreader', 'normal', '200 800', 'newsreader-latin-roman.woff2'],
  ['Newsreader', 'italic', '200 800', 'newsreader-latin-italic.woff2'],
  ['Figtree', 'normal', '300 900', 'figtree-latin.woff2'],
];
let gameFonts = null;

/** The current view as { blob, url }: a JPEG for the server and the same picture as a data: URL for the chat. */
export async function captureView() {
  let timer = 0;
  const limit = new Promise((_, reject) => { timer = window.setTimeout(() => reject(new Error('the picture took too long')), TIME_LIMIT_MS); });
  try {
    return await Promise.race([draw(), limit]);
  } finally {
    window.clearTimeout(timer);
  }
}

async function draw() {
  const frame = document.getElementById('game');
  const inner = frame.contentDocument;
  gameFonts ||= loadGameFonts();
  const game = await paint(inner, await gameFonts, null);
  const page = await paint(document, '', { frame, picture: game.toDataURL('image/webp', 0.95) });
  const url = page.toDataURL('image/jpeg', 0.88);
  return { url, blob: await new Promise((resolve, reject) => page.toBlob((b) => (b ? resolve(b) : reject(new Error('no picture'))), 'image/jpeg', 0.88)) };
}

async function paint(doc, extraCss, framed) {
  const view = doc.defaultView;
  const width = view.innerWidth;
  const height = view.innerHeight;
  const root = document.createElementNS(SVG, 'svg');
  // Rules on :root and rem sizes belong to the outermost element, which here is the SVG.
  for (const { name, value } of doc.documentElement.attributes) if (name !== 'id' && name !== 'xmlns') root.setAttribute(name, value);
  root.setAttribute('width', width);
  root.setAttribute('height', height);
  root.style.fontSize = view.getComputedStyle(doc.documentElement).fontSize;
  const style = document.createElementNS(SVG, 'style');
  style.textContent = extraCss + cssOf(doc) + '\n*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }';
  const holder = document.createElementNS(SVG, 'foreignObject');
  holder.setAttribute('width', '100%');
  holder.setAttribute('height', '100%');
  holder.append(copy(doc.documentElement, view, framed));
  root.append(style, holder);

  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(root));
  await image.decode();
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function cssOf(doc) {
  return [...doc.styleSheets].map((sheet) => [...sheet.cssRules].map((rule) => rule.cssText).join('\n')).join('\n');
}

// A copy of one element as it looks now. Hidden parts are left empty (the position of their neighbours stays the same).
function copy(node, view, framed) {
  if (node.nodeType === 3) return node.cloneNode();
  if (node.nodeType !== 1 || /^(script|head|noscript|template)$/i.test(node.localName)) return null;
  const look = view.getComputedStyle(node);
  if (node.localName === 'canvas') return picture(node, look, node.width && node.height ? node.toDataURL('image/webp', 0.95) : '');
  if (framed && node === framed.frame) return picture(node, look, framed.picture);
  const twin = node.cloneNode(false);
  if (look.display === 'none' && !node.querySelector('symbol, defs')) return twin;
  if (node.localName === 'textarea') { twin.textContent = node.value; return twin; }
  for (const child of node.childNodes) {
    const made = copy(child, view, framed);
    if (made) twin.append(made);
  }
  if (node.localName === 'input') {
    if (node.type !== 'password') twin.setAttribute('value', node.value);
    twin.toggleAttribute('checked', node.checked);
    drawControl(node, twin, look);
  }
  if (node.localName === 'option') twin.toggleAttribute('selected', node.selected);
  if (node.matches('dialog[open]') && look.position === 'fixed') {
    // An open dialog is drawn above everything, which a copy is not unless it says so.
    Object.assign(twin.style, { position: 'fixed', zIndex: '2147483647' });
  } else if (node.hasAttribute('popover') && node.matches(':popover-open')) {
    twin.removeAttribute('popover');
    Object.assign(twin.style, { position: 'fixed', zIndex: '2147483647', inset: 'auto', margin: '0', left: node.getBoundingClientRect().left + 'px', top: node.getBoundingClientRect().top + 'px' });
  }
  // A scrolled box: move its content up by the same amount.
  const first = node.scrollTop > 0 && [...node.children].findIndex((child) => view.getComputedStyle(child).display !== 'none');
  if (first !== false && first >= 0) {
    const moved = [...twin.children][first];
    if (moved?.style) moved.style.setProperty('margin-top', (parseFloat(view.getComputedStyle(node.children[first]).marginTop) || 0) - node.scrollTop + 'px', 'important');
  }
  return twin;
}

// Firefox leaves tick boxes and sliders out of such a picture, so they are drawn here for every browser.
const TICK = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M3 8.5l3.5 3.5L13 4.5" fill="none" stroke="#fff" stroke-width="2.4"/></svg>') + '")';
function drawControl(node, twin, look) {
  const accent = look.accentColor && look.accentColor !== 'auto' ? look.accentColor : '#2f7de1';
  if (node.type === 'checkbox' || node.type === 'radio') {
    Object.assign(twin.style, { appearance: 'none', boxSizing: 'border-box', width: node.offsetWidth + 'px', height: node.offsetHeight + 'px', padding: '0',
      border: '1px solid #8fa39b', borderRadius: node.type === 'radio' ? '50%' : '3px', background: node.checked ? TICK + ' center / contain no-repeat ' + accent : '#2b2a33' });
  } else if (node.type === 'range') {
    const low = Number(node.min || 0);
    const at = 100 * (Number(node.value) - low) / (Number(node.max || 100) - low || 1);
    Object.assign(twin.style, { appearance: 'none', height: node.offsetHeight + 'px', border: '0',
      background: 'radial-gradient(circle at ' + at + '% 50%, #91c6fa 6px, transparent 7px), linear-gradient(#5d7a73, #5d7a73) center / 100% 4px no-repeat' });
  }
}

// The map and the framed game page are drawn already: they go in as pictures of the same size in the same place.
function picture(node, look, src) {
  const image = document.createElement('img');
  for (const name of ['id', 'class', 'hidden']) if (node.hasAttribute(name)) image.setAttribute(name, node.getAttribute(name));
  for (const name of ['display', 'position', 'top', 'left', 'right', 'bottom', 'width', 'height', 'z-index', 'opacity', 'transform', 'margin', 'border', 'border-radius', 'flex', 'grid-area'])
    image.style.setProperty(name, look.getPropertyValue(name));
  image.style.objectFit = 'fill';
  if (src) image.src = src;
  return image;
}

async function loadGameFonts() {
  const faces = await Promise.all(GAME_FONTS.map(async ([family, style, weight, file]) => {
    const response = await fetch('calibration/game/multi/intro/fonts/' + file);
    if (!response.ok) return ''; // the picture falls back to a system font
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      response.blob().then((blob) => reader.readAsDataURL(blob), reject);
    });
    return '@font-face { font-family: "' + family + '"; font-style: ' + style + '; font-weight: ' + weight + '; src: url("' + data + '") format("woff2"); }\n';
  }));
  return faces.join('');
}
