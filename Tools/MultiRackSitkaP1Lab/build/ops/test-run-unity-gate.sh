#!/usr/bin/env bash
# No Editor required. Restrict command lookup to scratch tools and mock binaries.
set -euo pipefail
exec python3 -I -B - "$(dirname -- "$0")/run-unity-gate.sh" <<'PY'
import fcntl
import json
import os
from pathlib import Path
import select
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest

wrapper = Path(sys.argv[1]).resolve(strict=True)
mock_code = r'''#!/usr/bin/env python3
import json, os, signal, sys
from pathlib import Path

args = sys.argv[1:]
def arg(key):
    return Path(args[args.index(key)+1])

kind = os.environ['SCENARIO']
Path('launch').write_text(json.dumps([sys.argv[0], args, os.getenv('HOME'), os.getenv('TMPDIR')]))
if kind != 'editor':
    log = arg('-logFile')
    if kind != 'nolog':
        diagnostics = {
            'raised_pass': 'ArgumentOutOfRangeException: bad index\nMFM11_UNITY_PASS checks=2\n',
            'raised': 'ArgumentOutOfRangeException: Index was out of range.\n',
            'unity_exception': '[Editor] UnityEngine.UnityException: bad scene\n',
            'logged_exception': 'UnityEngine.Debug:LogException(Exception)\n',
            'parity_fail': 'StandMapParity: FAIL\n',
            'gate_fail': 'GATE RESULT: FAIL\n',
            'result_fail': 'Result FAIL\n',
            'check_fail': 'SENN_MARKER FAIL compact-crop\n',
            'failed_checks': 'checks=3 failures=2\n',
            'error_count': 'error count = 2\n',
            'failed_count': 'Failed: 2\n',
            'failed_gate': 'UX_QUAL_FAILED shots=2\n',
            'missing_method': 'Could not find method Tool.Run\n',
            'threw': 'executeMethod method Tool.Run threw exception.\n',
            'execute_fail': 'Failed to execute method Tool.Run\n',
            'exception': 'System.InvalidOperationException: test\n',
            'debug_error': 'UnityEngine.Debug:LogError (object)\n',
            'method_error': 'Error: method failed\n',
            'unresolved': "executeMethod class 'Example' could not be found.\n",
            'abort': 'Aborting batchmode due to failure\n',
            'verdict': 'MFM_UNITY_PASS checks=1\nMFM_UNITY_FAIL checks=2\n',
            'prefix': 'MFM_UNITY_PASS_MORE\n',
            'echo': 'command line: -arg MFM_UNITY_PASS\n',
            'error': 'x.cs(1,2): error CS0001: sample\n',
            'compiler': 'Scripts have compiler errors.\n',
            'compile_failed': 'Compilation failed: 1 error(s)\n',
            'build_failed': "Build completed with a result of 'Failed'\n",
            'shader': "Shader error in 'Sample': Unrecognized sampler\n"
                      "Exiting batchmode successfully now!\n",
            'startup': ('[Licensing::Module] Error: Access token is unavailable; failed to update\n'
                        "VBCSCompilerPreWarmer: ERROR: Couldn't pre-warm as failed to write "
                        "stub code temporary file (...)\n"
                        '[Package Manager] Warning: retrying\n'
                        '0 compiler errors\nCompiler errors: 0\n'),
        }
        log.write_text('begin\nx.cs(1,2): warning CS1234: sample\n' +
                       diagnostics.get(kind, '') + 'shutdown complete\n')
        if kind == 'stale_log':
            os.utime(log, (1, 1))
        if kind in ('empty_log', 'blank_log'):
            log.write_text('' if kind == 'empty_log' else ' \t\n')
        if kind.startswith('healthy'):
            with log.open('a') as stream:
                stream.write(
                    '0.1 kb 0.0% Packages/sample/GraphPointerException.cs\n'
                    '[vulkan] Failed to load device function vkCmdDebugMarkerBeginEXT\n'
                    '[vulkan] Failed to load device function vkGetFramebufferTilePropertiesQCOM\n'
                    'UI.Render:EvaluateChain (single,System.Exception&) (at Sample.cs:24)\n'
                    'UI.Render:Draw (System.Exception, Object)\n'
                    '[Licensing::Module] Error: Access token [redacted] unavailable; failed to update\n'
                    'CHECK_PASS CAPTURE_SIZE_failed-expanded capture=640x480\n'
                    'CHECK_PASS NAMED_TOGGLE_AND_BODY_failed\n'
                    'FMOD failed to initialize any audio devices, running on emulated output.\n'
                    'CHECK_PASS failed work event count preserved\n'
                    'CHECK_PASS no exception was thrown from the menu\n'
                    'CHECK_PASS parse error: invalid input was rejected\n'
                    'CALIBRATION validation-error=2.1E-4px\n'
                    'Failed: 0\n0 FAILED\nerror count = 0\nchecks=3 failures=0\n')
            kind = kind.removeprefix('healthy')
        if kind.endswith('_PASS'):
            with log.open('a') as stream:
                print(kind, 'checks=2', file=stream)
    if '-buildLinux64Player' in args and kind != 'nobuild':
        arg('-buildLinux64Player').write_text('mock player')
    if '-testResults' in args and kind != 'missing':
        xml = arg('-testResults')
        xml.write_text({
            'bad': '<test-run',
            'wrong': '<other total="1" passed="1" failed="0"/>',
            'empty': '<test-run total="0" passed="0" failed="0"/>',
            'no_cases': '<test-run testcasecount="0" total="2" passed="2" failed="0"/>',
            'skipped': '<test-run total="1" skipped="1" passed="0" failed="0" result="Skipped"/>',
            'mixed': '<test-run total="3" passed="2" failed="0" skipped="1" result="Skipped"/>',
            'inconclusive': '<test-run total="3" passed="1" failed="0" skipped="1" '
                            'inconclusive="1" result="Skipped"/>',
            'no_skips': '<test-run total="2" passed="2" failed="0" result="Skipped"/>',
            'invalid': '<test-run total="3" passed="2" failed="0"/>',
            'failed': '<test-run total="3" passed="2" failed="1" result="Failed"/>',
            'broken': '<test-run total="2" passed="2" failed="0" result="Failed"/>',
        }.get(kind, '<test-run total="2" passed="2" failed="0" result="Passed"/>'))
        if kind == 'stale':
            os.utime(xml, (1, 1))
if kind in ('spin', 'early', 'editor'):
    def term(*_):
        Path('term').touch()
        if kind != 'spin':
            sys.exit(0)
    signal.signal(signal.SIGTERM, term)
    signal.alarm(12)
    if kind != 'editor':
        if os.fork():
            signal.pause()
            signal.pause()
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        signal.alarm(12)
        if os.fork():
            signal.pause()
        signal.alarm(12)
    Path('tree').write_text(f'{os.getpgrp()} {os.getppid()} {os.getpid()}')
    print('READY', flush=True)
    signal.pause()
sys.exit(int(os.environ['STATUS']))
'''


class Gates(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory(prefix='gate mock ')
        self.addCleanup(scratch.cleanup)
        self.root = Path(scratch.name).resolve()
        self.project = self.root / 'game space'
        self.project.mkdir()
        self.alias = self.root / 'alias'
        self.alias.symlink_to(self.project)
        self.artifacts = self.root / 'results space'
        self.mock = self.root / 'Unity'
        self.mock.write_text(mock_code)
        self.mock.chmod(0o700)
        for tool in ('python3', 'bash'):
            (self.root / tool).symlink_to(sys.executable if tool == 'python3' else shutil.which(tool))
        self.launch = self.root / 'launch'
        self.commands = []

    def command(self, mode='compile', extra=(), kind='pass', status=0, binary=None,
                project=None, artifacts=None):
        # Even an accidental PATH lookup can only select the scratch mock.
        command = [str(wrapper), mode, '--project', str(project or self.project),
                   '--unity-bin', str(binary or self.mock), '--artifacts',
                   str(artifacts or self.artifacts), '--timeout', '4', '--grace', '1', *extra]
        self.commands.append(command)
        return dict(args=command, cwd=self.root, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                    env=dict(os.environ, PATH=str(self.root), SCENARIO=kind, STATUS=str(status)))

    def check(self, expected, *args, **kwargs):
        result = subprocess.run(**self.command(*args, **kwargs), timeout=9)
        self.assertEqual(result.returncode, expected, result.stderr + result.stdout)
        if result.stderr.startswith('usage:'):
            self.assertEqual(expected, 2)
            return
        summary = json.loads(result.stdout.splitlines()[-1])
        self.assertEqual(summary['exit'], expected)
        self.assertGreaterEqual(summary['elapsed_seconds'], 0)
        return summary

    def launched(self):
        executable, argv, home, tmp = json.loads(self.launch.read_text())
        self.assertEqual(Path(executable), self.mock)
        self.assertEqual((home, tmp), (os.getenv('HOME'), os.getenv('TMPDIR')))
        self.assertEqual(argv[argv.index('-projectPath')+1], str(self.project))
        self.assertIn('-batchmode', argv)
        return argv

    def test_dry_run(self):
        result = subprocess.run(**self.command('editmode', ['--dry-run']), timeout=6, check=True)
        command, summary = result.stdout.splitlines()
        self.assertEqual(shlex.split(command)[0], str(self.mock))
        self.assertIn(json.loads(summary)['test_xml'], shlex.split(command))
        self.assertFalse(self.launch.exists() or self.artifacts.exists())

    def test_modes_and_summary(self):
        player = self.root / 'Player.log'
        player.write_text('NullReferenceException: test\n  at Call()\nException: second\n')
        for mode, platform in [('editmode', 'EditMode'), ('playmode', 'PlayMode')]:
            info = self.check(0, mode, ['--player-log', str(player), '--', '-testFilter', 'A B'],
                              project='alias/')
            argv = self.launched()
            self.assertIn('-runTests', argv)
            self.assertNotIn('-quit', argv)
            self.assertNotIn('-nographics', argv)
            self.assertEqual(argv[argv.index('-testPlatform')+1], platform)
            self.assertEqual(argv[-2:], ['-testFilter', 'A B'])
            self.assertEqual([info[k] for k in ('mode', 'passed', 'failed', 'player_exceptions',
                                                'errors', 'warnings')], [mode, 2, 0, 2, 0, 1])
            self.assertEqual(Path(info['editor_log']).read_text(),
                             'begin\nx.cs(1,2): warning CS1234: sample\nshutdown complete\n')
            self.assertTrue(Path(info['test_xml']).is_file())
        for mode in ('compile', 'build'):
            info = self.check(0, mode, ['--nographics'])
            argv = self.launched()
            self.assertIn('-quit', argv)
            self.assertIn('-nographics', argv)
            self.assertNotIn('-runTests', argv)
            if mode == 'build':
                self.assertEqual(argv[argv.index('-buildLinux64Player')+1], info['build'])
                self.assertTrue(Path(info['build']).is_file())

    def test_method(self):
        name = 'Example.Tools_2.Build'
        tail = ['-job-worker-count', '2', '-desiredWorkerCount', '1', '-out', 'A B; $(false)']
        info = self.check(0, 'method', ['-executeMethod', name, '--nographics', '--', *tail])
        self.assertEqual(info['execute_method'], name)
        argv = self.launched()
        self.assertEqual(argv[argv.index('-nographics'):], ['-nographics', '-executeMethod', name, *tail])
        self.assertNotIn('-quit', argv)
        self.assertNotIn('-runTests', argv)
        self.assertNotIn('-buildLinux64Player', argv)
        self.check(0, 'method', ['--execute-method', 'Tool.Run', '--quit-after-method'])
        self.assertEqual(self.launched()[-3:], ['-executeMethod', 'Tool.Run', '-quit'])

    def test_project_methods(self):
        for name, marker, batch in [
            ('LinuxPlayerBuilder.Build', 'S1B_LINUX_BUILD_PASS', True),
            ('WindowsCandidateBuilder.Build', 'S1B_WINDOWS_BUILD_PASS', True),
            ('MfmUnityCompileCheck.Begin', 'MFM_UNITY_PASS', False),
            ('Mfm11CalibrationImpactGate.Begin', 'MFM11_UNITY_PASS', False),
        ]:
            options = ['-executeMethod', name]
            info = self.check(125, 'method', options)
            self.assertIn(marker, info['issues'][0])
            self.check(0, 'method', options, kind=marker)
            argv = json.loads(self.launch.read_text())[1]
            self.assertEqual('-batchmode' in argv, batch)
            self.assertEqual(argv[-2:], options)
            self.assertNotIn('-quit', argv)
            self.launch.unlink()
            self.check(2, 'method', options + ['--quit-after-method'])
            if not batch:
                self.check(2, 'method', options + ['--nographics'])
                self.check(2, 'method', options + ['--', '-nographics'])
            self.assertFalse(self.launch.exists())

    def test_method_evidence(self):
        options = ['-executeMethod', 'Tool.Run']
        self.check(0, 'method', options, kind='startup')
        info = self.check(23, 'method', options, status=23)
        self.assertEqual(info['unity_exit'], 23)
        for kind in ('nolog', 'empty_log', 'blank_log', 'stale_log', 'error', 'shader',
                     'exception', 'method_error', 'debug_error', 'unresolved', 'abort'):
            with self.subTest(kind=kind):
                info = self.check(125, 'method', options, kind=kind)
                self.assertEqual(info['unity_exit'], 0)
                self.assertEqual(info['reason'], 'invalid evidence')
        for kind in ('prefix', 'echo', 'verdict'):
            self.check(125, 'method', ['-executeMethod', 'MfmUnityCompileCheck.Begin'], kind=kind)

    def test_method_healthy_diagnostics(self):
        for name, marker in [
            ('LinuxPlayerBuilder.Build', 'S1B_LINUX_BUILD_PASS'),
            ('WindowsCandidateBuilder.Build', 'S1B_WINDOWS_BUILD_PASS'),
            ('MfmUnityCompileCheck.Begin', 'MFM_UNITY_PASS'),
            ('Mfm11CalibrationImpactGate.Begin', 'MFM11_UNITY_PASS'),
            ('Tool.Run', ''),
        ]:
            with self.subTest(method=name):
                info = self.check(0, 'method', ['-executeMethod', name], kind='healthy' + marker)
                self.assertEqual(info['errors'], 0)

    def test_method_failure_diagnostics(self):
        for kind in ('raised', 'unity_exception', 'logged_exception', 'parity_fail', 'gate_fail',
                     'result_fail', 'check_fail', 'failed_checks', 'error_count', 'failed_count',
                     'failed_gate', 'execute_fail', 'missing_method', 'threw'):
            with self.subTest(kind=kind):
                info = self.check(125, 'method', ['-executeMethod', 'Tool.Run'], kind=kind)
                self.assertEqual((info['unity_exit'], info['errors']), (0, 1))
                self.assertIn('Editor log contains errors', info['issues'])

        info = self.check(125, 'method', ['-executeMethod', 'Mfm11CalibrationImpactGate.Begin'],
                          kind='raised_pass')
        self.assertEqual(info['errors'], 1)

    def test_method_validation(self):
        for name in ('', ' ', 'A', '.A.B', 'A..B', 'A.B.', 'A.2B', '2A.B', 'A.B\n',
                     'A. B', 'A.B C', 'A.B\t', '-A.B', 'A-B.C', 'A.B;id', 'A.B|id',
                     'A.B&', 'A.$(id)', 'A.B()', 'A.B*', 'A.B/../C', 'A.B"'):
            with self.subTest(name=name):
                self.check(2, 'method', ['-executeMethod', name])
        options = ['-executeMethod', 'A.B']
        for case in ([], ['-executeMethod'], ['-executeMethod', '--dry-run'],
                     options * 2, options + ['--execute-method=C.D']):
            self.check(2, 'method', case)
        self.check(2, 'compile', options)
        self.check(2, 'build', ['--quit-after-method'])
        self.assertFalse(self.launch.exists() or self.artifacts.exists())

    def test_method_smuggling(self):
        for flag in ('-executeMethod', '--EXECUTEMETHOD=C.D', '--execute-method', '-quit',
                     ' -logFile', '-testResults:other', '-projectPath elsewhere',
                     '-batchMode', '-runTests', '-buildLinux64Player', '-serial', '--allow-stale-lock'):
            with self.subTest(flag=flag):
                self.check(2, 'method', ['-executeMethod', 'A.B', '--', flag, 'C.D'])
        self.check(2, 'method', ['-executeMethod', 'MfmUnityCompileCheck.Begin', '--',
                                 '-arg', 'MFM_UNITY_PASS checks=1'])
        self.assertFalse(self.launch.exists() or self.artifacts.exists())

    def test_startup_messages(self):
        for mode in ('compile', 'editmode', 'playmode', 'build'):
            info = self.check(0, mode, kind='startup')
            self.assertEqual((info['errors'], info['warnings']), (0, 1))
        for kind in ('compiler', 'compile_failed', 'build_failed', 'shader'):
            self.assertEqual(self.check(125, 'build', kind=kind)['errors'], 1)

    def test_mixed_skips(self):
        info = self.check(0, 'editmode', kind='mixed')
        self.assertEqual((info['passed'], info['failed'], info['skipped']), (2, 0, 1))
        self.assertEqual(self.check(0, 'playmode')['skipped'], 0)
        for kind in ('inconclusive', 'no_skips'):
            self.check(125, 'playmode', kind=kind)

    def test_exit_codes(self):
        info = self.check(2, 'playmode', kind='failed', status=2)
        self.assertEqual((info['passed'], info['failed']), (2, 1))
        self.assertEqual(self.check(17, kind='error', status=17)['errors'], 1)
        self.assertEqual(self.check(3, 'editmode', kind='missing', status=3)['unity_exit'], 3)

    def test_false_success(self):
        for kind in ('missing', 'bad', 'wrong', 'empty', 'no_cases', 'skipped', 'invalid', 'failed',
                     'broken', 'stale', 'nolog', 'error'):
            self.check(125, 'editmode', kind=kind)
        self.check(125, 'build', kind='nobuild')
        self.assertEqual(self.check(125, kind='error')['errors'], 1)

    def test_isolation(self):
        previous = Path(self.check(0, 'editmode')['test_xml'])
        original = previous.read_bytes()
        current = Path(self.check(125, 'editmode', kind='missing')['test_xml'])
        self.assertNotEqual(previous, current)
        self.assertEqual(previous.read_bytes(), original)
        self.assertFalse(current.exists())

    def test_protected_directories(self):
        for name in ('Assets', 'Packages', 'ProjectSettings', 'Library', 'Temp', 'assets'):
            self.check(125, artifacts=self.alias / name / 'data')
            self.assertFalse((self.project / name).exists())
        (self.project / 'Assets').mkdir()
        (self.root / 'indirect').symlink_to(self.project / 'Assets')
        self.check(125, artifacts='indirect/output')
        self.assertFalse(self.launch.exists())

    def test_missing_binary(self):
        self.check(125, binary=self.root / 'absent')
        self.mock.chmod(0o600)
        self.check(125)
        self.assertFalse(self.launch.exists())

    def test_gate_option_override(self):
        for option in ('-quit', '-PROJECTpath=elsewhere', '-testResults', '-logFile'):
            self.check(2, 'editmode', ['--', option])
        self.assertFalse(self.launch.exists())

    def test_active_lock(self):
        lock = self.project / 'Temp/UnityLockfile'
        lock.parent.mkdir()
        lock.write_text('owned')
        with lock.open() as handle:
            fcntl.flock(handle, fcntl.LOCK_EX)
            self.check(125, project='alias/')
        self.assertEqual(lock.read_text(), 'owned')
        self.assertFalse(self.launch.exists())

    def make_lock(self):
        lock = self.project / 'Temp/UnityLockfile'
        lock.parent.mkdir()
        lock.write_text('leave this intact')
        return lock

    def test_idle_lock(self):
        lock = self.make_lock()
        before = lock.stat()
        for flags in ([], ['--dry-run']):
            info = self.check(125, extra=flags)
            self.assertIn('looks stale', info['reason'])
            self.assertIn('--allow-stale-lock', info['reason'])
        info = self.check(0, extra=['--allow-stale-lock', '--dry-run'])
        self.assertEqual(info['reason'], 'dry run')
        self.assertFalse(self.launch.exists() or self.artifacts.exists())
        self.assertEqual(lock.stat().st_ctime_ns, before.st_ctime_ns)
        self.check(0, extra=['--allow-stale-lock'], project='alias/')
        self.launched()
        self.assertEqual(lock.stat().st_ino, before.st_ino)
        self.assertEqual(lock.stat().st_ctime_ns, before.st_ctime_ns)
        self.assertEqual(lock.read_text(), 'leave this intact')

    def test_held_lock(self):
        lock = self.make_lock()
        for locker in (None, fcntl.flock, fcntl.lockf):
            with lock.open('r+') as handle, self.subTest(locker=locker):
                if locker:
                    locker(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
                for flags in ([], ['--allow-stale-lock'], ['--allow-stale-lock', '--dry-run']):
                    info = self.check(125, extra=flags)
                    self.assertIn('held open', info['reason'])
                    self.assertNotIn('looks stale', info['reason'])
                self.assertTrue(os.path.samestat(lock.stat(), os.fstat(handle.fileno())))
        self.assertEqual(lock.read_text(), 'leave this intact')
        self.assertFalse(self.launch.exists() or self.artifacts.exists())

    def test_indirect_lock(self):
        lock = self.make_lock()
        target = self.root / 'target'
        lock.rename(target)
        for link in (target, self.root / 'missing'):
            lock.symlink_to(link)
            for flags in ([], ['--allow-stale-lock']):
                self.assertIn('unsafe UnityLockfile', self.check(125, extra=flags)['reason'])
            self.assertEqual(lock.readlink(), link)
            lock.unlink()
        lock.hardlink_to(target)
        self.check(125, extra=['--allow-stale-lock'])
        lock.unlink()
        lock.mkdir()
        self.check(125, extra=['--allow-stale-lock'])
        self.assertTrue(lock.is_dir())
        self.assertEqual(target.read_text(), 'leave this intact')
        self.assertFalse(self.launch.exists() or self.artifacts.exists())

    def test_editor_with_lock(self):
        lock = self.make_lock()
        for argv in (['-projectPath', 'alias/'], []):
            command = self.command(kind='editor')
            command['args'] = [str(self.mock), *argv]
            editor = self.ready(command)
            self.launch.unlink()
            for flags in ([], ['--allow-stale-lock']):
                info = self.check(125, extra=flags)
                self.assertIn('live Editor', info['reason'])
                self.assertIn(str(editor.pid), info['reason'])
                self.assertFalse(self.launch.exists() or self.artifacts.exists())
                self.assertIsNone(editor.poll())
            editor.terminate()
            editor.communicate(timeout=3)
        self.assertEqual(lock.read_text(), 'leave this intact')

    def test_lock_uncertainty(self):
        # Simulate host restrictions and a precise rename during setup only
        # in a private copy. No real process, mount or permission changes.
        lock = self.make_lock()
        fixture = self.root / 'fixture'
        prefix = """
import os
from pathlib import Path
scenario = os.environ['SCENARIO']
if scenario == 'hidepid':
    Path.read_text = lambda *a, **kw: 'proc /proc proc rw,hidepid=2 0 0'
elif scenario == 'denied':
    def unreadable(self):
        raise PermissionError
    Path.read_bytes = unreadable
elif scenario in ('rename', 'contested', 'lost_visibility'):
    mkdir = Path.mkdir
    def race(self, *a, **kw):
        mkdir(self, *a, **kw)
        if self.name == 'results space':
            path = Path('game space/Temp/UnityLockfile')
            if scenario == 'lost_visibility':
                def unreadable(self):
                    raise PermissionError
                Path.read_bytes = unreadable
            elif scenario == 'rename':
                path.rename('old')
                path.write_text('replacement')
            else:
                try:
                    os.close(os.open(path, os.O_RDONLY | os.O_NONBLOCK))
                except BlockingIOError:
                    pass  # The attempted open signals a lease break.
    Path.mkdir = race
"""
        source = wrapper.read_text()
        fixture.write_text(source.replace("<<'PY'\n", "<<'PY'\n" + prefix, 1))
        fixture.chmod(0o700)
        for kind, expected in [('hidepid', 'visibility restricted'), ('denied', 'visibility restricted'),
                               ('lost_visibility', 'visibility restricted'),
                               ('contested', 'lease contested'), ('rename', 'changed')]:
            command = self.command(extra=['--allow-stale-lock'], kind=kind)
            command['args'][0] = str(fixture)
            result = subprocess.run(**command, timeout=6)
            self.assertEqual(result.returncode, 125, result.stderr + result.stdout)
            self.assertIn(expected, json.loads(result.stdout)['reason'])
            self.assertFalse(self.launch.exists())
        self.assertEqual(lock.read_text(), 'replacement')
        self.assertEqual((self.root / 'old').read_text(), 'leave this intact')

    def ready(self, command):
        process = subprocess.Popen(**command, start_new_session=True)
        def cleanup():
            if process.poll() is None:
                process.terminate()
            process.communicate(timeout=6)
        self.addCleanup(cleanup)
        self.assertTrue(select.select([process.stdout], [], [], 4)[0])
        self.assertEqual(process.stdout.readline().strip(), 'READY')
        return process

    def test_live_editor(self):
        for argv in (['-projectPath', 'alias/'], ['-projectPath', str(self.alias) + '/'],
                     ['-projectPath=game space'], []):
            command = self.command(kind='editor')
            command['args'] = [str(self.mock), *argv]
            editor = self.ready(command)
            self.launch.unlink()
            self.assertIn('live Editor', self.check(125)['reason'])
            self.assertFalse(self.launch.exists())
            self.assertIsNone(editor.poll())
            editor.terminate()
            editor.communicate(timeout=3)

    def check_tree(self):
        for pid in (self.root / 'tree').read_text().split():
            self.assertFalse(Path('/proc', pid).exists(), 'mock still present: ' + pid)
        self.assertTrue((self.root / 'term').exists())

    def test_timeout(self):
        before = time.monotonic()
        info = self.check(124, 'editmode', ['--timeout', '1'], kind='spin')
        self.assertEqual(info['reason'], 'timeout')
        self.assertTrue(1.9 <= time.monotonic()-before < 6)
        self.check_tree()

    def test_signals_and_concurrent_wrapper(self):
        for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
            process = self.ready(self.command(kind='early'))
            self.assertIn('another gate', self.check(125, project='alias/')['reason'])
            process.send_signal(sig)
            out, err = process.communicate(timeout=5)
            self.assertEqual(process.returncode, 128+sig, err + out)
            self.assertEqual(json.loads(out)['reason'], 'interrupted')
            self.check_tree()
            (self.root / 'term').unlink()

    def tearDown(self):
        # Every gate invocation was pinned to a scratch path, including negative cases.
        for command in self.commands:
            binary = Path(command[command.index('--unity-bin')+1])
            self.assertEqual(binary.parent, self.root)
            self.assertFalse(binary.is_symlink())


suite = unittest.defaultTestLoader.loadTestsFromTestCase(Gates)
result = unittest.TextTestRunner(verbosity=2, stream=sys.stdout).run(suite)
failed = len(result.errors) + len(result.failures)
print(f'PASS {result.testsRun-failed} FAIL {failed}')
sys.exit(not result.wasSuccessful())
PY
