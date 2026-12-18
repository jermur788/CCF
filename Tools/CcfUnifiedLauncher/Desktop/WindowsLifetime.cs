using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows;

namespace Launcher;

internal static class WindowsLifetime
{
    [STAThread]
    public static void Main()
    {
        using var instance = new Mutex(false, @"Local\CCFSimulator", out bool first);
        if (!first)
        {
            MessageBox.Show("The Continuous Cover Forester is already open. Use Alt+Tab to return to it.", "The Continuous Cover Forester");
            return;
        }

        // Join before creating any children. Windows then puts them (and their children)
        // in the job at creation, even if the launcher dies during Process.Start.
        // This unnamed, non-inheritable handle belongs to the process until OS teardown.
        // Closing it earlier would terminate the launcher itself.
        var job = CreateJobObjectW(0, null);
        var limits = new ExtendedLimitInformation { LimitFlags = 0x2000 }; // KILL_ON_JOB_CLOSE
        if (job == 0 || !SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(limits)) ||
            !AssignProcessToJobObject(job, GetCurrentProcess()))
        {
            MessageBox.Show("Windows couldn’t start the simulator safely. Please try again from the unpacked folder.", "The Continuous Cover Forester");
            return;
        }
        new Application().Run(new Home());
    }

    // Interrupt makes this process ignore Ctrl+C, and new children inherit that choice.
    // Undo it before each server start, or a second server would ignore its polite stop.
    public static void LetChildrenHearInterrupt() => SetConsoleCtrlHandler(0, false);

    // CreateNoWindow gives the console server a private, invisible console.
    // Send Ctrl+C there alone. Never broadcast to the terminal that started us.
    public static void Interrupt(Process child)
    {
        if (child.HasExited || !AttachConsole((uint)child.Id)) return;
        try
        {
            if (SetConsoleCtrlHandler(0, true)) GenerateConsoleCtrlEvent(0, 0);
        }
        finally { FreeConsole(); }
    }

    // Win64 JOBOBJECT_EXTENDED_LIMIT_INFORMATION. Only LimitFlags is non-zero.
    [StructLayout(LayoutKind.Explicit, Size = 144)]
    private struct ExtendedLimitInformation
    {
        [FieldOffset(16)] public uint LimitFlags;
    }

    [DllImport("kernel32", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern nint CreateJobObjectW(nint attributes, string? name);
    [DllImport("kernel32")] private static extern nint GetCurrentProcess();
    [DllImport("kernel32")] private static extern bool SetInformationJobObject(nint job, int type, ref ExtendedLimitInformation info, int size);
    [DllImport("kernel32")] private static extern bool AssignProcessToJobObject(nint job, nint process);
    [DllImport("kernel32")] private static extern bool AttachConsole(uint id);
    [DllImport("kernel32")] private static extern bool FreeConsole();
    [DllImport("kernel32")] private static extern bool SetConsoleCtrlHandler(nint handler, bool add);
    [DllImport("kernel32")] private static extern bool GenerateConsoleCtrlEvent(uint signal, uint group);
}
