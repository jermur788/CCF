// Pure-Node pixel-by-pixel PNG comparator for BASE vs feature 2.5D screenshots (zero external dependencies).
// Usage: node compare-screenshots.mjs <dirA> <dirB>
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

const [dirA, dirB] = process.argv.slice(2);
if (!dirA || !dirB) {
  console.error('Usage: node compare-screenshots.mjs <dirA> <dirB>');
  process.exit(2);
}

function decodePng(filePath) {
  const buf = readFileSync(filePath);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('Not a PNG: ' + filePath);
  let pos = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idats = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idats.push(data);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format bitDepth=${bitDepth} colorType=${colorType} in ${filePath}`);
  }
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idats));
  const pixels = new Uint8Array(width * height * bpp);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  let inOff = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[inOff++];
    const rowOff = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[inOff++];
      const a = x >= bpp ? pixels[rowOff + x - bpp] : 0;
      const b = y > 0 ? pixels[rowOff - stride + x] : 0;
      const c = y > 0 && x >= bpp ? pixels[rowOff - stride + x - bpp] : 0;
      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paeth(a, b, c)) & 0xff;
      pixels[rowOff + x] = recon;
    }
  }
  return { width, height, bpp, pixels };
}

const filesA = readdirSync(dirA).filter((f) => f.endsWith('.png')).sort();
const filesB = readdirSync(dirB).filter((f) => f.endsWith('.png')).sort();
const common = filesA.filter((f) => filesB.includes(f));
if (common.length === 0) throw new Error('No matching PNGs between ' + dirA + ' and ' + dirB);

const summary = [];
for (const name of common) {
  const a = decodePng(join(dirA, name));
  const b = decodePng(join(dirB, name));
  if (a.width !== b.width || a.height !== b.height || a.bpp !== b.bpp) {
    throw new Error(`Dimension mismatch on ${name}: ${a.width}x${a.height} vs ${b.width}x${b.height}`);
  }
  const totalPixels = a.width * a.height;
  let diffPixels = 0;
  let gt2Pixels = 0;
  let maxDelta = 0;
  let sumAbs = 0;
  for (let i = 0; i < totalPixels; i++) {
    const off = i * a.bpp;
    let pMax = 0;
    for (let c = 0; c < a.bpp; c++) {
      const d = Math.abs(a.pixels[off + c] - b.pixels[off + c]);
      if (d > pMax) pMax = d;
      sumAbs += d;
    }
    if (pMax > 0) diffPixels++;
    if (pMax > 2) gt2Pixels++;
    if (pMax > maxDelta) maxDelta = pMax;
  }
  const entry = {
    name,
    dims: `${a.width}x${a.height}`,
    totalPixels,
    diffPixels,
    diffPct: Number(((diffPixels * 100) / totalPixels).toFixed(4)),
    gt2Pixels,
    gt2Pct: Number(((gt2Pixels * 100) / totalPixels).toFixed(4)),
    maxChannelDelta: maxDelta,
    meanChannelDelta: Number((sumAbs / (totalPixels * a.bpp)).toFixed(5)),
  };
  summary.push(entry);
  console.log(
    `[pixel-diff] ${name} (${entry.dims}): diffPixels=${entry.diffPixels}/${entry.totalPixels} (${entry.diffPct}%), ` +
    `delta>2=${entry.gt2Pixels} (${entry.gt2Pct}%), maxDelta=${entry.maxChannelDelta}, meanDelta=${entry.meanChannelDelta}`
  );
}
console.log(JSON.stringify(summary));
