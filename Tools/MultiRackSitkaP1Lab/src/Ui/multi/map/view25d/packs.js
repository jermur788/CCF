// Page cache of original packed bytes and decoded images. GPU resources belong to the mounted renderer.
const buffers = new Map();
const requests = new Map();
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

function textureBytes(file) {
  return bytesOf(file.pack).subarray(file.offset, file.offset + file.bytes);
}

export function uriLength(file) {
  return 13 + file.mime.length + 4 * Math.ceil(file.bytes / 3);
}

// CSP allows data: images only. Keep this conversion off the normal bitmap path.
export function textureUri(file) {
  const bytes = textureBytes(file);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return 'data:' + file.mime + ';base64,' + btoa(chunks.join(''));
}

function decodeImage(file, key) {
  if (typeof createImageBitmap === 'function') {
    // All supplied maps use glTF UVs (flipY false) and straight alpha. Three sets sRGB only on colour maps.
    const blob = new Blob([textureBytes(file)], { type: file.mime });
    return createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      try {
        if (img.decode) await img.decode();
        resolve(img);
      } catch (error) { reject(error); }
    };
    img.onerror = () => reject(new Error('embedded texture ' + key + ' failed to decode'));
    img.src = textureUri(file);
  });
}

// Start image decodes as each response arrives, overlapping CPU mesh unpacking and the remaining transfers.
export function loadPack(name, textures, unpack) {
  if (!requests.has(name)) {
    const task = fetch(packUrl(name)).then(async response => {
      if (!response.ok) throw new Error('Woodland pack failed: ' + name);
      const bytes = new Uint8Array(await response.arrayBuffer());
      const files = Object.entries(textures).filter(([, t]) => t.file.pack === name);
      if (bytes.length !== Math.max(...files.map(([, { file }]) => file.offset + file.bytes))) throw new Error('Incomplete pack: ' + name);
      buffers.set(name, bytes);
      await Promise.all([
        ...files.map(async ([key, { file }]) => { file.image = await decodeImage(file, key); }),
        Promise.resolve().then(unpack),
      ]);
    }).catch(error => {
      requests.delete(name);
      buffers.delete(name);
      throw error;
    });
    requests.set(name, task);
  }
  return requests.get(name);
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
