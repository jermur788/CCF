#!/usr/bin/env python3
"""view25d tidy-up: zero asset drift check. Extracts every generated payload block of the 2.5D stand view (each
'// ==== BEGIN GENERATED <NAME> PAYLOAD' .. '// ==== END GENERATED <NAME> PAYLOAD ==== //' region, wherever it lives under
src/Ui/multi/map/view25d/*.js and overlays/*.js) from a base commit (git show <base>:<path>) and from a target (a commit, or the
working tree with --worktree), then compares SHA-256 per block and per embedded item inside each block: the META line, every
'<NAME>_PAYLOAD_BLOB_BASE64' string chunk, and every texture entry ("<key>": { meta: ..., uri: ... } line). Also compares the
git blob of every file under view25d/assets/ and view25d/vendor/ except pack-trees.py (the packer script itself, edited on
purpose). Prints one line per block and an overall verdict; exit 1 on any difference.
Append --broadleaf-forms to allow the two additive form packs and their generator files while checking all original
binary packs directly and retaining every original manifest entry.
Usage (from the repository root): python3 Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/check-payload-byte-identity.py <base> [<target>|--worktree]
"""
import hashlib, json, re, subprocess, sys

VIEW = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/'
BEGIN = re.compile(r'^// ==== BEGIN GENERATED (?P<name>[A-Z-]+) PAYLOAD .*$', re.M)

def git(*args):
    return subprocess.run(['git', *args], check=True, capture_output=True).stdout

def files_at(rev):
    if rev is None:
        out = git('ls-files', '--cached', '--others', '--exclude-standard', '--', VIEW).decode().split('\n')
    else:
        out = git('ls-tree', '-r', '--name-only', rev, '--', VIEW).decode().split('\n')
    return [f for f in out if f]

def read(rev, path):
    if rev is None:
        with open(path, 'rb') as fh:
            return fh.read()
    return git('show', '%s:%s' % (rev, path))

def sha(b):
    return hashlib.sha256(b).hexdigest()

def blocks(rev):
    """{block name: {'file', 'block' sha, 'items': {item id: sha}}} over every view25d JS module."""
    out = {}
    for path in files_at(rev):
        if not path.endswith('.js') or '/vendor/' in path:
            continue
        text = read(rev, path).decode('utf-8')
        for m in BEGIN.finditer(text):
            name = m.group('name')
            end_marker = '// ==== END GENERATED %s PAYLOAD ==== //' % name
            end = text.index(end_marker, m.end()) + len(end_marker)
            body = text[m.start():end]
            items = {}
            for line in body.split('\n'):
                s = line.strip()
                if re.match(r'const [A-Z_]+_META = ', s):
                    items['META'] = sha(s.encode())
                elif re.fullmatch(r"'[A-Za-z0-9+/=]*'[,+]?", s):
                    items['BLOB#%05d' % sum(1 for k in items if k.startswith('BLOB#'))] = sha(s.rstrip(',+').encode())
                else:
                    t = re.match(r'"([^"]+)": \{ meta:', s)
                    if t:
                        items['TEXTURE:' + t.group(1)] = sha(s.rstrip(',').encode())
            assert name not in out, 'block %s appears twice at %s' % (name, rev or 'worktree')
            out[name] = {'file': path, 'block': sha(body.encode()), 'bytes': len(body.encode()), 'items': items}
    return out

def other_files(rev):
    res = {}
    for path in files_at(rev):
        if ('/assets/' in path or '/vendor/' in path) and not path.endswith('/pack-trees.py'):
            res[path] = sha(read(rev, path))
    return res

def main():
    additive = '--broadleaf-forms' in sys.argv
    if additive:
        sys.argv.remove('--broadleaf-forms')
    base = sys.argv[1]
    target = None if len(sys.argv) < 3 or sys.argv[2] == '--worktree' else sys.argv[2]
    label = target or 'worktree'
    a, b = blocks(base), blocks(target)
    ok = True
    if additive:
        for name in ('OAKFORMS', 'BEECHFORMS'):
            if name not in a:
                b.pop(name)
    if sorted(a) != sorted(b):
        print('FAIL block set differs: base %s, %s %s' % (sorted(a), label, sorted(b)))
        ok = False
    total_items = 0
    for name in sorted(a):
        if name not in b:
            continue
        same_block = a[name]['block'] == b[name]['block']
        same_items = a[name]['items'] == b[name]['items']
        total_items += len(a[name]['items'])
        textures = sum(1 for k in a[name]['items'] if k.startswith('TEXTURE:'))
        chunks = sum(1 for k in a[name]['items'] if k.startswith('BLOB#'))
        print('%s %-10s %s -> %s  %d bytes  sha256 %s  items %d (META %d, blob chunks %d, textures %d)' % (
            'PASS' if same_block and same_items else 'FAIL', name, a[name]['file'].rsplit('/', 1)[1], b[name]['file'].rsplit('/', 1)[1],
            b[name]['bytes'], b[name]['block'][:16], len(b[name]['items']), int('META' in b[name]['items']), chunks, textures))
        ok = ok and same_block and same_items
    fa, fb = other_files(base), other_files(target)
    if additive:
        # Keep the default strict comparison unchanged for other tasks.
        for name in ('fbx_binary.py', 'pack-sitka-forms.py', 'pack-broadleaf-forms.py',
                     'broadleaf-forms-provenance.json', 'geometry-packs-provenance.json'):
            for table in (fa, fb):
                table.pop(VIEW + 'assets/' + name, None)
        manifest = VIEW + 'assets/geometry-packs-provenance.json'
        old, new = (json.loads(read(rev, manifest)) for rev in (base, target))
        for name in ('oakforms.bin', 'beechforms.bin'):
            if name not in old:
                new.pop(name)
        packs = [path for path in files_at(base) if path.endswith('.bin')]
        changed = [path for path in packs if read(base, path) != read(target, path)]
        intact = old == new and bool(packs) and not changed
        print('%s %d existing packs and original manifest entries, changed %s' %
              ('PASS' if intact else 'FAIL', len(packs), changed))
        ok = ok and intact
    same_files = fa == fb
    print('%s compared assets/ + vendor/ files: %d at base, %d at %s, all git blobs equal: %s' % (
        'PASS' if same_files else 'FAIL', len(fa), len(fb), label, same_files))
    if not same_files:
        for k in sorted(set(fa) | set(fb)):
            if fa.get(k) != fb.get(k):
                print('  differs: ' + k)
    ok = ok and same_files
    print('BYTE-IDENTITY %s: %d payload blocks, %d embedded items compared (base %s vs %s)' % ('PASS' if ok else 'FAIL', len(a), total_items, base[:8], label))
    sys.exit(0 if ok else 1)

main()
