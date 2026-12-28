import { renderLocalBackdrop } from './maplibre/adapter.js';
import { GUARDRAIL7_FORBIDDEN_RE } from './maplibre/imagery-policy.js';
import { areasBounds } from './maplibre/frame-projector.js';
import { checkWebMercatorFootprint, createGeoAnchorBridge, validateGeoAnchor } from './maplibre/geo-anchor.js';

const KEY = 'ccf.map-backdrop';
const NO_LOCATION = 'No map location set. Showing Clean Woodland.';
const NO_IMAGE = 'No imagery loaded. Choose a JPEG or PNG and its location file together.';
const DISPLAY_FAILED = 'The map display could not start. Showing Clean Woodland.';
const BAD_IMAGE = 'The image could not be read. Choose a valid JPEG or PNG.';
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

// Read at most 1 MiB and 512 segments, including the first scan header. Only a
// complete frame can supply dimensions. Never follow offsets inside EXIF data.
function jpegSource(file, bytes) {
  let pos = 2, keepFrom = 0, w, h, components;
  const parts = [];
  for (let count = 0; count < 512 && pos < bytes.byteLength; count++) {
    const start = pos;
    if (bytes.getUint8(pos++) !== 0xff) break;
    while (pos < bytes.byteLength && bytes.getUint8(pos) === 0xff) pos++;
    if (pos + 3 > bytes.byteLength) break;
    const marker = bytes.getUint8(pos++);
    const length = bytes.getUint16(pos);
    const end = pos + length;
    if (length < 2 || end > bytes.byteLength) break;

    if (marker === 0xe1) {
      // Remove APP1 from the decode copy. The browser must use the stored rows
      // and columns, even when a camera asks viewers to rotate or mirror them.
      parts.push(file.slice(keepFrom, start));
      keepFrom = end;
    } else if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (components || length < 8 || bytes.getUint8(pos + 2) !== 8) break;
      h = bytes.getUint16(pos + 3);
      w = bytes.getUint16(pos + 5);
      components = bytes.getUint8(pos + 7);
      if (![1, 3, 4].includes(components) || length !== 8 + 3 * components) break;
    } else if (marker === 0xda) {
      if (!components || length < 6 || end >= file.size) break;
      const channels = bytes.getUint8(pos + 2);
      if (!channels || channels > components || length !== 6 + 2 * channels) break;
      parts.push(file.slice(keepFrom));
      return { w, h, source: new Blob(parts, { type: 'image/jpeg' }) };
    } else if (!(marker >= 0xe0 && marker <= 0xef) && ![0xc4, 0xdb, 0xdd, 0xfe].includes(marker)) {
      break; // Unrecognised frame type, standalone marker or image end before a scan.
    }
    pos = end;
  }
  throw new FileProblem(BAD_IMAGE);
}

// Keep pixel, transparency and colour chunks only. An orientation can live in
// eXIf or a text profile. Never parse or inflate metadata to find it.
const PNG_CHUNKS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'sRGB', 'gAMA', 'cHRM', 'iCCP', 'cICP']);

function pngSource(buffer) {
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    return value;
  });
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const parts = [bytes.subarray(0, 8)];
  let pos = 8, dataBytes = 0, previous, seenData = false;
  for (let count = 0; count < 8192 && pos + 12 <= bytes.length; count++) {
    const length = view.getUint32(pos);
    const crcOffset = pos + 8 + length;
    if (crcOffset + 4 > bytes.length) break;
    const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    if (!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(type) || (type === 'IHDR') !== (pos === 8)) break;
    let crc = 0xffffffff;
    for (let i = pos + 4; i < crcOffset; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
    if ((~crc >>> 0) !== view.getUint32(crcOffset)) break;
    if (type === 'IDAT') {
      if (seenData && previous !== 'IDAT') break;
      seenData = true;
      dataBytes += length;
    }
    const end = crcOffset + 4;
    if (PNG_CHUNKS.has(type)) parts.push(bytes.subarray(pos, end));
    else if (/^[A-Z]/.test(type)) break; // Unknown critical chunk.
    if (type === 'IEND') {
      if (length || !dataBytes || end !== bytes.length) break;
      return new Blob(parts, { type: 'image/png' });
    }
    previous = type;
    pos = end;
  }
  throw new FileProblem(BAD_IMAGE);
}

export async function checkImage(file, limit) {
  if (!file || !file.size) throw new FileProblem(BAD_IMAGE);
  if (file.size > 24 * 1024 * 1024) throw new FileProblem('Choose an image no larger than 24 MB.');
  const header = new DataView(await file.slice(0, 24).arrayBuffer());
  let w, h, source;
  if (header.byteLength === 24 && header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a &&
      header.getUint32(8) === 13 && header.getUint32(12) === 0x49484452) {
    w = header.getUint32(16);
    h = header.getUint32(20);
  } else if (header.byteLength >= 2 && header.getUint16(0) === 0xffd8) {
    const bytes = new DataView(await file.slice(0, 1024 * 1024).arrayBuffer());
    ({ w, h, source } = jpegSource(file, bytes));
  } else {
    throw new FileProblem(BAD_IMAGE);
  }
  if (!w || !h || Math.max(w, h) > 8192 || w * h > 16777216) throw new FileProblem('Choose a smaller image (up to 16 megapixels and 8192 pixels per side).');
  if (limit < 1536) throw new FileProblem(DISPLAY_FAILED);
  if (!source) source = pngSource(await file.arrayBuffer());
  const scale = Math.min(1, limit / Math.max(w, h), 4096 / Math.max(w, h));
  return { source, width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

async function readPair(files, binding, stand, limit) {
  const json = files.find((f) => /\.json$/i.test(f.name));
  const image = files.find((f) => /\.(png|jpe?g)$/i.test(f.name));
  if (!json) throw new FileProblem('No location file. Choose the JSON file with the image.');
  if (json.size > 8192) throw new FileProblem('Choose a location file no larger than 8 KB.');
  let data;
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await json.arrayBuffer())); } catch { throw new FileProblem(BAD_LOCATION); }
  const location = locationFor(data, binding, stand);
  if (!image) throw new FileProblem(files.length === 1 ? NO_IMAGE : BAD_IMAGE);
  if (files.length !== 2) throw new FileProblem('Choose just one image and one location file.');
  const { source, width, height } = await checkImage(image, limit);
  const bitmap = await createImageBitmap(source, { resizeWidth: width, resizeHeight: height });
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
  let reading, preparing, unavailable = false;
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
    preparing = null;
  }
  // The chosen files belong to the woodland. A style change can cancel a
  // MapLibre render, but the file read still finishes under the latest style.
  async function load(selection) {
    if (unavailable) return;
    cancel();
    reading = selection;
    message('Reading the image and location file…');
    const racks = areas();
    const binding = { sourceId: woodland, geometryDigest: JSON.stringify(racks.map((a) => a.polygon)) };
    let candidate;
    try {
      candidate = await readPair(selection, binding, areasBounds(racks), renderer.backdropLimit());
    } catch (error) {
      if (reading !== selection) return;
      reading = null;
      message(error instanceof FileProblem ? error.message : BAD_IMAGE);
      return;
    }
    if (reading !== selection) return;
    reading = null;
    show(candidate);
  }
  async function show(candidate = preparing || pair) {
    if (unavailable) return;
    if (reading) {
      if (style.value === 'clean') {
        snapshot = null;
        paint();
      }
      return;
    }
    cancel();
    if (style.value === 'clean' || !candidate) {
      pair = candidate;
      snapshot = null;
      message(pair ? 'Imagery ready. Choose Satellite / Map Backdrop.' : style.value === 'clean' ? '' : NO_LOCATION);
    } else {
      const request = new AbortController();
      pending = request;
      preparing = candidate;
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
      preparing = null;
      pending = null;
    }
    paint();
  }
  element('load').addEventListener('click', () => files.click());
  files.addEventListener('change', () => {
    const chosen = Array.from(files.files);
    files.value = '';
    if (chosen.length) load(chosen);
  });
  style.addEventListener('change', () => {
    remember(window, style.value, slider.valueAsNumber);
    show();
  });
  slider.addEventListener('input', () => {
    remember(window, style.value, slider.valueAsNumber);
    paint();
  });
  function reset() {
    cancel();
    reading = null;
    pair = null;
    snapshot = null;
    paint();
  }
  return {
    bind(sessionId) {
      if (unavailable || woodland === sessionId) return;
      woodland = sessionId;
      reset();
      message(style.value === 'clean' ? '' : NO_LOCATION);
    },
    standUnavailable() {
      unavailable = true;
      drawn = false; // The stand owns disposal. Do not draw again on the lost context.
      reset();
      message('Reload the woodland to use the map backdrop.');
    },
  };
}
