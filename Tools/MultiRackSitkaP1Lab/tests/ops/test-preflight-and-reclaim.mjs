import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import fs from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const script = fileURLToPath(new URL('../../build/ops/preflight-and-reclaim.sh', import.meta.url));
const source = fs.readFileSync(script, 'utf8');
const execute = promisify(execFile);
const digest = '9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3';
const pin = 'Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll';
const realGit = execFileSync('which', ['git'], { encoding: 'utf8' }).trim();
const exists = fs.existsSync;
const read = path => fs.readFileSync(path, 'utf8');
function write(path, data = 'test\n', mode = 0o644) {
    fs.mkdirSync(dirname(path), { recursive: true });
    fs.writeFileSync(path, data, { mode });
}

function snapshot(root) {
    const tree = {};
    for (const name of fs.readdirSync(root, { recursive: true })) {
        const path = join(root, name);
        const info = fs.lstatSync(path, { bigint: true });
        tree[name] = [info.mode, info.mtimeNs, info.isFile()
            ? createHash('sha256').update(fs.readFileSync(path)).digest('hex') : 'directory'];
    }
    return tree;
}

function fixture(root, version) {
    const repo = join(root, 'repo');
    const remote = join(root, 'origin.git');
    const lanes = join(root, 'lanes');
    const bin = join(root, 'shims');
    const log = join(root, 'commands');
    const env = {
        PATH: process.env.PATH, HOME: root, LC_ALL: 'C', GIT_CONFIG_NOSYSTEM: '1',
        GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@invalid',
        GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@invalid',
        CCF_OS_RELEASE: join(root, 'release'), FIX: root, REAL_GIT: realGit,
    };
    const git = (cwd, ...args) => execFileSync(realGit, args, {
        cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 8000,
    }).trim();
    git(root, 'init', '-q', '--bare', '-b', 'base', remote);
    git(root, 'init', '-q', '-b', 'base', repo);
    write(join(repo, 'tracked'));
    write(join(repo, '.gitignore'), '.p0ref/\nLibrary/\nTemp/\nLogs/\nbin/\nobj/\n!extra/obj/\n!extra/obj/*\n*.ignored\n');
    git(repo, 'add', '.');
    git(repo, 'commit', '-qm', 'base');
    git(repo, 'remote', 'add', 'origin', remote);
    git(repo, 'push', '-q', 'origin', 'base');
    write(join(repo, pin), 'synthetic pin');
    write(env.CCF_OS_RELEASE, 'ID=linuxmint\n');
    write(log, '');
    const shim = (name, body) => write(join(bin, name), '#!/usr/bin/env bash\nset -eu\n' + body + '\n', 0o755);
    shim('git', `
echo "git $*" >> "$FIX/commands"
[[ $GIT_OPTIONAL_LOCKS == 0 ]] || exit 80
case " $* " in
  *" ls-remote "*)
    if [[ -e "$FIX/offline" ]]; then exit 81; fi
    if [[ -e "$FIX/disconnect" ]]; then touch "$FIX/offline"; fi
    if [[ -e "$FIX/race" && -e "$FIX/queried" ]]; then
        echo pending > "$FIX/lanes/race/pending.ignored"
    fi
    touch "$FIX/queried" ;;
  *" worktree prune --dry-run --verbose "*)
    if [[ -e "$FIX/preview-error" ]]; then exit 86; fi
    if [[ -e "$FIX/preview-record" ]]; then echo "stale admin record"; exit 0; fi ;;
  *" worktree remove "*)
    if [[ -e "$FIX/check-mode" ]]; then
        for path in "$@"; do :; done
        [[ $(stat -c %a "$path/Tools/MultiRackSitkaP1Lab/.p0ref") == 755 ]] || exit 83
    fi
    [[ ! -e "$FIX/refuse" ]] || exit 82 ;;
  *" status "*) [[ ! -e "$FIX/status-error" ]] || exit 84 ;;
esac
exec "$REAL_GIT" "$@"`);
    shim('rm', 'echo "rm $*" >> "$FIX/commands"; exit 90');
    shim('gh', 'echo secret-output >&2; echo secret-output; [[ ! -e "$FIX/no-auth" ]]');
    shim('ss', 'echo "tcp LISTEN 0 0 *:33767 *:*"');
    // No frozen binary is copied. Only the exact synthetic marker gets the known hash.
    shim('sha256sum', `if [[ $(cat "$2") == 'synthetic pin' ]]; then
    echo '` + digest + `  fixture'
else
    echo 'invalid  fixture'
fi`);
    shim('df', `echo 'Mounted on Avail'
mount=default
free=1000000000
if [[ -f "$FIX/free" ]]; then free=$(cat "$FIX/free"); fi
if [[ -e "$FIX/stop" && ! -d "$FIX/lanes/first" ]]; then free=25000000000; fi
if [[ -e "$FIX/split" && "$4" == "$FIX/lanes/high"* ]]; then mount=high; free=30000000000; fi
if [[ -e "$FIX/df-error" ]]; then exit 85; fi
echo "$mount $free"`);
    const modified = join(root, 'variant.sh');
    if (version !== source) write(modified, version, 0o755);
    let id = 0;
    function lane(name, branch = 'topic-' + ++id) {
        const path = join(lanes, name);
        git(repo, 'worktree', 'add', '-q', '-b', branch, path, 'base');
        return path;
    }
    async function run(args = ['--apply'], expected = 1, cwd = repo) {
        let result;
        try {
            result = await execute(version === source ? script : modified, args, {
                cwd, env: { ...env, PATH: bin + ':' + env.PATH }, timeout: 20000,
            });
        } catch (error) {
            result = error;
        }
        const output = result.stdout + result.stderr;
        assert.equal(result.code ?? 0, expected, output);
        assert.doesNotMatch(output, /secret-output|Traceback/);
        return output;
    }
    return { root, repo, remote, git, lane, run, log, env, mark: name => write(join(root, name)) };
}

async function isolated(check, version = source) {
    const root = fs.mkdtempSync('/tmp/ccf-preflight-');
    try {
        const f = fixture(root, version);
        try {
            await check(f);
        } finally {
            assert.doesNotMatch(read(f.log), /(^rm |--force|\s-f(?:\s|$))/m);
        }
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
}

const cases = [];
function check(title, run) {
    cases.push([title, () => isolated(run)]);
    return run;
}

test('committed script is executable even when Git ignores local mode changes', () => {
    const entry = execFileSync(realGit, ['ls-tree', 'HEAD', '--', 'preflight-and-reclaim.sh'], {
        cwd: dirname(script), encoding: 'utf8', timeout: 8000,
    });
    assert.match(entry, /^100755 blob /);
});

test('no destructive shortcuts in source', () => {
    assert.doesNotMatch(source, /--force|\brm\s+-|['"]-f['"]|worktree\s+remove\s+-f/);
    assert.match(source, /git\('worktree', 'remove', str\(path\)/);
    assert.match(source, new RegExp(digest));
});

check('clean pushed ancestor, weird paths, disposable ignored files and dry snapshot', async f => {
    const p = f.lane('two words\nand newline');
    for (const dir of ['bin', 'obj', 'Logs', 'Temp']) write(join(p, dir, 'cache'));
    write(join(f.repo, 'tracked'), 'later');
    f.git(f.repo, 'commit', '-qam', 'advance');
    f.git(f.repo, 'push', '-q', 'origin', 'base');
    const before = [snapshot(f.repo), snapshot(f.remote), snapshot(p)];
    for (const args of [[], ['--dry-run']]) {
        assert.match(await f.run(args), /CANDIDATE/);
        assert.deepEqual([snapshot(f.repo), snapshot(f.remote), snapshot(p)], before);
    }
    const out = await f.run();
    assert.match(out, /REMOVED.*two words\\nand newline/);
    assert.match(out, /Freed .* GB/);
    assert.match(out, /BELOW FLOOR/);
    assert.ok(!exists(p));
    assert.match(read(f.log), /worktree prune --dry-run --verbose$/m);
    assert.match(read(f.log), /worktree prune$/m);
});

test('missing worktree keeps detached HEAD, reflog and staged data', () => isolated(async f => {
    const ready = f.lane('ready');
    const missing = join(f.root, 'offline-lane');
    const moved = join(f.root, 'unmounted');
    f.git(f.repo, 'worktree', 'add', '-q', '--detach', missing, 'base');
    f.git(missing, 'commit', '--allow-empty', '-qm', 'detached and unpublished');
    const head = f.git(missing, 'rev-parse', 'HEAD');
    const admin = f.git(missing, 'rev-parse', '--absolute-git-dir');
    write(join(missing, 'pending'), 'staged only');
    f.git(missing, 'add', 'pending');
    write(join(missing, 'pending'), 'unstaged');
    const before = snapshot(admin);
    fs.renameSync(missing, moved);
    const out = await f.run();
    fs.renameSync(moved, missing);
    assert.ok(!exists(ready), out);
    assert.ok(exists(admin), 'prune lost the missing worktree registration');
    assert.deepEqual(snapshot(admin), before);
    assert.equal(f.git(missing, 'rev-parse', 'HEAD'), head);
    assert.equal(f.git(missing, 'show', ':pending'), 'staged only');
    assert.equal(read(join(missing, 'pending')), 'unstaged');
    assert.match(out, /SKIP prune/);
    assert.doesNotMatch(read(f.log), /worktree prune$/m);
}));

for (const flag of ['preview-error', 'preview-record']) {
    check('skip uncertain prune and continue: ' + flag, async f => {
        f.mark(flag);
        const first = f.lane('first');
        const second = f.lane('second');
        const out = await f.run();
        assert.ok(!exists(first) && !exists(second), out);
        assert.equal(out.match(/SKIP prune/g)?.length, 2, out);
        assert.doesNotMatch(read(f.log), /worktree prune$/m);
    });
}

const dirty = check('gate 1: non-disposable ignored data survives', async f => {
    const p = f.lane('dirty');
    write(join(p, 'a b\nc.ignored'));
    const out = await f.run();
    assert.ok(exists(p), 'gate 1 lost ignored data');
    assert.match(out, /untracked or ignored/);
});

check('tracked, untracked, index flags, interrupted operations and submodules', async f => {
    const paths = [];
    function add(name) { const p = f.lane(name); paths.push(p); return p; }
    write(join(add('tracked'), 'tracked'), 'changed');
    write(join(add('untracked'), 'safe\nname'));
    write(join(add('prefix'), 'bin-extra', 'important.ignored'));
    for (const flag of ['assume-unchanged', 'skip-worktree']) {
        const p = add(flag);
        f.git(p, 'update-index', '--' + flag, 'tracked');
        write(join(p, 'tracked'), 'hidden');
    }
    for (const state of ['MERGE_HEAD', 'rebase-merge', 'CHERRY_PICK_HEAD', 'BISECT_START', 'index.lock']) {
        const p = add(state);
        const marker = join(f.git(p, 'rev-parse', '--absolute-git-dir'), state);
        if (state === 'rebase-merge') fs.mkdirSync(marker);
        else write(marker);
    }
    const sub = add('submodule');
    f.git(sub, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', f.remote, 'module');
    f.git(sub, 'commit', '-qm', 'add submodule');
    f.git(sub, 'push', '-q', 'origin', 'HEAD:refs/heads/sub');
    const out = await f.run();
    for (const p of paths) assert.ok(exists(p), out);
    assert.match(out, /tracked changes/);
    assert.match(out, /submodule': index flags/);
    assert.doesNotMatch(read(f.log), /worktree remove/);
});

check('plain Git refuses disposable untracked data', async f => {
    const p = f.lane('untracked');
    write(join(p, 'extra/obj/untracked'));
    assert.match(f.git(p, 'status', '--porcelain'), /[?][?]/);
    const out = await f.run();
    assert.match(out, /remove refused/);
    assert.ok(exists(p));
});

const unpublished = check('gate 2: unpushed commit and stale tracking ref survive', async f => {
    for (const name of ['unpushed', 'stale']) {
        const p = f.lane(name);
        f.git(p, 'commit', '--allow-empty', '-qm', name);
        if (name === 'stale') {
            f.git(p, 'push', '-q', 'origin', 'HEAD:refs/heads/stale');
            f.git(f.remote, 'update-ref', '-d', 'refs/heads/stale');
            f.git(p, 'rev-parse', 'origin/stale');
        }
    }
    const out = await f.run();
    assert.ok(exists(join(f.root, 'lanes/stale')), 'gate 2 lost stale-only commit');
    assert.equal(out.match(/not proven/g)?.length, 2, out);
});

for (const flag of ['offline', 'disconnect', 'status-error', 'df-error', 'no-auth']) {
    check('fail closed: ' + flag, async f => {
        const p = f.lane('ready');
        f.mark(flag);
        await f.run();
        assert.ok(exists(p));
        assert.doesNotMatch(read(f.log), /worktree remove/);
    });
}

check('recheck after live origin query', async f => {
    const p = f.lane('race');
    f.mark('race');
    assert.match(await f.run(), /untracked or ignored/);
    assert.ok(exists(p));
});

check('git lock, Unity lock and current checkout', async f => {
    const current = f.lane('current');
    f.git(f.repo, 'worktree', 'lock', f.lane('locked'));
    write(join(f.lane('unity'), 'Temp/UnityLockfile'));
    const out = await f.run(['--apply'], 1, current);
    for (const reason of ['current worktree', 'git worktree lock', 'Unity lock', 'main worktree'])
        assert.ok(out.includes(reason), out);
    assert.doesNotMatch(read(f.log), /worktree remove/);
});

async function holding(cwd, args, action) {
    const child = spawn('python3', ['-c', `
import sys, mmap
if sys.argv[1] != 'none':
    handle = open(sys.argv[1], 'rb')
    if sys.argv[2] == 'map':
        mapped = mmap.mmap(handle.fileno(), 0, access=mmap.ACCESS_READ)
        handle.close()
print("ready", flush=True)
sys.stdin.read()`, ...args], { cwd, stdio: ['pipe', 'pipe', 'inherit'] });
    const done = once(child, 'close');
    try {
        await once(child.stdout, 'data');
        await action();
    } finally {
        child.stdin.end();
        await done;
    }
}

const active = check('gate 3: active cwd survives, prefix near miss retires', async f => {
    const near = f.lane('foo');
    const live = f.lane('foobar');
    await holding(live, ['none'], async () => {
        const out = await f.run();
        assert.ok(exists(live), 'gate 3 lost live cwd');
        assert.ok(!exists(near), out);
        assert.match(out, /live process/);
    });
});

check('live argv via symlink, open descriptor and mapping', async f => {
    const args = f.lane('args');
    const opened = f.lane('opened');
    const mapped = f.lane('mapped');
    const alias = join(f.root, 'alias');
    fs.symlinkSync(args, alias);
    await holding(f.root, [relative(f.root, join(opened, 'tracked')), '--path=' + alias], async () => {
        await holding(f.root, [relative(f.root, join(mapped, 'tracked')), 'map'], async () => {
            const out = await f.run();
            assert.equal(out.match(/live process/g)?.length, 3, out);
            assert.ok(exists(args) && exists(opened) && exists(mapped));
        });
    });
});

const protectedLane = check('gate 4: primary, protected branches, warm Unity, archives, workshop, config', async f => {
    const primary = f.lane('CCF-Primary');
    f.lane('main-branch', 'main');
    f.lane('integration', 'integration/example');
    write(join(f.lane('warm'), 'Library/asset'));
    f.lane('Archives/old');
    f.lane('Builds/old');
    f.lane('CCF-Asset-Workshop');
    const alias = join(f.root, 'alias');
    fs.symlinkSync(f.lane('extra'), alias);
    write(join(f.root, '.config/ccf/protected-worktrees'), alias + '\n');
    const out = await f.run();
    assert.ok(exists(primary), 'gate 4 lost primary');
    assert.equal(out.match(/protected branch/g)?.length, 2, out);
    assert.equal(out.match(/archive, builds or asset workshop/g)?.length, 3, out);
    assert.match(out, /Unity Library/);
    assert.match(out, /protected path/);
    assert.doesNotMatch(read(f.log), /worktree remove/);
});

check('bare main store and sole valid pin survive', async f => {
    const work = join(f.root, 'bare-lane');
    f.git(f.remote, 'worktree', 'add', '-q', '-b', 'runner', work, 'base');
    f.git(f.remote, 'remote', 'add', 'origin', f.repo);
    const sole = join(f.root, 'sole');
    f.git(f.remote, 'worktree', 'add', '-q', '-b', 'sole', sole, 'base');
    write(join(sole, pin), 'synthetic pin');
    const out = await f.run(['--apply'], 1, work);
    assert.match(out, /bare store/);
    assert.match(out, /last valid/);
    assert.ok(exists(sole) && exists(f.remote));
});

check('read-only pin removal and last-copy recount', async f => {
    write(join(f.repo, pin), 'bad');
    const paths = [f.lane('one'), f.lane('two')];
    for (const p of paths) {
        write(join(p, pin), 'synthetic pin');
        fs.chmodSync(dirname(join(p, pin)), 0o555);
    }
    f.mark('check-mode');
    const out = await f.run();
    assert.equal(paths.filter(exists).length, 1, out);
    assert.match(out, /last valid/);
    fs.chmodSync(dirname(join(paths.find(exists), pin)), 0o755);
});

check('restore pin directory permissions on refusal', async f => {
    const dll = join(f.lane('refused'), pin);
    write(dll, 'synthetic pin');
    fs.chmodSync(dirname(dll), 0o555);
    f.mark('check-mode');
    f.mark('refuse');
    const out = await f.run();
    assert.match(out, /remove refused/);
    assert.equal(fs.statSync(dirname(dll)).mode & 0o777, 0o555);
    fs.chmodSync(dirname(dll), 0o755);
});

const floorMet = check('gate 5: no removal above floor', async f => {
    write(join(f.root, 'free'), '21000000000');
    const p = f.lane('idle');
    const out = await f.run(['--apply'], 0);
    assert.ok(exists(p), 'gate 5 removed above floor');
    assert.match(out, /floor met/);
});

check('reclaim only low filesystem and stop at threshold', async f => {
    const first = f.lane('first');
    const high = f.lane('high');
    const last = f.lane('last');
    f.mark('split');
    f.mark('stop');
    const out = await f.run(['--apply'], 0);
    assert.ok(!exists(first) && exists(last) && exists(high), out);
    assert.match(out, /Freed 24.000000 GB/);
});

check('low and high filesystems simultaneously', async f => {
    f.mark('split');
    const high = f.lane('high');
    const low = f.lane('low');
    const out = await f.run();
    assert.ok(exists(high) && !exists(low), out);
});

check('help, argument errors and both OS defaults', async f => {
    assert.match(await f.run(['--help'], 0), /Exit 2/);
    for (const args of [['--unknown'], ['--min-free-gb'], ['--min-free-gb', '0'],
        ['--min-free-gb', '-1'], ['--min-free-gb', '1.5'], ['--apply', '--dry-run'],
        ['--apply', '--apply'], ['--help', '--apply'], ['--min-free-gb', '1', '--min-free-gb', '2']])
        await f.run(args, 2);
    write(join(f.root, 'free'), '18000000000');
    assert.match(await f.run([]), /floor 20 GB/);
    write(f.env.CCF_OS_RELEASE, 'ID="fedora"\n');
    assert.match(await f.run([], 0), /floor 18 GB/);
    assert.match(await f.run(['--min-free-gb', '19']), /floor 19 GB/);
});

// A disabled gate must cause the specific lane-loss assertion to fail.
for (const [index, run, edit] of [
    [1, dirty, s => s.replace('    clean(path)\n', '')],
    [2, unpublished, s => s.replace('not published(head, tips)', 'False')],
    [3, active, s => s.replace('if in_use(path):', 'if False:')],
    [4, protectedLane, s => s.replace('    protection(path, entries, valid)\n', '')],
    [5, floorMet, s => s.replace('if free >= floor:', 'if False:').replace('or before >= floor:', ':')],
]) {
    cases.push(['gate ' + index + ' disabled is detected', async () => {
        const variant = edit(source);
        assert.notEqual(variant, source);
        await assert.rejects(isolated(run, variant), error =>
            error.code === 'ERR_ASSERTION' && error.message.startsWith('gate ' + index + ' '));
    }]);
}

test('disposable Git repositories', { concurrency: 4, timeout: 90000 }, async t => {
    await Promise.all(cases.map(([title, run]) => t.test(title, run)));
});
