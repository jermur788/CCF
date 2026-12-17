"""Compare B07 and candidate Player probes and unmodified fresh F5 saves.
Arguments: old.log old.json new.log new.json [old-probe.json new-probe.json]
See stand_probe.py. The optional saves prove the probe itself preserves state.
"""
import hashlib
import json
from pathlib import Path
import sys


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def read_save(path):
    raw = path.read_bytes()
    data = json.loads(raw)
    # Unity object enumeration varies even on two launches of one build.
    # No field is removed and the order of cells and scenario data matters.
    for field, key in [('trees', 'treeId'), ('buildables', 'buildId'), ('storages', 'storageId')]:
        data[field].sort(key=lambda row: row[key])
        assert len({row[key] for row in data[field]}) == len(data[field])
    print('v', data['version'], 'nondefault saved cells', len(data['cells']), 'raw', hashlib.sha256(raw).hexdigest(),
          'ordered', digest(data))
    return data


def stems(log, save):
    lines = [line.split(' ', 2) for line in log.read_text(errors='replace').splitlines() if line.startswith('STEM ')]
    forms = {key: value for _, key, value in lines}
    assert len(forms) == len(lines) == len(save['trees']) == 1344
    assert all(t['speciesId'] == 'sitka-spruce' for t in save['trees'])
    assert all('SitkaInterior(Clone)' in form and 'Edge' not in form for form in forms.values())
    result = {t['treeId']: (t, forms[t['treeId']]) for t in save['trees']}
    print(len(result), 'interior spruce, 0 Edge. Saved records plus root and model transforms', digest(result))
    return result


def changes(old, new):
    return sorted(key for key in old.keys() | new.keys() if old.get(key) != new.get(key))


if __name__ == '__main__':
    a, b, c, d, *probes = map(Path, sys.argv[1:])
    before, after = read_save(b), read_save(d)
    old, new = stems(a, before), stems(c, after)
    changed = changes(old, new)
    assert not changed, changed[:10]
    cells = [[row for row in path.read_text(errors='replace').splitlines() if row.startswith('CELL ')]
             for path in (a, c)]
    assert len(cells[0]) == 256 and cells[0] == cells[1]
    print('PASS 256 live cells including light, canopy, seed rain and cohorts', digest(cells[0]))
    assert before['cells'] == after['cells']
    assert before == after, [k for k in before if before[k] != after[k]]
    for probe in probes:
        assert read_save(probe) == before
    print('PASS all transforms, tree data, ecology cells and complete ordered saves')
    key = min(new)
    tree, form = new[key]
    new[key] = (dict(tree, heightMeters=tree['heightMeters'] + 1), form)
    assert changes(old, new) == [key]
    print('PASS negative control, one altered height detected for', key)
