// Run from the lab. Read original modules from Git in a temporary directory, never in the working tree.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = '93706cd53c87ca92263ccd4f9dbea2d29a33f069';
const map = 'src/Ui/multi/map';
const sha = data => createHash('sha256').update(data).digest('hex');
function buffers(object, prefix, hashes) {
  if (ArrayBuffer.isView(object)) {
    hashes[prefix] = sha(object);
  } else if (object && typeof object === 'object') {
    for (const [key, value] of Object.entries(object)) buffers(value, prefix + '/' + key, hashes);
  }
}

async function inventory(root, original) {
  const mesh = {};
  const images = {};
  for (const name of ['geometry.js', 'paths-road.js']) {
    const file = join(root, map, 'view25d', name);
    const module = await import(pathToFileURL(file));
    for (const [fn, decode] of Object.entries(module)) {
      if (/^decode\w+Payload$/.test(fn)) buffers(decode(), fn, mesh);
    }
    const source = readFileSync(file, 'utf8');
    // Match by block and texture key. Hash actual image bytes independently of provenance metadata.
    for (const block of source.split('// ==== BEGIN GENERATED ').slice(1)) {
      const group = block.split(' ')[0];
      if (original) {
        for (const match of block.matchAll(/^  "([^"]+)": \{ meta: .*?, uri: \[\n([\s\S]*?)^  \]\.join/gm)) {
          const uri = match[2].replace(/[\s',]/g, '');
          images[group + '/' + match[1]] = sha(Buffer.from(uri.split(';base64')[1], 'base64'));
        }
      } else {
        const packs = new Map();
        for (const match of block.matchAll(/^  "([^"]+)": \{ meta: .*?, file: (\{.*\}) \},/gm)) {
          const { pack, offset, bytes } = JSON.parse(match[2]);
          if (!packs.has(pack)) packs.set(pack, readFileSync(join(root, map, 'view25d/packs', pack + '.bin')));
          images[group + '/' + match[1]] = sha(packs.get(pack).subarray(offset, offset + bytes));
        }
      }
    }
  }
  return { mesh, images };
}

async function atRevision(revision, original = false) {
  const dir = mkdtempSync(join(tmpdir(), 'woodland-identity-'));
  try {
    const archive = join(dir, 'source.tar');
    execFileSync('git', ['archive', '-o', archive, revision, map + '/view25d', map + '/contract.js']);
    execFileSync('tar', ['-xf', archive, '-C', dir]);
    return await inventory(dir, original);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// Prove the lossless conversion against the original inline bytes, before later art changes.
const before = await atRevision(base, true);
assert.equal(Object.keys(before.images).length, 58);
assert.ok(Object.keys(before.mesh).length > 500);
assert.deepEqual(await atRevision('628b6f899cd6a4c88af04e41fde95002657fc0fa'), before);
console.log('PASS original pack conversion');

// Compare every live buffer and image against the revision with the new pine needles and Sitka forms.
const expected = await atRevision('776e71735f7876456c2f3b74ff57bd87a7aa06f2');
const after = await inventory(resolve('.'), false);
assert.deepEqual(after, expected);
for (const [label, hashes] of Object.entries(after)) {
  console.log('PASS', label, Object.keys(hashes).length, sha(JSON.stringify(Object.entries(hashes).sort())));
}
