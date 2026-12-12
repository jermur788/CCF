#!/usr/bin/env python3
"""view25d oak Pass 3 swap: byte-identity audit against a base commit (default 9986ea83).
  1. Every generated payload block of the 2.5D stand view other than TREES (ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD,
     REGEN in geometry.js; PATHS-ROAD in paths-road.js) has the same SHA-256 at the base and in the target.
  2. Every file under view25d/assets/ and view25d/vendor/ has the same git blob, except the three files the swap edits on purpose
     (pack-trees.py, README.md, trees-provenance.json).
  3. Inside the TREES block, the Sitka spruce and European beech portions have the same per-species content digest
     (pack-trees.py content_digest: models with every vertex / index buffer by kind + SHA-256 of its bytes, runtime materials,
     textures and provenance records) at the base and in the target; only the sessile oak portion differs.
Prints one line per check and an overall verdict; exit 1 on any unexpected difference.
Usage (from the repository root): python3 -I -B Tools/MultiRackSitkaP1Lab/tests/view25d-oak-pass3/check-oak-pass3-byte-identity.py [<base>] [<target>|--worktree]
"""
import hashlib, importlib.util, json, os, re, subprocess, sys

VIEW = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/'
EDITED = {VIEW + 'assets/pack-trees.py', VIEW + 'assets/README.md', VIEW + 'assets/trees-provenance.json'}
BEGIN = re.compile(r'^// ==== BEGIN GENERATED (?P<name>[A-Z-]+) PAYLOAD .*$', re.M)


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


def main():
    args = [a for a in sys.argv[1:]]
    base = args[0] if args else '9986ea83'
    target = None if (len(args) < 2 or args[1] == '--worktree') else args[1]
    label = target or 'worktree'
    bad = 0
    # 1. generated blocks
    for path in (VIEW + 'geometry.js', VIEW + 'paths-road.js'):
        a, b = blocks(read(base, path).decode('utf-8')), blocks(read(target, path).decode('utf-8'))
        for name in sorted(set(a) | set(b)):
            same = a.get(name) == b.get(name)
            if name == 'TREES':
                print('INFO  TREES block %s (expected: the oak portion changes) base %s target %s' % ('same' if same else 'differs', a.get(name, '-')[:16], b.get(name, '-')[:16]))
                continue
            print('%s %-10s block in %s: sha256 %s' % ('PASS' if same else 'FAIL', name, os.path.basename(path), b.get(name)))
            bad += 0 if same else 1
    # 2. assets / vendor files
    for prefix in (VIEW + 'assets/', VIEW + 'vendor/'):
        a, b = blob_ids(base, prefix), blob_ids(target, prefix)
        for path in sorted(set(a) | set(b)):
            if path in EDITED:
                print('INFO  edited on purpose: %s' % path[len(VIEW):])
                continue
            same = a.get(path) == b.get(path)
            if not same:
                print('FAIL  %s blob %s -> %s' % (path[len(VIEW):], a.get(path), b.get(path)))
                bad += 1
        print('PASS  %d files under %s have identical git blobs (%d edited on purpose excluded)' % (
            len([p for p in b if p not in EDITED and a.get(p) == b.get(p)]), prefix[len(VIEW):], len([p for p in b if p in EDITED])))
    # 3. TREES per-species content digests (the working tree's pack-trees.py digest function applied to both blocks)
    spec = importlib.util.spec_from_file_location('ccf_pack_trees', VIEW + 'assets/pack-trees.py')
    pt = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pt)
    digests = {}
    for rev in (base, target):
        meta, blob, tex = pt.parse_trees_block(read(rev, VIEW + 'geometry.js').decode('utf-8'))
        prov = json.loads(read(rev, VIEW + 'assets/trees-provenance.json'))
        digests[rev] = {sp: pt.content_digest(sp, meta['models'], meta['materials'], meta['views'], blob, tex, prov['embeddedModels'], prov['embeddedTextures'])
                        for sp in ('sitka-spruce', 'beech', 'sessile-oak')}
    for sp in ('sitka-spruce', 'beech'):
        same = digests[base][sp] == digests[target][sp]
        print('%s TREES %-12s content digest base = %s: %s' % ('PASS' if same else 'FAIL', sp, label, digests[target][sp]))
        bad += 0 if same else 1
    changed = digests[base]['sessile-oak'] != digests[target]['sessile-oak']
    print('%s TREES sessile-oak  content digest changed (Pass 2 R2 %s -> Pass 3 %s)' % ('PASS' if changed else 'FAIL', digests[base]['sessile-oak'][:16],
                                                                                    digests[target]['sessile-oak'][:16]))
    bad += 0 if changed else 1
    print('OVERALL %s (%s vs %s)' % ('PASS' if bad == 0 else 'FAIL: %d unexpected difference(s)' % bad, base, label))
    sys.exit(0 if bad == 0 else 1)


if __name__ == '__main__':
    main()
