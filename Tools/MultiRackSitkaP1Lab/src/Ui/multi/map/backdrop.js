import { renderLocalBackdrop } from './maplibre/adapter.js';
import { GUARDRAIL7_FORBIDDEN_RE } from './maplibre/imagery-policy.js';
import { areasBounds } from './maplibre/frame-projector.js';
import { checkWebMercatorFootprint, createGeoAnchorBridge, validateGeoAnchor } from './maplibre/geo-anchor.js';

const KEY = 'ccf.map-backdrop';
const NO_LOCATION = 'No map location set. Showing Clean Woodland.';
const NO_IMAGE = 'No imagery loaded. Choose a PNG and its location file together.';
const DISPLAY_FAILED = 'The map display could not start. Showing Clean Woodland.';
const BAD_IMAGE = 'The image could not be read. Choose a valid PNG.';
const BAD_LOCATION = 'Check the location file. It needs a valid map anchor, bounds and credit.';

export function readPreference(page) {
  try {
    const { style, opacity } = JSON.parse(page.sessionStorage.getItem(KEY));
    if (['clean', 'satellite'].includes(style) && Number.isInteger(opacity) && opacity >= 0 && opacity <= 100) {
      return { style, opacity };
    }
  } catch { /* Missing, blocked or damaged storage. */ }
  return { style: 'clean', opacity: 65 };
}

export function remember(page, style, opacity) {
  try { page.sessionStorage.setItem(KEY, JSON.stringify({ style, opacity })); } catch { /* This page still works. */ }
}

class FileProblem extends Error {}

export function locationFor(data, binding, stand) {
  const { geoAnchor, bounds, attribution } = data || {};
  const anchor = { ...geoAnchor, ...binding };
  const { minXM, minZM, maxXM, maxZM } = bounds || {};
  if (!validateGeoAnchor(anchor, binding).valid || ![anchor.localOriginXM, anchor.localOriginZM,
    minXM, minZM, maxXM, maxZM].every(Number.isFinite) || Math.abs(anchor.bearingDeg) > 360 ||
    typeof attribution !== 'string' || !attribution.trim() || attribution.length > 120 ||
    GUARDRAIL7_FORBIDDEN_RE.test(attribution) || /[\u0000-\u001f]/.test(attribution)) {
    throw new FileProblem(BAD_LOCATION);
  }
  const width = maxXM - minXM, height = maxZM - minZM;
  if (Math.min(width, height) < 1 || Math.max(width, height) > 10000 ||
      Math.max(Math.abs(minXM - anchor.localOriginXM), Math.abs(minZM - anchor.localOriginZM)) > 20000 ||
      Math.abs(anchor.heightM || 0) > 10000) throw new FileProblem('Check the image size and distance from the map anchor.');
  if (!stand || minXM >= stand.maxXM || maxXM <= stand.minXM || minZM >= stand.maxZM || maxZM <= stand.minZM) {
    throw new FileProblem('The image bounds miss this woodland.');
  }
  const bridge = createGeoAnchorBridge(anchor, binding);
  if (!checkWebMercatorFootprint(bridge, [bounds, stand]).ok) throw new FileProblem('This location is outside the supported map.');
  return { bridge, bounds, attribution: attribution.trim() };
}

// PNG has fixed unsigned dimensions in the first chunk. Check them before allocating a bitmap.
export async function checkImage(file, limit) {
  if (!file || !file.size) throw new FileProblem(BAD_IMAGE);
  if (file.size > 24 * 1024 * 1024) throw new FileProblem('Choose a PNG no larger than 24 MB.');
  const header = new DataView(await file.slice(0, 24).arrayBuffer());
  if (header.byteLength < 24 || header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a ||
      header.getUint32(8) !== 13 || header.getUint32(12) !== 0x49484452) throw new FileProblem(BAD_IMAGE);
  const w = header.getUint32(16), h = header.getUint32(20);
  if (!w || !h || Math.max(w, h) > 8192 || w * h > 16777216) throw new FileProblem('Choose a smaller PNG (up to 16 megapixels and 8192 pixels per side).');
  if (limit < 1536) throw new FileProblem(DISPLAY_FAILED);
  const scale = Math.min(1, limit / Math.max(w, h), 4096 / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

async function readPair(files, binding, stand, limit) {
  const json = files.find((f) => /\.json$/i.test(f.name));
  const png = files.find((f) => /\.png$/i.test(f.name));
  if (!json) throw new FileProblem('No location file. Choose the JSON file with the PNG.');
  if (json.size > 8192) throw new FileProblem('Choose a location file no larger than 8 KB.');
  let data;
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await json.arrayBuffer())); } catch { throw new FileProblem(BAD_LOCATION); }
  const location = locationFor(data, binding, stand);
  if (!png) throw new FileProblem(files.length === 1 ? NO_IMAGE : BAD_IMAGE);
  if (files.length !== 2) throw new FileProblem('Choose just one PNG and one location file.');
  const { width, height } = await checkImage(png, limit);
  const bitmap = await createImageBitmap(png, { resizeWidth: width, resizeHeight: height });
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    return { ...location, canvas };
  } finally { bitmap.close(); }
}

export function wireBackdrop(renderer, areas) {
  const element = (id) => document.getElementById('backdrop-' + id);
  const style = element('style'), slider = element('opacity'), files = element('files');
  const credit = element('credit'), note = element('note');
  const initial = readPreference(window);
  style.value = initial.style;
  slider.value = initial.opacity;
  let woodland, pair, snapshot, pending, drawn;
  function message(text) {
    note.textContent = text;
    note.hidden = !text;
  }
  function paint() {
    const opacity = slider.valueAsNumber;
    element('percent').value = opacity + '%';
    credit.hidden = !snapshot || !opacity;
    credit.textContent = snapshot ? pair.attribution : '';
    if (snapshot || drawn) renderer.setBackdrop(snapshot, opacity / 100);
    drawn = Boolean(snapshot);
  }
  function cancel() {
    pending?.abort();
    pending = null;
  }
  async function show(selection) {
    cancel();
    const request = new AbortController();
    pending = request;
    let candidate = pair;
    if (selection) {
      const racks = areas();
      const binding = { sourceId: woodland, geometryDigest: JSON.stringify(racks.map((a) => a.polygon)) };
      try {
        candidate = await readPair(selection, binding, areasBounds(racks), renderer.backdropLimit());
      } catch (error) {
        if (!request.signal.aborted) message(error instanceof FileProblem ? error.message : BAD_IMAGE);
        return;
      }
      if (request.signal.aborted) return;
    }
    if (style.value === 'clean' || !candidate) {
      pair = candidate;
      snapshot = null;
      message(pair ? 'Imagery ready. Choose Satellite / Map Backdrop.' : style.value === 'clean' ? '' : NO_LOCATION);
    } else {
      message('Preparing the map…');
      try {
        const next = await renderLocalBackdrop(candidate, request.signal);
        if (request.signal.aborted) return;
        snapshot = next;
        pair = candidate;
        message('');
      } catch {
        if (request.signal.aborted) return;
        if (!snapshot) pair = candidate;
        message(snapshot ? 'Could not display the new image. Keeping the current one.' : DISPLAY_FAILED);
      }
    }
    paint();
  }
  element('load').addEventListener('click', () => files.click());
  files.addEventListener('change', () => {
    const chosen = Array.from(files.files);
    files.value = '';
    if (chosen.length) show(chosen);
  });
  style.addEventListener('change', () => {
    remember(window, style.value, slider.valueAsNumber);
    show();
  });
  slider.addEventListener('input', () => {
    remember(window, style.value, slider.valueAsNumber);
    paint();
  });
  return (sessionId) => {
    if (woodland === sessionId) return;
    cancel();
    woodland = sessionId;
    pair = null;
    snapshot = null;
    message(style.value === 'clean' ? '' : NO_LOCATION);
    paint();
  };
}
