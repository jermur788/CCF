// Did a UI server stop the way a driver asked it to? One rule for every driver.
//
// Linux: SIGINT reaches the server, which shuts itself down, so the check is exit code 0 and nothing on stderr.
// Windows: Node cannot send Ctrl+C to one child. child.kill('SIGINT') ends the process at once, and Node reports
// { code: null, signal: 'SIGINT' }. That says nothing about the server's own shutdown code, so on Windows this only proves
// that the server ran until the driver ended it and wrote nothing to stderr. A crash, an early exit with an error code, a
// server that had to be killed after the time limit, and any stderr output still fail on both systems.
export function serverStoppedCleanly(exit, stderr, platform = process.platform) {
  if (!exit || exit.killed || String(stderr).trim()) return false;
  if (exit.code === 0) return true;
  return platform === 'win32' && exit.code === null && exit.signal === 'SIGINT';
}

export const STOP_LABEL = process.platform === 'win32'
  ? 'server ran until the driver ended it, with empty stderr (Windows: its own exit code cannot be read)'
  : 'server stopped cleanly on SIGINT with empty stderr';
