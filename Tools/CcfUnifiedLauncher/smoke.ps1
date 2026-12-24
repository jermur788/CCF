# Windows PowerShell 5.1, interactive desktop. Does not launch Unity or touch a saved game.
# Needs a map server that runs on Windows. A server that refuses to start fails this check,
# because without the map there is no way to start a walk and nothing to prove.
param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Net.WebSockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
public static class CcfSmoke {
    [DllImport("user32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    public static extern IntPtr FindWindowW(string className, string title);
    [DllImport("user32.dll", ExactSpelling = true)]
    public static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
    [DllImport("user32.dll", ExactSpelling = true)]
    public static extern bool PostMessageW(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", ExactSpelling = true)]
    public static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll", ExactSpelling = true)]
    public static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll", ExactSpelling = true)]
    public static extern IntPtr FindWindowExW(IntPtr parent, IntPtr after, IntPtr className, IntPtr title);

    // Sends one DevTools request and returns the first reply.
    public static string Ask(string address, string request) {
        using (var socket = new ClientWebSocket())
        using (var limit = new CancellationTokenSource(15000))
        using (var reply = new MemoryStream()) {
            socket.ConnectAsync(new Uri(address), limit.Token).Wait();
            socket.SendAsync(new ArraySegment<byte>(Encoding.UTF8.GetBytes(request)),
                WebSocketMessageType.Text, true, limit.Token).Wait();
            var buffer = new byte[8192];
            WebSocketReceiveResult part;
            do {
                part = socket.ReceiveAsync(new ArraySegment<byte>(buffer), limit.Token).Result;
                reply.Write(buffer, 0, part.Count);
            } while (!part.EndOfMessage);
            return Encoding.UTF8.GetString(reply.ToArray());
        }
    }
}
'@
if (Get-Process CCFSimulator -ErrorAction SilentlyContinue) { throw 'Close The Continuous Cover Forester first.' }
$stage = Join-Path $env:TEMP ('CCF smoke ' + [guid]::NewGuid())
$player = Join-Path $stage 'UnityPlayer'
$marker = Join-Path $player 'closed'
$arguments = Join-Path $player 'arguments'
$launcher = $null
$owned = @{}
$oldBrowserArguments = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
$port = 0

function Wait-ForCondition([scriptblock]$Test, [string]$Description, [int]$Seconds = 120) {
    $end = (Get-Date).AddSeconds($Seconds)
    do {
        if (& $Test) { return }
        Start-Sleep -Milliseconds 200
    } while ((Get-Date) -lt $end)
    throw "Timeout waiting for $Description"
}

function Find-Control($Root, [string]$Id) {
    $byId = [System.Windows.Automation.PropertyCondition]::new(
        [System.Windows.Automation.AutomationElement]::AutomationIdProperty, $Id)
    $Root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $byId)
}

function Remember-Children {
    # Take process handles before shutdown and follow the entire tree, including WebView2.
    $all = Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId
    $parents = @($launcher.Id)
    while ($parents.Count) {
        $next = @()
        foreach ($row in $all) {
            if ($parents -contains $row.ParentProcessId) {
                $child = Get-Process -Id $row.ProcessId -ErrorAction SilentlyContinue
                if ($child -and $child.StartTime -ge $launcher.StartTime) {
                    $null = $child.Handle
                    $owned[$child.Id] = $child
                    $next += $child.Id
                }
            }
        }
        $parents = $next
    }
}

function Count-Running([string]$Name) {
    @($owned.Values | Where-Object { !$_.HasExited -and $_.ProcessName -eq $Name }).Count
}

function Get-MapPage {
    # Nothing answers until the browser has started.
    try { $pages = Invoke-RestMethod "http://127.0.0.1:$port/json" -TimeoutSec 5 } catch { return }
    $pages | Where-Object { $_.type -eq 'page' -and $_.url -match '^http://127\.0\.0\.1:\d+/s/[a-f0-9]{64}/multi(#|$)' } |
        Select-Object -First 1
}

try {
    New-Item -ItemType Directory -Path $player -Force | Out-Null
    foreach ($item in 'CCFSimulator.exe','Server','Browser') {
        Copy-Item -LiteralPath (Join-Path $Folder $item) -Destination $stage -Recurse
    }
    # A stand-in player with a child of its own. Only the parent handles a normal close.
    # The grandchild must be reclaimed by the job.
    Add-Type -OutputAssembly (Join-Path $player 'CCF.exe') -OutputType WindowsApplication -ReferencedAssemblies System,System.Windows.Forms,System.Drawing -TypeDefinition @'
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Forms;
public class SmokeWalk {
    [STAThread] public static void Main(string[] args) {
        if (args.Length == 1 && args[0] == "child") { Thread.Sleep(Timeout.Infinite); return; }
        File.WriteAllLines(Path.Combine(Application.StartupPath, "arguments"), args);
        var form = new Form { Text = "CCF smoke walk" };
        form.Shown += delegate { Process.Start(new ProcessStartInfo(Application.ExecutablePath, "child") { UseShellExecute = false }); };
        form.FormClosing += delegate { File.WriteAllText(Path.Combine(Application.StartupPath, "closed"), "ok"); };
        Application.Run(form);
    }
}
'@
    # The crash check comes first, so a problem with the close dialog cannot hide its result.
    foreach ($mode in 'kill','close','return') {
        $owned = @{}
        foreach ($file in $marker,$arguments) { if (Test-Path $file) { Remove-Item -LiteralPath $file } }
        # Ask Windows for a free port, so this can't reach somebody else's browser. Each launch needs its own:
        # Windows can hold the last one for a while after the browser closes, and the next browser can't open it.
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
        $listener.Start()
        $port = $listener.LocalEndpoint.Port
        $listener.Stop()
        # Lets this script post the page's own walk request. The shipped app never opens this port.
        $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$port"
        $launcher = Start-Process (Join-Path $stage 'CCFSimulator.exe') -PassThru
        Wait-ForCondition { $launcher.Refresh(); $launcher.MainWindowTitle -eq 'The Continuous Cover Forester' } 'opening window'
        $window = $launcher.MainWindowHandle
        # The launcher shows the browser, its only child window, once the map has loaded. Wait for that. Before then the
        # page can still be blank under the map's address, and a walk request sent to it would be lost.
        # The button only appears after a failure. Look at the window afresh each time: an element taken just as the
        # window appears can stay empty for good, and would hide the button.
        Wait-ForCondition {
            $main = [System.Windows.Automation.AutomationElement]::FromHandle($window)
            if (Find-Control $main 'RestartButton') { throw "The map did not open: $((Find-Control $main 'Status').Current.Name)" }
            $browser = [CcfSmoke]::FindWindowExW($window, [IntPtr]::Zero, [IntPtr]::Zero, [IntPtr]::Zero)
            [CcfSmoke]::IsWindowVisible($browser) -and (Get-MapPage)
        } 'map'

        # The same message the page sends for rack 1, without registering a walk or touching the woodland.
        $page = Get-MapPage
        $bridge = ($page.url -replace '/multi(#.*)?$', '/') + 'api/unity-bridge/'
        $kind = if ($mode -eq 'return') { "observeOnly: false, walkKind: 'rack'" } else { "observeOnly: true, walkKind: 'intro'" }
        $script = "chrome.webview.postMessage({ type: 'ccf-walk-rack-3d', bridgeUrl: '$bridge', rackIndex: 0, $kind }); 'sent'"
        $request = @{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $script } } | ConvertTo-Json -Compress
        $reply = [CcfSmoke]::Ask($page.webSocketDebuggerUrl, $request) | ConvertFrom-Json
        if ($reply.result.result.value -ne 'sent') { throw 'The page could not ask for a walk' }
        Wait-ForCondition { Remember-Children; (Count-Running 'CCF') -eq 2 } 'walk and grandchild' 45
        if ([CcfSmoke]::IsWindowVisible($window) -or [CcfSmoke]::IsIconic($window)) { throw 'Map should be hidden during the walk' }
        $expected = "--ccf-bridge-url=$bridge|--ccf-bridge-rack=0"
        if ($mode -eq 'return') { $expected += '|--ccf-walk-kind=rack' }
        else { $expected += '|--observe-only|--ccf-walk-kind=observe' }
        if ((Get-Content $arguments) -join '|' -cne $expected) { throw 'Unexpected walk arguments' }

        # Everything that must disappear has to be running first, or its absence would prove nothing.
        Remember-Children
        if ((Count-Running 'sitkap1-ui') -ne 1 -or (Count-Running 'msedgewebview2') -lt 1 -or (Count-Running 'CCF') -ne 2) {
            throw 'Expected one map server, the browser, the walk and its child before closing'
        }
        if ($mode -eq 'kill') {
            $launcher.Kill()
        } else {
            if ($mode -eq 'return') {
                $walk = $owned.Values | Where-Object { !$_.HasExited -and $_.ProcessName -eq 'CCF' -and $_.MainWindowHandle -ne [IntPtr]::Zero }
                if (!$walk.CloseMainWindow()) { throw 'Could not return from the walk' }
                Wait-ForCondition { [CcfSmoke]::IsWindowVisible($window) -and ![CcfSmoke]::IsIconic($window) } 'map restored'
                Remember-Children
                if ((Get-MapPage).id -ne $page.id -or (Count-Running 'sitkap1-ui') -ne 1 -or (Count-Running 'CCF') -ne 1) {
                    throw 'Expected the original map and only the sleeping grandchild after return'
                }
            }
            # CloseMainWindow cannot find a hidden map. Use the original handle in both cases.
            if (![CcfSmoke]::PostMessageW($window, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)) { throw 'Could not request close' }
            Wait-ForCondition {
                # UI Automation does not list an owned message box under the desktop, and PowerShell 5.1
                # may not be able to press its buttons. Use Win32 instead. #32770 is the dialog class.
                $handle = [CcfSmoke]::FindWindowW('#32770', 'Close The Continuous Cover Forester?')
                if ($handle -ne [IntPtr]::Zero) {
                    [uint32]$owner = 0
                    $null = [CcfSmoke]::GetWindowThreadProcessId($handle, [ref]$owner)
                    if ($owner -eq $launcher.Id) {
                        # WM_COMMAND with IDYES is what the Yes button itself sends.
                        return [CcfSmoke]::PostMessageW($handle, 0x0111, [IntPtr]6, [IntPtr]::Zero)
                    }
                }
            } 'close confirmation' 45
        }
        if (!$launcher.WaitForExit(20000)) { throw "$mode did not exit" }
        # HasExited can be true while Windows is still ending a process, which then still holds its files. WaitForExit can't.
        Wait-ForCondition { @($owned.Values | Where-Object { !$_.WaitForExit(0) }).Count -eq 0 } 'zero surviving descendants' 45
        if (($mode -ne 'kill') -ne (Test-Path $marker)) { throw 'Unexpected graceful close marker' }
        Write-Output "PASS $mode - $($owned.Count) descendants observed (map server, browser, walk and its child), zero left"
    }
} finally {
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $oldBrowserArguments
    if ($launcher -and !$launcher.HasExited) { Remember-Children; $launcher.Kill(); $null = $launcher.WaitForExit(5000) }
    foreach ($child in $owned.Values) {
        if (!$child.HasExited) { $child.Kill(); $null = $child.WaitForExit(5000) }
    }
    if (Test-Path $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
}
