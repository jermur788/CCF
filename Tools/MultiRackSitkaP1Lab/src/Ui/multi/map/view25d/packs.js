// Page cache of original packed bytes and decoded images. GPU resources belong to the mounted renderer.
const buffers = new Map();
const requests = new Map();
const failures = new Map();

export function packFailure(name) {
  return failures.get(name);
}
const packUrl = name => new URL('./packs/' + name + '.bin', import.meta.url);

// Offline geometry tools use the same binary views synchronously from disk.
const disk = import.meta.url.startsWith('file:') && globalThis.process?.getBuiltinModule?.('fs');

export function hasPack(name) {
  return Boolean(disk || buffers.has(name));
}

function bytesOf(name) {
  if (disk && !buffers.has(name)) buffers.set(name, disk.readFileSync(packUrl(name)));
  const bytes = buffers.get(name);
  if (!bytes) throw new Error('Woodland pack unavailable: ' + name);
  return bytes;
}

export function meshViews(meta, ranges) {
  const available = Object.entries(ranges).filter(([name]) => hasPack(name));
  if (!available.length) throw new Error('Missing mesh data for ' + meta.format);
  const views = meta.views.map(([kind, offset, length]) => {
    const range = available.find(([, [start, end]]) => offset >= start && offset + length <= end);
    if (!range) return null;
    const [name, [start]] = range;
    const bytes = bytesOf(name);
    const at = bytes.byteOffset + offset - start;
    return kind === 'u16' ? new Uint16Array(bytes.buffer, at, length / 2) : new Int8Array(bytes.buffer, at, length);
  });
  const binaryBytes = available.reduce((sum, [, [start, end]]) => sum + end - start, 0);
  return { views, binaryBytes };
}

// 16-bit packed values back to metres (or UV / colour units), one component at a time. Written as plain strided loops because
// it unpacks millions of values before the first draw; the arithmetic per value is the packers' own, so every bit matches.
export function dequantise(packed, lo, hi, comps) {
  const out = new Float32Array(packed.length);
  for (let c = 0; c < comps; c++) {
    const from = lo[c], range = hi[c] - lo[c];
    for (let i = c; i < packed.length; i += comps) out[i] = from + (packed[i] / 65535) * range;
  }
  return out;
}

function textureBytes(file, bytes = bytesOf(file.pack)) {
  return bytes.subarray(file.offset, file.offset + file.bytes);
}

export function uriLength(file) {
  return 13 + file.mime.length + 4 * Math.ceil(file.bytes / 3);
}

// CSP allows data: images only. Keep this conversion off the normal bitmap path.
export function textureUri(file, source) {
  const bytes = textureBytes(file, source);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return 'data:' + file.mime + ';base64,' + btoa(chunks.join(''));
}

function decodeImage(file, key, source) {
  if (typeof createImageBitmap === 'function') {
    // All supplied maps use glTF UVs (flipY false) and straight alpha. Three sets sRGB only on colour maps.
    const blob = new Blob([textureBytes(file, source)], { type: file.mime });
    return createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      // Some engines reject decode() even though load already delivered a usable image.
      if (img.decode) await img.decode().catch(() => {});
      resolve(img);
    };
    img.onerror = () => reject(new Error('embedded texture ' + key + ' failed to decode'));
    img.src = textureUri(file, source);
  });
}

async function readPack(name, textures, unpack, signal, meshBytes) {
  const response = await fetch(packUrl(name), { signal });
  if (!response.ok) throw new Error('Woodland pack failed: ' + name + ' (' + response.status + ')');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const files = Object.entries(textures).filter(([, t]) => t.file.pack === name);
  if (bytes.length !== Math.max(meshBytes, ...files.map(([, { file }]) => file.offset + file.bytes))) throw new Error('Incomplete pack: ' + name);

  // Other packs can unpack while these images decode. A remount must see all of this pack or none of it.
  const images = await Promise.all(files.map(async ([key, { file }]) => {
    try {
      return await decodeImage(file, key, bytes);
    } catch (error) {
      const label = name === 'pathroad' ? 'paths-road' : name;
      throw new Error(label + ' texture ' + key + ': ' + error.message, { cause: error });
    }
  }));
  if (signal.aborted) {
    for (const image of images) image.close?.();
    return;
  }
  files.forEach(([, { file }], i) => { file.image = images[i]; });
  failures.delete(name);
  buffers.set(name, bytes);
  unpack?.();
}

export function loadPack(name, textures, unpack, meshBytes = 0) {
  if (!requests.has(name)) {
    const controller = new AbortController();
    const { signal } = controller;
    // Image decoding itself cannot be aborted, so also release the waiter on timeout.
    const cancelled = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    const task = Promise.race([readPack(name, textures, unpack, signal, meshBytes), cancelled]).catch(error => {
      failures.set(name, { state: error.cause ? 'failed' : 'unavailable', error: error.message });
      requests.delete(name);
      buffers.delete(name);
      throw error;
    });
    requests.set(name, { task, controller });
  }
  return requests.get(name).task;
}

export function cancelPack(name) {
  if (!buffers.has(name)) requests.get(name)?.controller.abort(new Error('Woodland pack timed out: ' + name));
}

export function cachedImage(cache, key, file) {
  if (cache.has(key)) return cache.get(key);
  const entry = { image: file.image || null };
  cache.set(key, entry);
  entry.promise = entry.image ? Promise.resolve(entry.image) : decodeImage(file, key).then(image => {
    entry.image = image;
    return image;
  }, error => {
    cache.delete(key);
    throw error;
  });
  return entry;
}
