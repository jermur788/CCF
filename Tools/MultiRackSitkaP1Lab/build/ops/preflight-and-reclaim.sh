#!/usr/bin/env bash
# Linux, Bash, Python 3 standard library, Git, gh, GNU coreutils and ss.
set -eu
usage() {
    cat <<'HELP'
Usage: preflight-and-reclaim.sh [--dry-run | --apply] [--min-free-gb N]
       preflight-and-reclaim.sh --help
Dry run by default. Apply retires eligible worktrees on low filesystems only.
N is a positive integer in decimal GB. Default 20, or 18 on Fedora.
CCF_OS_RELEASE overrides /etc/os-release. CCF_PROTECTED_PATHS_FILE overrides
~/.config/ccf/protected-worktrees (one absolute or ~/ path per line).
Lock idle lanes with git worktree lock <path>. Process checks cover visible
Linux /proc entries only. Other users, namespaces and permission restrictions
can hide activity. Avoid concurrent writers during apply.
Exit 0: checks pass and floors met. 1: below floor or pre-flight failed.
Exit 2: invalid arguments. SKIP lines explain exclusions.
HELP
}
invalid() { usage >&2; exit 2; }
mode= floor=
while (( $# )); do
    case "$1" in
        --help) (( $# == 1 )) && [[ -z $mode$floor ]] || invalid
                usage; exit 0 ;;
        --apply|--dry-run) [[ -z $mode ]] || invalid; mode=$1 ;;
        --min-free-gb) [[ -z $floor && ${2-} =~ ^[1-9][0-9]{0,8}$ ]] || invalid
                       shift; floor=$1 ;;
        *) invalid ;;
    esac
    shift
done
if [[ -z $floor ]]; then
    release=${CCF_OS_RELEASE:-/etc/os-release}
    floor=20
    if grep -Eq "^ID=(fedora|\"fedora\"|'fedora')$" "$release"; then
        floor=18
    elif (( $? != 1 )); then
        echo 'Cannot determine disk floor' >&2
        exit 1
    fi
fi
export LC_ALL=C GIT_OPTIONAL_LOCKS=0 GIT_TERMINAL_PROMPT=0 GH_PROMPT_DISABLED=1
export GIT_NO_REPLACE_OBJECTS=1 GIT_NO_LAZY_FETCH=1 GIT_SSH_COMMAND='ssh -o BatchMode=yes'
unset GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY
exec </dev/null
echo "${mode:---dry-run} | floor $floor GB per filesystem"
failed=0
timeout 15s gh api --hostname github.com rate_limit >/dev/null 2>&1 &
reach=$!
timeout 15s gh auth status --hostname github.com >/dev/null 2>&1 &
auth=$!
if listeners=$(timeout 5s ss -H -lntu 'sport = :33767 or sport = :43649 or sport = :46593 or sport = :34567'); then
    echo "Listeners (33767 43649 46593 34567): ${listeners:-none}"
else
    echo 'Listener check failed'
    failed=1
fi
if wait "$reach"; then echo 'GitHub API reachable'; else echo 'GitHub API failed'; failed=1; fi
if wait "$auth"; then echo 'gh signed in'; else echo 'gh sign-in failed'; failed=1; fi

# Keep Git records as bytes until split on NUL. The helper also handles
# process paths, atomic mode restoration on an open directory and timeouts.
exec python3 -I -B - "${mode:---dry-run}" "$floor" "$failed" <<'PY'
import fcntl
import os
import re
import stat
import subprocess
import sys
from pathlib import Path

apply = sys.argv[1] == '--apply'
GB = 10**9
floor = int(sys.argv[2]) * GB
failed = bool(int(sys.argv[3]))
pin = Path('Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll')
digest = '9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3'
disposable = {b'bin', b'obj', b'Library', b'Temp', b'Logs', b'.p0ref'}


class Skip(Exception):
    pass


def run(*args, cwd=None, data=b'', quiet=False, seconds=30):
    try:
        result = subprocess.run(args, cwd=cwd, input=data, capture_output=True, timeout=seconds)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise Skip(f'{args[0]} unavailable or timed out') from error
    if result.returncode or (result.stderr and not quiet):
        # Remote diagnostics can include credentials.
        raise Skip(f'{args[0]} check failed')
    return result.stdout


def git(*args, cwd=None, **options):
    return run('git', '-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false',
               *args, cwd=cwd, **options)


def path_of(*args, cwd=None):
    value = git('rev-parse', *args, cwd=cwd).removesuffix(b'\n')
    if not value.startswith(b'/'):
        raise Skip('invalid Git path')
    return Path(os.fsdecode(value)).resolve(strict=True)


def present(path):
    try:
        path.lstat()
        return True
    except FileNotFoundError:
        return False


def registry():
    records = git('worktree', 'list', '--porcelain', '-z')
    if not records.endswith(b'\0\0'):
        raise Skip('invalid worktree list')
    entries = {}
    for record in records[:-2].split(b'\0\0'):
        fields = dict(field.partition(b' ')[::2] for field in record.split(b'\0'))
        path = Path(os.fsdecode(fields[b'worktree'])).resolve()
        if path in entries or not path.is_absolute():
            raise Skip('ambiguous worktree')
        entries[path] = fields
    return entries


def origins():
    tips = set()
    for line in git('ls-remote', 'origin', quiet=True).splitlines():
        sha, _, ref = line.partition(b'\t')
        if not re.fullmatch(rb'[0-9a-f]{40}(?:[0-9a-f]{24})?', sha) or not ref:
            raise Skip('invalid origin response')
        tips.add(sha)
    if not tips:
        raise Skip('origin has no tips')
    return tips


def published(head, tips):
    if head in tips:
        return True
    # Ignore unavailable objects. A positive proof needs just one live tip.
    rows = git('cat-file', '--batch-check=%(objectname) %(objecttype)',
               data=b'\n'.join(tips) + b'\n').splitlines()
    commits = [row.split()[0] for row in rows if row.endswith(b' commit')]
    if not commits:
        return False
    try:
        return head in git('merge-base', '--all', head, *commits).splitlines()
    except Skip:
        return False


def holders(entries):
    valid = set()
    for path in entries:
        dll = path / pin
        if not present(dll) or not stat.S_ISREG(dll.lstat().st_mode):
            continue
        if dll.resolve(strict=True) != dll:
            continue
        if run('sha256sum', '--', dll).split()[0].lstrip(b'\\') == digest.encode():
            valid.add(path)
    return valid


def protected_paths():
    override = os.getenv('CCF_PROTECTED_PATHS_FILE')
    config = Path(override or '~/.config/ccf/protected-worktrees').expanduser()
    paths = [Path.home() / 'CCF-Asset-Workshop']
    if override is not None or present(config):
        for line in config.read_text().splitlines():
            if line and not line.startswith('#'):
                extra = Path(line).expanduser()
                if not extra.is_absolute():
                    raise Skip('invalid protected path')
                paths.append(extra)
    return [p.resolve() for p in paths]


def below(path, root):
    return path == root or root in path.parents


def protection(path, entries, valid):
    fields = entries[path]
    if path == next(iter(entries)) or b'bare' in fields or path == common:
        raise Skip('main worktree or bare store')
    if path == current:
        raise Skip('current worktree')
    if path.name.lower() == 'ccf-primary':
        raise Skip('CCF-Primary')
    if b'locked' in fields:
        raise Skip('git worktree lock')
    if b'prunable' in fields or not present(path) or not (path / '.git').is_file():
        raise Skip('missing or invalid checkout')
    branch = fields.get(b'branch', b'')
    if branch == b'refs/heads/main' or branch.startswith(b'refs/heads/integration/'):
        raise Skip('protected branch')
    if os.path.ismount(path):
        raise Skip('mount point')
    if present(path / 'Library'):
        raise Skip('Unity Library')
    if any(re.search(r'(^|[-_ ])(archives?|archived|archived[-_ ]?builds?|builds|asset[-_ ]?workshops?)($|[-_ ])',
                     part, re.I) for part in path.parts):
        raise Skip('archive, builds or asset workshop')
    if any(below(path, p) or below(p, path) for p in protected_paths()):
        raise Skip('protected path')
    if any(below(p, path) for p in [common, Path.home().resolve(), *entries] if p != path):
        raise Skip('contains another checkout or store')
    if not valid - {path}:
        raise Skip('last valid .p0ref or none available')
    if path_of('--show-toplevel', cwd=path) != path or path_of(
            '--path-format=absolute', '--git-common-dir', cwd=path) != common:
        raise Skip('checkout identity changed')


def clean(path):
    admin = path_of('--absolute-git-dir', cwd=path)
    if present(admin / 'index.lock') or present(path / 'Temp/UnityLockfile'):
        raise Skip('index or Unity lock')
    for marker in ('MERGE_HEAD', 'rebase-merge', 'rebase-apply', 'CHERRY_PICK_HEAD',
                   'REVERT_HEAD', 'BISECT_START', 'sequencer'):
        if present(admin / marker):
            raise Skip('Git operation in progress')
    files = git('ls-files', '-v', '--stage', '-z', cwd=path)
    for row in files.split(b'\0'):
        if row and (not row.startswith(b'H ') or row.startswith(b'H 160000 ')):
            raise Skip('index flags, conflict or submodule')
    changes = git('status', '--porcelain', '--ignored', '--untracked-files=all',
                  '--ignore-submodules=none', '-z', cwd=path)
    for row in changes.split(b'\0'):
        if not row:
            continue
        if row[:3] not in (b'?? ', b'!! '):
            raise Skip('tracked changes')
        # Only directory components count. A file named bin is not disposable.
        if disposable.isdisjoint(row[3:].split(b'/')[:-1]):
            raise Skip('untracked or ignored data')


def in_use(path):
    global restricted
    root = os.fsencode(path)
    token = re.compile(rb'''(?:^|[\s=:"'\x00])''' + re.escape(root) + rb'''(?=$|[/\s:"'\x00])''')

    def matches(name):
        return name == root or name.startswith(root + b'/')

    for pid in os.listdir(b'/proc'):
        if not pid.isdigit() or int(pid) == os.getpid():
            continue
        base = b'/proc/' + pid + b'/'
        try:
            with open(base + b'cmdline', 'rb') as stream:
                cmd = stream.read()
            if token.search(cmd):
                return True
            for arg in cmd.split(b'\0'):
                value = arg.partition(b'=')[2] if b'=' in arg else arg
                if value.startswith(b'/') and matches(os.path.realpath(value)):
                    return True
            for key in (b'cwd', b'root', b'exe'):
                try:
                    if matches(os.readlink(base + key).removesuffix(b' (deleted)')):
                        return True
                except FileNotFoundError:
                    continue
            with open(base + b'maps', 'rb') as stream:
                for line in stream:
                    parts = line.rstrip(b'\n').split(None, 5)
                    if len(parts) == 6 and matches(parts[5].replace(b'\\012', b'\n')):
                        return True
            directory = base + b'fd/'
            for fd in os.listdir(directory):
                try:
                    if matches(os.readlink(directory + fd).removesuffix(b' (deleted)')):
                        return True
                except FileNotFoundError:
                    continue  # FD closed during enumeration.
        except (FileNotFoundError, ProcessLookupError):
            continue  # Process exited.
        except PermissionError:
            restricted = True
    return False


def disk(path):
    rows = run('df', '-B1', '--output=target,avail', '--', path).splitlines()
    if len(rows) != 2:
        raise Skip('unknown filesystem')
    mount, free = rows[1].rsplit(None, 1)
    if not mount or not free.isdigit():
        raise Skip('unknown free space')
    return os.fsdecode(mount), int(free)


def eligible(path, entries, valid, tips):
    protection(path, entries, valid)
    head = git('rev-parse', '--verify', 'HEAD', cwd=path).strip()
    if head != entries[path].get(b'HEAD') or not published(head, tips):
        raise Skip('HEAD not proven on live origin')
    clean(path)
    if in_use(path):
        raise Skip('live process')


def remove(path):
    directory = (path / pin).parent
    descriptor = mode = None
    try:
        if present(directory):
            if directory.resolve(strict=True) != directory:
                raise Skip('indirect .p0ref')
            descriptor = os.open(directory, os.O_DIRECTORY | os.O_NOFOLLOW)
            mode = stat.S_IMODE(os.fstat(descriptor).st_mode)
            if not mode & stat.S_IWUSR:
                os.fchmod(descriptor, mode | stat.S_IWUSR)
        try:
            git('worktree', 'remove', str(path), seconds=180, quiet=True)
        except Skip as error:
            raise Skip('git worktree remove refused or failed') from error
    finally:
        if descriptor is not None:
            try:
                if mode is not None and os.fstat(descriptor).st_nlink and not mode & stat.S_IWUSR:
                    os.fchmod(descriptor, mode)
            finally:
                os.close(descriptor)


def prune_if_safe(expected):
    # Remove already cleared its own record. Prune is repository-wide and
    # could discard another lane's detached HEAD or index on an absent drive.
    try:
        remaining = registry()
        if remaining.keys() != expected:
            raise Skip('worktree registry changed')
        for path, fields in remaining.items():
            if b'prunable' in fields or not path.is_dir():
                raise Skip(f'missing or prunable worktree {str(path)!r}')
        # Git can also see stale admin records omitted from the normal list.
        if git('worktree', 'prune', '--dry-run', '--verbose'):
            raise Skip('preview found another worktree record')
        git('worktree', 'prune')
    except (Skip, OSError, ValueError, RuntimeError, KeyError) as error:
        print(f'SKIP prune: {error}')


def main():
    global current, common, failed, restricted
    restricted = False
    current = path_of('--show-toplevel')
    common = path_of('--path-format=absolute', '--git-common-dir')
    if apply:
        # Serialize reclaimers without creating a lock file in the common store.
        lock = os.open(common, os.O_DIRECTORY)
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    entries = registry()
    valid = holders(entries)
    print(f'Valid .p0ref copies: {len(valid)}')
    if not valid:
        failed = True
    disks = {}
    for path in [Path.home(), common, *entries]:
        if present(path):
            mount, free = disk(path)
            if mount not in disks:
                disks[mount] = path
                print(f'Free {mount!r}: {free / GB:.3f} GB')
    tips = origins()
    print(f'Live origin tips: {len(tips)}')
    removed = candidates = 0
    for path in entries:
        try:
            eligible(path, entries, valid, tips)
            mount, free = disk(path)
            candidates += 1
            if free >= floor:
                print(f'SKIP {str(path)!r}: floor met (otherwise eligible)')
                continue
            if not apply or failed:
                print(f'CANDIDATE {str(path)!r}: low space, no changes')
                continue
        except (Skip, OSError, ValueError) as error:
            print(f'SKIP {str(path)!r}: {error}')
            continue
        # A failed remote query stops the entire pass.
        live = origins()
        try:
            fresh = registry()
            if entries[path] != fresh.get(path):
                raise Skip('registration changed')
            eligible(path, fresh, holders(fresh), live)
            # Keep a way to measure this same filesystem after the lane is gone.
            if mount not in disks:
                raise Skip('new filesystem')
            if disks[mount] == path:
                if disk(path.parent)[0] != mount:
                    raise Skip('parent on different filesystem')
                disks[mount] = path.parent
            device, before = disk(path)
            if device != mount or before >= floor:
                raise Skip('disk changed or floor met')
            remove(path)
        except (Skip, OSError, ValueError) as error:
            print(f'SKIP {str(path)!r}: {error}')
            continue
        removed += 1
        print(f'REMOVED {str(path)!r}', flush=True)
        prune_if_safe(fresh.keys() - {path})
        _, after = disk(disks[mount])
        print(f'Freed {(after - before) / GB:.6f} GB on {mount!r}')
    if restricted:
        print('Visibility limited: some /proc entries denied access')
    for mount, path in disks.items():
        device, free = disk(path)
        if device != mount or free < floor:
            print(f'BELOW FLOOR or changed filesystem: {mount!r} ({free / GB:.3f} GB free)')
            failed = True
    print(f'Eligible at initial check: {candidates} | removed: {removed} | {"FAIL" if failed else "PASS"}')
    return int(failed)


try:
    sys.exit(main())
except (Skip, OSError, ValueError, RuntimeError, KeyError) as error:
    print(f'Pre-flight failed: {error}', file=sys.stderr)
    sys.exit(1)
PY
