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


# These project gates call EditorApplication.Exit and log their own verdict.
# The play-mode harnesses also need their runner's private display.
markers = {
    'LinuxPlayerBuilder.Build': 'S1B_LINUX_BUILD_PASS',
    'WindowsCandidateBuilder.Build': 'S1B_WINDOWS_BUILD_PASS',
    'MfmUnityCompileCheck.Begin': 'MFM_UNITY_PASS',
    'Mfm11CalibrationImpactGate.Begin': 'MFM11_UNITY_PASS',
}
display_methods = {'MfmUnityCompileCheck.Begin', 'Mfm11CalibrationImpactGate.Begin'}

parser = argparse.ArgumentParser(
    prog='run-unity-gate.sh', allow_abbrev=False,
    description='Run one blocking Linux Unity gate. Requires Bash, Python 3.10+ and Linux 5.3+.',
    epilog="""After --, pass extra Unity arguments (never credentials or gate options).
Each run creates a new directory below --artifacts. UnityLockfile blocks by default.
Even with opt-in, a live or unknown Editor, restricted process visibility or
unavailable exclusive Linux file lease blocks launch. Dry runs check without
launching, writing the lock or creating artifacts.
Example: method -executeMethod LinuxPlayerBuilder.Build --project . --artifacts out
--nographics -- -job-worker-count 2. Methods own shutdown by default.
S1B and MFM gates require their PASS marker. MFM runs without batch mode on
the caller's display. Keep the project runners' staging and output checks.
Exit 0 pass or dry run, 2 usage or Unity test failure, 124 deadline exceeded,
125 preflight, supervision or evidence failure, 129/130/143 HUP/INT/TERM.
Other nonzero Unity statuses pass through (signals use 128 + signal).
The JSON summary distinguishes overlapping codes. Allow grace time after timeout.""")
parser.add_argument('mode', choices=['editmode', 'playmode', 'compile', 'build', 'method'])
parser.add_argument('-executeMethod', '--execute-method', action='append', metavar='Class.Method',
                    help='method mode only, with optional dotted namespace')
parser.add_argument('--quit-after-method', action='store_true',
                    help='add -quit for synchronous methods that do not exit Unity')
parser.add_argument('--project', required=True, type=Path)
parser.add_argument('--artifacts', required=True, type=Path)
parser.add_argument('--unity-bin', help='Editor executable (default Unity on PATH)')
parser.add_argument('--timeout', type=seconds, default=900, help='seconds (default 900)')
parser.add_argument('--grace', type=seconds, default=5, help='TERM grace in seconds (default 5)')
parser.add_argument('--player-log', type=Path, help='read for exception count only')
parser.add_argument('--nographics', action='store_true')
parser.add_argument('--allow-stale-lock', action='store_true',
                    help='allow a proven idle UnityLockfile in place, never delete it')
parser.add_argument('--dry-run', action='store_true')
argv = sys.argv[1:]
split = argv.index('--') if '--' in argv else len(argv)
args = parser.parse_args(argv[:split])
extra = argv[split+1:]
methods = args.execute_method or []
if len(methods) != int(args.mode == 'method'):
    parser.error('specify exactly one -executeMethod in method mode only')
method = methods[0] if methods else None
if method is not None and not re.fullmatch(r'[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+', method, re.ASCII):
    parser.error('expected Class.Method with optional dotted namespace')
if args.quit_after_method and (not method or method in markers):
    parser.error('--quit-after-method needs a synchronous method without its own exit')
if method in display_methods and args.nographics:
    parser.error('MFM requires graphics')
reserved = {'batchmode', 'projectpath', 'logfile', 'runtests', 'testplatform',
            'testresults', 'quit', 'buildlinux64player', 'executemethod', 'build',
            'manuallicensefile', 'returnlicense', 'serial', 'username', 'password'}
reserved.update({'execute-method', 'quit-after-method', 'allow-stale-lock'})
if method in display_methods:
    reserved.add('nographics')
for word in extra:
    # Also reject mixed case, attached values and flags hidden in quoted strings.
    flags = re.findall(r'''(?:^|[\s"'])-+\s*([\w-]+)''', word.casefold())
    if reserved.intersection(flags):
        parser.error('extra arguments cannot override the gate or supply licence options')
    if method in markers and markers[method] in word:
        parser.error('Unity echoes arguments into its log, do not supply a verdict')

started = time.monotonic()
summary = dict(mode=args.mode, unity_exit=None, errors=None, warnings=None,
               passed=None, failed=None, skipped=None, player_exceptions=None, editor_log=None,
               test_xml=None, player_log=None)
if method:
    summary.update(execute_method=method)
platform = {'editmode': 'EditMode', 'playmode': 'PlayMode'}.get(args.mode)


def check_editor(project, binary):
    mounts = Path('/proc/mounts').read_text().splitlines()
    proc_mounts = [line for line in mounts if ' /proc proc ' in line]
    if not proc_mounts or any('hidepid=' in line for line in proc_mounts):
        raise ValueError('process visibility restricted')
    for proc in Path('/proc').iterdir():
        if not proc.name.isdecimal() or int(proc.name) == os.getpid():
            continue
        try:
            name = (proc / 'comm').read_text(errors='replace').rstrip()
            cmd = (proc / 'cmdline').read_bytes().rstrip(b'\0').split(b'\0')
        except (FileNotFoundError, ProcessLookupError):
            if proc.exists():
                raise ValueError(f'cannot inspect live process {proc.name}') from None
            continue  # Exited during enumeration.
        except PermissionError:
            raise ValueError(f'process visibility restricted for PID {proc.name}') from None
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
                raise ValueError(f'live Editor on project (PID {proc.name})')
        if not found and editor:
            raise ValueError(f'live Editor with unknown project (PID {proc.name})')


def lock_identity(path):
    try:
        if not stat.S_ISDIR(path.parent.lstat().st_mode):
            raise ValueError('unsafe UnityLockfile parent')
        info = path.lstat()
    except FileNotFoundError:
        return None
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError('unsafe UnityLockfile (expected a single regular file)')
    return info.st_dev, info.st_ino, info.st_ctime_ns


def check_lock(project, binary):
    path = project / 'Temp/UnityLockfile'
    identity = lock_identity(path)
    check_editor(project, binary)
    if identity is None:
        return None

    # A /proc/*/fd scan cannot prove staleness when descriptors are hidden.
    # Linux grants a write lease only without other open readers or writers,
    # including other users' flock/record-lock holders. Never truncate or
    # unlink the lock. Unity must arbitrate any final race on this same inode.
    signal.signal(signal.SIGIO, lambda *_: None)  # Lease break request
    try:
        # Pin the checked regular file before requesting write access. Never
        # open a substituted device or follow a dangling link.
        pin = os.open(path, os.O_PATH | os.O_NOFOLLOW)
        try:
            info = os.fstat(pin)
            if (info.st_dev, info.st_ino, info.st_ctime_ns) != identity:
                raise ValueError('UnityLockfile changed during inspection')
            fd = os.open(f'/proc/self/fd/{pin}', os.O_WRONLY | os.O_NONBLOCK)
        finally:
            os.close(pin)
        fcntl.fcntl(fd, fcntl.F_SETLEASE, fcntl.F_WRLCK)
        # Inspect F_GETLEASE directly. A SIGIO during exec must not look
        # like an interrupt on the supervisor's signal pipe.
        fcntl.fcntl(fd, fcntl.F_SETOWN, 0)
    except BlockingIOError:
        raise ValueError('UnityLockfile held open or exclusive lease unavailable') from None
    except (OSError, AttributeError) as exc:
        raise ValueError(f'cannot prove UnityLockfile idle: {exc}') from None
    if not args.allow_stale_lock:
        raise ValueError('UnityLockfile looks stale. Confirm the Editor is closed and retry '
                         'with --allow-stale-lock to leave the file in place.')
    return fd, identity


def verify_lock(project, binary, lease):
    # Recheck just before exec, under the project flock. A competing opener
    # breaks the lease. A rename or unlink changes the path identity.
    if lease is not None:
        check_editor(project, binary)
        fd, identity = lease
        if fcntl.fcntl(fd, fcntl.F_GETLEASE) != fcntl.F_WRLCK:
            raise ValueError('UnityLockfile lease contested')
    else:
        identity = None
    if lock_identity(project / 'Temp/UnityLockfile') != identity:
        raise ValueError('UnityLockfile changed before launch')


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


def supervise(command, project, binary, lease):
    # PR_SET_CHILD_SUBREAPER. No process group or signal handler is inherited
    # by the executable. The pipe also captures interrupts during spawn.
    if ctypes.CDLL(None).prctl(36, 1, 0, 0, 0) != 0:
        raise OSError('cannot supervise descendants')
    reader, writer = os.pipe2(os.O_NONBLOCK | os.O_CLOEXEC)
    signal.set_wakeup_fd(writer)
    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, lambda *_: None)
    verify_lock(project, binary, lease)
    process = subprocess.Popen(command, start_new_session=True, stdin=subprocess.DEVNULL)
    try:
        if lease is not None:
            os.close(lease[0])  # Release on spawn. Never inherit it into Unity.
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
    # Unity lists exception source files and includes exception parameters
    # in stack frames. Look for raised exceptions and explicit diagnostics.
    method_failure = re.compile(r"""
        ^\s*(?:\[[^\]]+\]\s*)*(?:
            (?:unhandled\s+|uncaught\s+)?[\w.]*Exception\s*:
          | (?:error|fail(?:ed)?)\s*:(?!\s*0\b)
          | assertion\s+failed\b | aborting\s+batchmode\b | fatal\s+error\b
          | (?:(?:failed|unable)\s+to|could\s+not)\s+(?:execute|invoke|find)\b
          | executeMethod\b.*(?:fail|error|not\s+found|could\s+not|cannot|missing|threw)
          | method\s+failed\b
          | \w+_FAIL(?:ED)?(?=[:\s]|$)
          | (?:gate\s+)?result(?:\s*[:=]\s*|\s+)FAIL(?:ED)?\b
          # Case matters here. "FMOD failed to initialize" is a fallback,
          # while "StandMapParity: FAIL" is a verdict.
          | (?:[a-z_][\w.-]*(?:\s*[:=]\s*|\s+))?(?-i:FAIL(?:ED)?)(?=\s|$)
        )
      | \b(?:LogError|LogException)\s*\(
      | (?<![\w-])(?:errors?|failed|failures?)(?:\s+count)?\s*[:=]\s*0*[1-9]\d*(?=\s|[,;]|$)
        """, re.I | re.X)
    startup = re.compile(
        r'^\[Licensing::Module\] Error: Access token (?:is|\[redacted\]) unavailable')
    marker = markers.get(method)
    content = witnessed = False
    errors = warnings = 0
    with path.open(errors='replace') as log:
        for line in log:
            lower = line.lower()
            if method:
                content |= bool(line.strip())
                if marker and re.match(r'^\s*' + marker + r'(?:\s|$)', line):
                    witnessed = True
            if 'error' in lower or 'failed' in lower or (method and any(
                    word in lower for word in ('exception', 'fail', 'aborting', 'executemethod',
                                               'could not', 'unable'))):
                errors += bool(error.search(line) or failure.search(line)
                               or (method and method_failure.search(line) and not startup.match(line)))
            if 'warning' in lower:
                warnings += bool(warning.search(line))
    summary.update(errors=errors, warnings=warnings)
    if errors:
        raise ValueError('Editor log contains errors')
    if method and not content:
        raise ValueError('blank Editor log')
    if marker and not witnessed:
        raise ValueError('missing Editor log marker ' + marker)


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
    lease = check_lock(project, binary)
    run = root / (args.mode + '-' + secrets.token_hex(8))
    log = run / 'Editor.log'
    xml = run / 'results.xml'
    player = run / 'Player.x86_64'
    command = [str(binary)]
    if method not in display_methods:
        command.append('-batchmode')
    command += ['-projectPath', str(project), '-logFile', str(log)]
    summary.update(editor_log=str(log))
    if args.nographics:
        command.append('-nographics')
    if platform:
        command += ['-runTests', '-testPlatform', platform, '-testResults', str(xml)]
        summary.update(test_xml=str(xml))
    elif method:
        command += ['-executeMethod', method]
        if args.quit_after_method:
            command.append('-quit')
    else:
        command.append('-quit')
        if args.mode == 'build':
            command += ['-buildLinux64Player', str(player)]
            summary.update(build=str(player))
    command += extra
    if args.player_log:
        summary.update(player_log=str(args.player_log.resolve()))
    if args.dry_run:
        verify_lock(project, binary, lease)
        print(shlex.join(command))
        return 0, 'dry run'

    root.mkdir(parents=True, exist_ok=True)
    run.mkdir(mode=0o700)
    stamp = run.stat().st_mtime_ns
    code, reason = supervise(command, project, binary, lease)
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
