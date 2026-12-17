# Windows PowerShell 5.1, interactive desktop. Does not launch Unity or touch a real game.
param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
Add-Type -Namespace CcfSmoke -Name Native -MemberDefinition @'
[DllImport("user32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
public static extern IntPtr FindWindowW(string className, string title);
[DllImport("user32.dll", ExactSpelling = true)]
public static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
[DllImport("user32.dll", ExactSpelling = true)]
public static extern bool PostMessageW(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
'@
if (Get-Process CCFSimulator -ErrorAction SilentlyContinue) { throw 'Close The Continuous Cover Forester first.' }
$stage = Join-Path $env:TEMP ('CCF smoke ' + [guid]::NewGuid())
$player = Join-Path $stage 'UnityPlayer'
$marker = Join-Path $player 'closed'
$launcher = $null
$owned = @{}

function Wait-ForCondition([scriptblock]$Test, [string]$Description) {
    $end = (Get-Date).AddSeconds(45)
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

function Invoke-Control($Control) {
    $Control.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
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

try {
    New-Item -ItemType Directory -Path $player -Force | Out-Null
    foreach ($item in 'CCFSimulator.exe','Server','Browser') {
        Copy-Item -LiteralPath (Join-Path $Folder $item) -Destination $stage -Recurse
    }
    # Even on the refused server build, prove that a running child AND grandchild die.
    # Only the parent handles a normal close. The grandchild must be reclaimed by the job.
    Add-Type -OutputAssembly (Join-Path $player 'CCF.exe') -OutputType WindowsApplication -ReferencedAssemblies System,System.Windows.Forms,System.Drawing -TypeDefinition @'
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Forms;
public class SmokeWalk {
    [STAThread] public static void Main(string[] args) {
        if (args.Length != 0) { Thread.Sleep(Timeout.Infinite); return; }
        var form = new Form { Text = "CCF smoke walk" };
        form.Shown += delegate { Process.Start(new ProcessStartInfo(Application.ExecutablePath, "child") { UseShellExecute = false }); };
        form.FormClosing += delegate { File.WriteAllText(Path.Combine(Application.StartupPath, "closed"), "ok"); };
        Application.Run(form);
    }
}
'@
    # The crash check comes first, so a problem with the close dialog cannot hide its result.
    foreach ($mode in 'kill','close') {
        $owned = @{}
        if (Test-Path $marker) { Remove-Item $marker }
        $launcher = Start-Process (Join-Path $stage 'CCFSimulator.exe') -PassThru
        Wait-ForCondition { $launcher.Refresh(); $launcher.MainWindowTitle -eq 'The Continuous Cover Forester' } 'opening window'
        $main = [System.Windows.Automation.AutomationElement]::FromHandle($launcher.MainWindowHandle)
        Wait-ForCondition { Find-Control $main 'WalkButton' } 'walk button'
        Invoke-Control (Find-Control $main 'WalkButton')
        Wait-ForCondition {
            Remember-Children
            @($owned.Values | Where-Object { !$_.HasExited -and $_.ProcessName -eq 'CCF' }).Count -eq 2
        } 'walk and grandchild'
        Invoke-Control (Find-Control $main 'ManageButton')
        Wait-ForCondition {
            $status = Find-Control $main 'Status'
            ($status -and $status.Current.Name -like '*safely open its files on Windows*') -or
                (Find-Control $main 'BackButton')
        } 'known platform refusal or map'
        Remember-Children
        if ($mode -eq 'kill') {
            $launcher.Kill()
        } else {
            if (!$launcher.CloseMainWindow()) { throw 'Could not request close' }
            Wait-ForCondition {
                # UI Automation does not list an owned message box under the desktop, and PowerShell 5.1
                # may not be able to press its buttons. Use Win32 instead. #32770 is the dialog class.
                $handle = [CcfSmoke.Native]::FindWindowW('#32770', 'Close The Continuous Cover Forester?')
                if ($handle -ne [IntPtr]::Zero) {
                    [uint32]$owner = 0
                    $null = [CcfSmoke.Native]::GetWindowThreadProcessId($handle, [ref]$owner)
                    if ($owner -eq $launcher.Id) {
                        # WM_COMMAND with IDYES is what the Yes button itself sends.
                        return [CcfSmoke.Native]::PostMessageW($handle, 0x0111, [IntPtr]6, [IntPtr]::Zero)
                    }
                }
            } 'close confirmation'
        }
        if (!$launcher.WaitForExit(20000)) { throw "$mode did not exit" }
        Wait-ForCondition { @($owned.Values | Where-Object { !$_.HasExited }).Count -eq 0 } 'zero surviving descendants'
        if (($mode -eq 'close') -ne (Test-Path $marker)) { throw 'Unexpected graceful close marker' }
        Write-Output "PASS $mode - $($owned.Count) descendants observed, zero left"
    }
} finally {
    if ($launcher -and !$launcher.HasExited) { Remember-Children; $launcher.Kill(); $null = $launcher.WaitForExit(5000) }
    foreach ($child in $owned.Values) {
        if (!$child.HasExited) { $child.Kill(); $null = $child.WaitForExit(5000) }
    }
    if (Test-Path $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
}
