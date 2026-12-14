#!/usr/bin/env python3
"""view25d beech Pass 4 R6 swap: byte-identity audit against a base commit (default 1684bee0, the integration/2d-sim base).
  1. Every generated payload block of the 2.5D stand view other than TREES (ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD,
     REGEN in geometry.js; PATHS-ROAD in paths-road.js) has the same SHA-256 at the base and in the target, and geometry.js is
     unchanged outside its generated blocks except for the code lines this swap edits (reported, not compared).
  2. Every file under view25d/assets/ and view25d/vendor/ has the same git blob, except the three files the swap edits on purpose
     (pack-trees.py, README.md, trees-provenance.json); surround.js and turntable.js are unchanged.
  3. Inside the TREES block, per packer model: every Sitka spruce and sessile oak model (its meta with every vertex / index view
     replaced by the view's kind and the SHA-256 of its bytes), every Sitka / oak runtime material, every Sitka / oak texture entry
     line and every Sitka / oak provenance model / texture record is identical at the base and in the target, and the pack-trees.py
     per-species content digests of Sitka and oak are unchanged; only the beech portion differs.
Prints one line per check and an overall verdict; exit 1 on any unexpected difference.
Usage (from the repository root): python3 -I -B Tools/MultiRackSitkaP1Lab/tests/view25d-beech-pass4-r6/check-beech-r6-byte-identity.py [<base>] [<target>|--worktree]
"""
import hashlib, importlib.util, json, os, re, subprocess, sys

sys.dont_write_bytecode = True
VIEW = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/'
EDITED = {VIEW + 'assets/pack-trees.py', VIEW + 'assets/README.md', VIEW + 'assets/trees-provenance.json'}
FROZEN = (VIEW + 'surround.js', VIEW + 'turntable.js')
BEGIN = re.compile(r'^// ==== BEGIN GENERATED (?P<name>[A-Z-]+) PAYLOAD .*$', re.M)
CARRIED = ('sitka-spruce', 'sessile-oak')


def git(*args):
    return subprocess.run(['git', *args], check=True, capture_output=True).stdout


def read(rev, path):
    if rev is None:
        with open(path, 'rb') as fh:
            return fh.read()
    return git('show', '%s:%s' % (rev, path))


def sha(b):
    return hashlib.sha256(b).hexdigest()


def blocks(text):
    out = {}
    for m in BEGIN.finditer(text):
        end_marker = '// ==== END GENERATED %s PAYLOAD ==== //' % m.group('name')
        end = text.index(end_marker, m.end()) + len(end_marker)
        out[m.group('name')] = sha(text[m.start():end].encode('utf-8'))
    return out


def blob_ids(rev, prefix):
    if rev is None:
        files = [f for f in git('ls-files', '--', prefix).decode().split('\n') if f]
        return {f: git('hash-object', f).decode().strip() for f in files}
    out = {}
    for line in git('ls-tree', '-r', rev, '--', prefix).decode().split('\n'):
        if line:
            meta, path = line.split('\t', 1)
            out[path] = meta.split()[2]
    return out


def texture_lines(text, species):
    """The TREES texture entry text of one species (its '  "<key>": { meta: ...' line and uri chunk lines), keyed by texture key."""
    start = text.index('// ==== BEGIN GENERATED TREES PAYLOAD')
    end = text.index('// ==== END GENERATED TREES PAYLOAD', start)
    lines = text[start:end].split('\n')
    out, cur = {}, None
    for line in lines:
        if line.startswith('  "') and ': { meta: ' in line:
            key = json.loads(line[2:line.index(': { meta: ')])
            cur = key if any(key.startswith(sp + '-') for sp in species) else None
            if cur:
                out[cur] = [line]
        elif cur and (line.startswith("    '") or line == "  ].join('') },"):
            out[cur].append(line)
            if line == "  ].join('') },":
                cur = None
    return {k: sha('\n'.join(v).encode('utf-8')) for k, v in out.items()}


def main():
    args = sys.argv[1:]
    base = args[0] if args else '1684bee0'
    target = None if (len(args) < 2 or args[1] == '--worktree') else args[1]
    label = target or 'worktree'
    bad = 0
    # 1. generated blocks
    for path in (VIEW + 'geometry.js', VIEW + 'paths-road.js'):
        a, b = blocks(read(base, path).decode('utf-8')), blocks(read(target, path).decode('utf-8'))
        for name in sorted(set(a) | set(b)):
            same = a.get(name) == b.get(name)
            if name == 'TREES':
                print('INFO  TREES block %s (expected: the beech portion changes) base %s target %s' % ('same' if same else 'differs', a.get(name, '-')[:16], b.get(name, '-')[:16]))
                continue
            print('%s %-10s block in %s: sha256 %s' % ('PASS' if same else 'FAIL', name, os.path.basename(path), b.get(name)))
            bad += 0 if same else 1
    # 2. assets / vendor files and the frozen surround / turntable modules
    for prefix in (VIEW + 'assets/', VIEW + 'vendor/'):
        a, b = blob_ids(base, prefix), blob_ids(target, prefix)
        for path in sorted(set(a) | set(b)):
            if path in EDITED:
                print('INFO  edited on purpose: %s' % path[len(VIEW):])
                continue
            if a.get(path) != b.get(path):
                print('FAIL  %s blob %s -> %s' % (path[len(VIEW):], a.get(path), b.get(path)))
                bad += 1
        print('PASS  %d files under %s have identical git blobs (%d edited on purpose excluded)' % (
            len([p for p in b if p not in EDITED and a.get(p) == b.get(p)]), prefix[len(VIEW):], len([p for p in b if p in EDITED])))
    for path in FROZEN:
        same = sha(read(base, path)) == sha(read(target, path))
        print('%s  %s unchanged (sha256 %s)' % ('PASS' if same else 'FAIL', path[len(VIEW):], sha(read(target, path))))
        bad += 0 if same else 1
    # 3. TREES per packer model / material / texture / provenance record, and per-species content digests
    spec = importlib.util.spec_from_file_location('ccf_pack_trees', VIEW + 'assets/pack-trees.py')
    pt = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pt)
    parsed, digests = {}, {}
    for rev in (base, target):
        text = read(rev, VIEW + 'geometry.js').decode('utf-8')
        meta, blob, tex = pt.parse_trees_block(text)
        prov = json.loads(read(rev, VIEW + 'assets/trees-provenance.json'))
        parsed[rev] = (meta, blob, tex, prov, texture_lines(text, CARRIED))
        digests[rev] = {sp: pt.content_digest(sp, meta['models'], meta['materials'], meta['views'], blob, tex, prov['embeddedModels'], prov['embeddedTextures'])
                        for sp in ('sitka-spruce', 'beech', 'sessile-oak')}

    def model_view(rev, key):
        meta, blob = parsed[rev][0], parsed[rev][1]
        m = json.loads(json.dumps(meta['models'][key]))
        for p in m['primitives']:
            for attr in pt.VIEW_ATTRS:
                if isinstance(p.get(attr), int):
                    kind, off, ln = meta['views'][p[attr]]
                    p[attr] = [kind, sha(bytes(blob[off:off + ln]))]
        return json.dumps(m, sort_keys=True)

    for sp in CARRIED:
        keys_a = sorted(k for k, m in parsed[base][0]['models'].items() if m['speciesId'] == sp)
        keys_b = sorted(k for k, m in parsed[target][0]['models'].items() if m['speciesId'] == sp)
        models_ok = keys_a == keys_b and all(model_view(base, k) == model_view(target, k) for k in keys_a)
        mats_a = {k: v for k, v in parsed[base][0]['materials'].items() if pt.species_of_key(k) == sp}
        mats_b = {k: v for k, v in parsed[target][0]['materials'].items() if pt.species_of_key(k) == sp}
        tex_a = {k: v for k, v in parsed[base][4].items() if k.startswith(sp + '-')}
        tex_b = {k: v for k, v in parsed[target][4].items() if k.startswith(sp + '-')}
        prov_a = [r for r in parsed[base][3]['embeddedModels'] + parsed[base][3]['embeddedTextures'] if pt.species_of_key(r['key']) == sp]
        prov_b = [r for r in parsed[target][3]['embeddedModels'] + parsed[target][3]['embeddedTextures'] if pt.species_of_key(r['key']) == sp]
        for what, good, n in (('models (meta + view bytes)', models_ok, len(keys_b)), ('runtime materials', mats_a == mats_b, len(mats_b)),
                              ('texture entry lines', tex_a == tex_b and len(tex_b) > 0, len(tex_b)), ('provenance records', prov_a == prov_b, len(prov_b))):
            print('%s TREES %-12s %-27s identical per packer model (%d)' % ('PASS' if good else 'FAIL', sp, what, n))
            bad += 0 if good else 1
        same = digests[base][sp] == digests[target][sp]
        print('%s TREES %-12s content digest base = %s: %s' % ('PASS' if same else 'FAIL', sp, label, digests[target][sp]))
        bad += 0 if same else 1
    changed = digests[base]['beech'] != digests[target]['beech']
    print('%s TREES beech        content digest changed (Pass 3 %s -> Pass 4 R6 %s)' % ('PASS' if changed else 'FAIL', digests[base]['beech'][:16],
                                                                                     digests[target]['beech'][:16]))
    bad += 0 if changed else 1
    print('OVERALL %s (%s vs %s)' % ('PASS' if bad == 0 else 'FAIL: %d unexpected difference(s)' % bad, base, label))
    sys.exit(0 if bad == 0 else 1)


if __name__ == '__main__':
    main()
