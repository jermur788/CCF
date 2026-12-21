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
# Ask Windows for a free port, so this can't reach somebody else's browser.
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$listener.Start()
$port = $listener.LocalEndpoint.Port
$listener.Stop()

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
    # Lets this script post the page's own walk request. The shipped app never opens this port.
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$port"
    # The crash check comes first, so a problem with the close dialog cannot hide its result.
    $cases = @(
        @{ Mode = 'kill';  Kind = 'legacy'; Flags = '--observe-only' }
        @{ Mode = 'kill';  Kind = 'rack';   Flags = '--ccf-walk-kind=rack' }
        @{ Mode = 'close'; Kind = 'intro';  Flags = '--observe-only|--ccf-walk-kind=intro' }
        @{ Mode = 'close'; Kind = 'legacy'; Flags = '--observe-only' }
    )
    foreach ($case in $cases) {
        $mode = $case.Mode
        $owned = @{}
        foreach ($file in $marker,$arguments) { if (Test-Path $file) { Remove-Item -LiteralPath $file } }
        $launcher = Start-Process (Join-Path $stage 'CCFSimulator.exe') -PassThru
        Wait-ForCondition { $launcher.Refresh(); $launcher.MainWindowTitle -eq 'The Continuous Cover Forester' } 'opening window'
        $main = [System.Windows.Automation.AutomationElement]::FromHandle($launcher.MainWindowHandle)
        # The map replaces the opening message. The button only appears after a failure.
        Wait-ForCondition {
            if (Find-Control $main 'RestartButton') { throw "The map did not open: $((Find-Control $main 'Status').Current.Name)" }
            (Get-MapPage) -and !(Find-Control $main 'Status')
        } 'map'

        # Request marking for both kinds to check the intro override. Leave legacy requests at three fields.
        $page = Get-MapPage
        $bridge = ($page.url -replace '/multi(#.*)?$', '/') + 'api/unity-bridge/'
        $message = [ordered]@{ type = 'ccf-walk-rack-3d'; bridgeUrl = $bridge; rackIndex = 0 }
        if ($case.Kind -ne 'legacy') {
            $message['observeOnly'] = $false
            $message['walkKind'] = $case.Kind
        }
        $script = "chrome.webview.postMessage($($message | ConvertTo-Json -Compress)); 'sent'"
        $request = @{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $script } } | ConvertTo-Json -Compress
        $reply = [CcfSmoke]::Ask($page.webSocketDebuggerUrl, $request) | ConvertFrom-Json
        if ($reply.result.result.value -ne 'sent') { throw 'The page could not ask for a walk' }
        Wait-ForCondition { Remember-Children; (Count-Running 'CCF') -eq 2 } 'walk and grandchild' 45
        $expected = "--ccf-bridge-url=$bridge|--ccf-bridge-rack=0|$($case.Flags)"
        if ((Get-Content $arguments) -join '|' -cne $expected) { throw "Unexpected $($case.Kind) walk arguments" }

        # Everything that must disappear has to be running first, or its absence would prove nothing.
        Remember-Children
        if ((Count-Running 'sitkap1-ui') -ne 1 -or (Count-Running 'msedgewebview2') -lt 1 -or (Count-Running 'CCF') -ne 2) {
            throw 'Expected one map server, the browser, the walk and its child before closing'
        }
        if ($mode -eq 'kill') {
            $launcher.Kill()
        } else {
            if (!$launcher.CloseMainWindow()) { throw 'Could not request close' }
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
        Wait-ForCondition { @($owned.Values | Where-Object { !$_.HasExited }).Count -eq 0 } 'zero surviving descendants' 45
        if (($mode -eq 'close') -ne (Test-Path $marker)) { throw 'Unexpected graceful close marker' }
        Write-Output "PASS $mode $($case.Kind) - $($owned.Count) descendants observed (map server, browser, walk and its child), zero left"
    }
} finally {
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $oldBrowserArguments
    if ($launcher -and !$launcher.HasExited) { Remember-Children; $launcher.Kill(); $null = $launcher.WaitForExit(5000) }
    foreach ($child in $owned.Values) {
        if (!$child.HasExited) { $child.Kill(); $null = $child.WaitForExit(5000) }
    }
    if (Test-Path $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
}
