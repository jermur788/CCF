"""Last step of each offline packer. Keep original generator pins reproducible
by expanding the compact descriptors only in memory during offline conversion.
"""
import base64
import hashlib
import json
from pathlib import Path
import re


def mesh_ranges(name, meta, size):
    if name != 'TREES':
        return {name.lower(): [0, size]}
    # The converter groups contiguous views by species. Refuse interleaved or
    # shared views rather than making one species silently depend on another.
    owners = {}
    for model in meta['models'].values():
        species = model['speciesId']
        for p in model['primitives']:
            for key in ('position', 'normal', 'uv', 'index', 'color'):
                if key in p and owners.setdefault(p[key], species) != species:
                    raise ValueError('Shared mesh view')
    ranges = {}
    for i, (_, offset, _) in enumerate(meta['views']):
        species = owners[i]
        if species not in ranges:
            ranges[species] = [offset, size]
            if i:
                ranges[owners[i - 1]][1] = offset
        elif owners[i - 1] != species:
            raise ValueError('Non-contiguous species')
    return ranges


def compact(text):
    packs = {}
    lines = iter(text.splitlines(keepends=True))
    output = []
    for line in lines:
        if match := re.match(r'const (\w+)_PAYLOAD_META = (.*);', line):
            name, raw = match.groups()
            meta = json.loads(raw)
        if '_PAYLOAD_BLOB_BASE64 = [' in line:
            blob = base64.b64decode(read_chunks(lines), validate=True)
            ranges = mesh_ranges(name, meta, len(blob))
            for key, (start, end) in ranges.items():
                packs[key] = bytearray(blob[start:end])
            line = f'const {name}_PAYLOAD_MESH = {json.dumps(ranges)};\n'
        elif line.endswith(', uri: [\n'):
            key = json.loads(line.split(':', 1)[0])
            pack = next(k for k in ranges if len(ranges) == 1 or key.startswith(k + '-'))
            prefix, encoded = read_chunks(lines).split(',', 1)
            raw = base64.b64decode(encoded, validate=True)
            data = packs[pack]
            descriptor = dict(pack=pack, offset=len(data), bytes=len(raw), mime=prefix[5:-7])
            data.extend(raw)
            line = line.split(', uri: [')[0] + ', file: ' + json.dumps(descriptor) + ' },\n'
        output.append(line)
    return ''.join(output), packs


def read_chunks(lines):
    chunks = []
    for line in lines:
        if '].join(' in line:
            return ''.join(chunks)
        chunks.append(line.split("'")[1])
    raise ValueError('Unterminated payload')


def chunks(value, indent):
    return ''.join(' ' * indent + "'" + value[i:i+4096] + "',\n" for i in range(0, len(value), 4096))


def expand(text, packs):
    output = []
    for line in text.splitlines(keepends=True):
        if match := re.match(r'const (\w+)_PAYLOAD_MESH = (.*);', line):
            name, ranges = match.groups()
            blob = b''.join(packs[k][:end-start] for k, (start, end) in json.loads(ranges).items())
            line = f'const {name}_PAYLOAD_BLOB_BASE64 = [\n' + chunks(base64.b64encode(blob).decode(), 2) + "].join('');\n"
        elif ', file: {"pack":' in line:
            head, raw = line.split(', file: ')
            f = json.loads(raw.removesuffix(' },\n'))
            data = packs[f['pack']][f['offset']:f['offset'] + f['bytes']]
            uri = 'data:' + f['mime'] + ';base64,' + base64.b64encode(data).decode()
            line = head + ', uri: [\n' + chunks(uri, 4) + "  ].join('') },\n"
        output.append(line)
    return ''.join(output)


def read(path):
    path = Path(path)
    text = path.read_text()
    keys = [k for ranges in re.findall(r'const \w+_PAYLOAD_MESH = (.*);', text) for k in json.loads(ranges)]
    return expand(text, {k: (path.parent / 'packs' / (k + '.bin')).read_bytes() for k in keys})


def generate(path, text, check=False):
    path = Path(path)
    module, packs = compact(text)
    if not packs or expand(module, packs) != text:
        raise ValueError('Binary pack round trip failed')
    folder = path.parent / 'packs'
    outputs = {folder / (k + '.bin'): data for k, data in packs.items()}
    manifest = {p.name: dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest()) for p, data in outputs.items()}
    outputs[path.parent / 'assets' / (path.stem + '-packs-provenance.json')] = (json.dumps(manifest, indent=2) + '\n').encode()
    outputs[path] = module.encode()
    for target, data in outputs.items():
        if check:
            if target.read_bytes() != data:
                raise ValueError('Stale ' + target.name)
        else:
            target.parent.mkdir(exist_ok=True)
            target.write_bytes(data)


if __name__ == '__main__':
    for module in ('geometry.js', 'paths-road.js'):
        path = Path(__file__).resolve().parents[1] / module
        generate(path, read(path), check=True)
        print('PASS', module)
