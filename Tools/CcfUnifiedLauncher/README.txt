The Continuous Cover Forester
Private test build for 64-bit Windows

This copy is unsigned. Check its source before opening it.
Unpack the whole folder, keep the folders together and open CCFSimulator.exe.

The simulator opens straight away and fills the screen. Press F11 to switch
between full screen and a normal window. Press Alt+F4 to close it. The map
needs Microsoft Edge WebView2 Runtime, which Windows 11 includes. If it can’t
open or stops, a message explains why. Choose Reopen the map to try again.

Enter the 3D woodland from inside the simulator: choose Walk This Rack in 3D
in Scenario 1, or in a woodland you made yourself. The walk opens in its own
window, and closing it brings you back to the map. Put the full 3D woodland
build, including CCF.exe, in the UnityPlayer folder next to CCFSimulator.exe.

Begin Scenario 1 always opens an observe-only walk. Walk This Rack in 3D
allows marking when Management requests it and the server permits it.
The launcher adds --observe-only unless walkKind is "rack" and observeOnly
is the boolean false. It passes --ccf-walk-kind=intro or --ccf-walk-kind=rack for
those exact kinds. Older requests without a kind stay observe-only with no
kind flag. An invalid kind prevents launch.

Save in the simulator before closing it. Map saves and settings are in
%LOCALAPPDATA%\CCFSimulator.

See Notices and the 3D build’s own Notices folder for credits and terms.
