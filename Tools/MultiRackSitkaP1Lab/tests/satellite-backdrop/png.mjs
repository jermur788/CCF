import { crc32, deflateSync } from 'node:zlib';

export function chunk(kind, data = Buffer.alloc(0)) {
  const block = Buffer.alloc(data.length + 12);
  block.writeUInt32BE(data.length, 0);
  block.write(kind, 4);
  data.copy(block, 8);
  block.writeUInt32BE(crc32(block.subarray(4, -4)), block.length - 4);
  return block;
}

export function taggedPng(png, kind, orientation = 6) {
  const tiff = Buffer.from('49492a0008000000010012010300010000000600000000000000', 'hex');
  tiff.writeUInt16LE(orientation, 18);
  const exif = Buffer.concat([Buffer.from('Exif\0\0'), tiff]);
  const profile = Buffer.from('\nexif\n' + String(exif.length).padStart(8) + '\n' + exif.toString('hex') + '\n');
  const label = Buffer.from('Raw profile type exif\0');
  const content = {
    eXIf: tiff,
    tEXt: Buffer.concat([label, profile]),
    zTXt: Buffer.concat([label, Buffer.from([0]), deflateSync(profile)]),
    iTXt: Buffer.concat([label, Buffer.alloc(4), profile]),
  };
  return Buffer.concat([png.subarray(0, 33), chunk(kind, content[kind]), png.subarray(33)]);
}
