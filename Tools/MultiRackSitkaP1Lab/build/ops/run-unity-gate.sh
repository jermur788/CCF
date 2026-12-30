#!/usr/bin/env bash
# Linux, Bash and Python 3.10+ standard library. One foreground supervisor.
set -euo pipefail
exec python3 -I -B - "$@" <<'PY'
import argparse
import ctypes
import fcntl
import json
import os
from pathlib import Path
import re
import secrets
import select
import shlex
import shutil
import signal
import stat
import subprocess
import sys
import time
import xml.etree.ElementTree as ET


def seconds(value):
    if not value.isdecimal() or not 1 <= int(value) <= 86400:
        raise argparse.ArgumentTypeError('expected 1..86400 seconds')
    return int(value)


parser = argparse.ArgumentParser(
    prog='run-unity-gate.sh', allow_abbrev=False,
    description='Run one blocking Linux Unity gate. Requires Bash, Python 3.10+ and Linux 5.3+.',
    epilog="""After --, pass extra Unity arguments (never credentials or gate options).
Each run creates a new directory below --artifacts. Any UnityLockfile blocks launch.
Exit 0 pass or dry run, 2 usage or Unity test failure, 124 deadline exceeded,
125 preflight, supervision or evidence failure, 129/130/143 HUP/INT/TERM.
Other nonzero Unity statuses pass through (signals use 128 + signal).
The JSON summary distinguishes overlapping codes. Allow grace time after timeout.""")
parser.add_argument('mode', choices=['editmode', 'playmode', 'compile', 'build'])
parser.add_argument('--project', required=True, type=Path)
parser.add_argument('--artifacts', required=True, type=Path)
parser.add_argument('--unity-bin', help='Editor executable (default Unity on PATH)')
parser.add_argument('--timeout', type=seconds, default=900, help='seconds (default 900)')
parser.add_argument('--grace', type=seconds, default=5, help='TERM grace in seconds (default 5)')
parser.add_argument('--player-log', type=Path, help='read for exception count only')
parser.add_argument('--nographics', action='store_true')
parser.add_argument('--dry-run', action='store_true')
argv = sys.argv[1:]
split = argv.index('--') if '--' in argv else len(argv)
args = parser.parse_args(argv[:split])
extra = argv[split+1:]
reserved = {'batchmode', 'projectpath', 'logfile', 'runtests', 'testplatform',
            'testresults', 'quit', 'buildlinux64player', 'executemethod', 'build',
            'manuallicensefile', 'returnlicense', 'serial', 'username', 'password'}
for word in extra:
    if word.startswith('-') and word.lstrip('-').partition('=')[0].lower() in reserved:
        parser.error('extra arguments cannot override the gate or supply licence options')

started = time.monotonic()
summary = dict(mode=args.mode, unity_exit=None, errors=None, warnings=None,
               passed=None, failed=None, skipped=None, player_exceptions=None, editor_log=None,
               test_xml=None, player_log=None)
platform = {'editmode': 'EditMode', 'playmode': 'PlayMode'}.get(args.mode)


def check_editor(project, binary):
    # No reliable proof of staleness when other processes' descriptors are hidden.
    # Never open, change or remove Unity's own lock, even a dangling link.
    try:
        (project / 'Temp/UnityLockfile').lstat()
    except FileNotFoundError:
        pass
    else:
        raise ValueError('UnityLockfile present, ownership or staleness not ruled out')

    mounts = Path('/proc/mounts').read_text().splitlines()
    if any('hidepid=' in line for line in mounts if ' /proc ' in line):
        raise ValueError('process visibility restricted')
    for proc in Path('/proc').iterdir():
        if not proc.name.isdecimal() or int(proc.name) == os.getpid():
            continue
        try:
            name = (proc / 'comm').read_text(errors='replace').rstrip()
            cmd = (proc / 'cmdline').read_bytes().rstrip(b'\0').split(b'\0')
        except (FileNotFoundError, ProcessLookupError):
            continue  # Exited during enumeration.
        words = list(map(os.fsdecode, cmd))
        # A renamed executable can still claim the same -projectPath.
        names = {name.lower(), Path(words[0]).name.lower()}
        if len(words) > 1 and words[1].startswith('/'):
            names.add(Path(words[1]).name.lower())  # Interpreter script
        editor = bool(names & {'unity', 'unity.exe', binary.name.lower()})
        found = False
        for index, word in enumerate(words):
            key, equals, path = word.partition('=')
            if key.lower() not in ('-projectpath', '--projectpath'):
                continue
            if not equals:
                path = words[index+1] if index+1 < len(words) else ''
            if not path:
                raise ValueError('Unity project path unknown')
            found = True
            target = Path(path)
            if not target.is_absolute():
                target = (proc / 'cwd').resolve(strict=True) / target
            if target.samefile(project):
                raise ValueError('live Editor on project')
        if not found and editor:
            raise ValueError('live Editor with unknown project')


def output_root(project):
    root = args.artifacts.resolve()
    for folder in ('Assets', 'Packages', 'ProjectSettings', 'Library', 'Temp'):
        protected = (project / folder).resolve()
        for parent in (root, *root.parents):
            if (parent == protected or
                    (parent.name.casefold() == folder.casefold() and
                     parent.parent.exists() and parent.parent.samefile(project))):
                raise ValueError('artifacts inside protected Unity directory')
    return root


def stop_group(process):
    # As a subreaper we can wait for orphaned grandchildren as well as the
    # Editor. A quick exit by the group leader must not cancel escalation.
    def expired(*_):
        raise TimeoutError

    def reap():
        try:
            while True:
                pid, status = os.waitpid(-process.pid, 0)
                if pid == process.pid:
                    process.returncode = os.waitstatus_to_exitcode(status)
        except ChildProcessError:
            return

    signal.signal(signal.SIGALRM, expired)
    try:
        os.killpg(process.pid, signal.SIGTERM)
        signal.alarm(args.grace)
        reap()
    except TimeoutError:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        signal.alarm(5)
        reap()
    finally:
        signal.alarm(0)


def supervise(command):
    # PR_SET_CHILD_SUBREAPER. No process group or signal handler is inherited
    # by the executable. The pipe also captures interrupts during spawn.
    if ctypes.CDLL(None).prctl(36, 1, 0, 0, 0) != 0:
        raise OSError('cannot supervise descendants')
    reader, writer = os.pipe2(os.O_NONBLOCK | os.O_CLOEXEC)
    signal.set_wakeup_fd(writer)
    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, lambda *_: None)
    process = subprocess.Popen(command, start_new_session=True, stdin=subprocess.DEVNULL)
    try:
        leader = os.pidfd_open(process.pid)
        ready, _, _ = select.select([reader, leader], [], [], args.timeout)
        if reader in ready:
            return 128 + os.read(reader, 1)[0], 'interrupted'
        if leader not in ready:
            return 124, 'timeout'
        status = process.wait()
        summary['unity_exit'] = status
        return (status if status >= 0 else 128 - status), 'unity exit'
    finally:
        if process.returncode is None:
            stop_group(process)
        signal.set_wakeup_fd(-1)


def fresh(path, stamp):
    info = path.lstat()
    if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or
            not info.st_size or info.st_mtime_ns < stamp):
        raise ValueError(f'empty, indirect or stale {path.name}')


def read_tests(path, stamp):
    fresh(path, stamp)
    root = ET.parse(path).getroot()
    if root.tag != 'test-run':
        raise ValueError('expected NUnit test-run')
    passed, failed, total = (int(root.get(k, '-1')) for k in ('passed', 'failed', 'total'))
    skipped, inconclusive = (int(root.get(k, '0')) for k in ('skipped', 'inconclusive'))
    if min(passed, failed, skipped, inconclusive) < 0 or total != passed+failed+skipped+inconclusive:
        raise ValueError('invalid NUnit totals')
    summary.update(passed=passed, failed=failed, skipped=skipped)
    result = root.get('result', 'Passed')
    # NUnit can mark a mixed run Skipped when a test was ignored.
    acceptable = result == 'Passed' or (result == 'Skipped' and skipped > 0)
    if (not passed or failed or inconclusive or not acceptable
            or int(root.get('testcasecount', str(total))) < total
            or any(t.get('result') in ('Failed', 'Inconclusive') for t in root.iter())):
        raise ValueError('tests failed or no passing tests')


def read_editor(path, stamp):
    fresh(path, stamp)
    # Generic Error: and Warning: prefixes also occur during healthy startup.
    # Count compiler codes, source locations and explicit failure summaries.
    def diagnostic(level):
        return re.compile(
            rf'\b{level}\s+(?:CS|BC|MSB|NU|IL|NETSDK|CA|SYSLIB|LNK|C)\d+\b|'
            rf'\b{level}\s+[a-z]+\d+\s*:|'
            rf'(?:\(\d+(?:,\d+)?\)|:\d+(?::\d+)?|csc|clang\+\+|clang):\s*'
            rf'(?:fatal\s+)?{level}\b|\bshader {level} in\b', re.I)

    error = diagnostic('error')
    warning = diagnostic('warning')
    failure = re.compile(
        r'\b(?:compilation|build) (?:failed|had errors)\b|\berror building player\b|'
        r"\bbuild completed with a result of 'Failed'|"
        r'(?<!\b0 )(?<!\bno )\b(?:compile|compiler|compilation) errors?\b(?!\s*[:=]?\s*0\b)', re.I)
    errors = warnings = 0
    with path.open(errors='replace') as log:
        for line in log:
            lower = line.lower()
            if 'error' in lower or 'failed' in lower:
                errors += bool(error.search(line) or failure.search(line))
            if 'warning' in lower:
                warnings += bool(warning.search(line))
    summary.update(errors=errors, warnings=warnings)
    if errors:
        raise ValueError('Editor log contains errors')


def gate():
    project = args.project.resolve(strict=True)
    binary = Path(args.unity_bin or shutil.which('Unity') or '').resolve(strict=True)
    if not binary.is_file() or not os.access(binary, os.X_OK):
        raise ValueError('Unity executable unavailable')
    root = output_root(project)
    # flock the directory inode itself. No lock path, modes or symlinks on exFAT.
    lock = os.open(project, os.O_DIRECTORY)
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise ValueError('another gate holds this project') from None
    check_editor(project, binary)
    run = root / (args.mode + '-' + secrets.token_hex(8))
    log = run / 'Editor.log'
    xml = run / 'results.xml'
    player = run / 'Player.x86_64'
    command = [str(binary), '-batchmode', '-projectPath', str(project), '-logFile', str(log)]
    summary.update(editor_log=str(log))
    if args.nographics:
        command.append('-nographics')
    if platform:
        command += ['-runTests', '-testPlatform', platform, '-testResults', str(xml)]
        summary.update(test_xml=str(xml))
    else:
        command.append('-quit')
        if args.mode == 'build':
            command += ['-buildLinux64Player', str(player)]
            summary.update(build=str(player))
    command += extra
    if args.player_log:
        summary.update(player_log=str(args.player_log.resolve()))
    if args.dry_run:
        print(shlex.join(command))
        return 0, 'dry run'

    root.mkdir(parents=True, exist_ok=True)
    run.mkdir(mode=0o700)
    stamp = run.stat().st_mtime_ns
    code, reason = supervise(command)
    issues = []
    try:
        read_editor(log, stamp)
    except (OSError, ValueError) as error:
        issues.append(str(error))
    if platform or args.mode == 'build':
        try:
            if platform:
                read_tests(xml, stamp)
            else:
                fresh(player, stamp)
        except (OSError, ValueError, ET.ParseError, LookupError) as error:
            issues.append(str(error))
    if args.player_log:
        try:
            if not args.player_log.is_file():
                raise ValueError('expected regular Player log')
            with args.player_log.open(errors='replace') as stream:
                summary['player_exceptions'] = sum(bool(re.search(r'\b\w*Exception\b', line))
                                                  for line in stream)
        except (OSError, ValueError) as error:
            issues.append(str(error))
    if issues:
        summary.update(issues=issues)
    if code:
        return code, reason
    return (125, 'invalid evidence') if issues else (0, 'pass')


try:
    code, reason = gate()
except (OSError, ValueError, RuntimeError) as exc:
    code, reason = 125, str(exc)
summary.update(exit=code, reason=reason, elapsed_seconds=round(time.monotonic()-started, 3))
print(json.dumps(summary))
sys.exit(code)
PY
