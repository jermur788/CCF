import subprocess, sys, shutil, os
lab = sys.argv[1]
M = [
 ("M1 disable Demo 1 clearance", "src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs",
  ": recipe.ClearExtractionRackCorridors ? Year0RackClearance.BuildDemo1Layout",
  ": recipe.ClearExtractionRackCorridors && recipe.Seed < 0 ? Year0RackClearance.BuildDemo1Layout"),
 ("M2 entrance back on the rack centre", "src/Core/MultiArea/ForestMaker/RectangularSurroundAnchors.cs",
  "        if (entranceOnCorridor)\n", "        if (entranceOnCorridor && widthM < 0)\n"),
 ("M3 readout omits corridors", "src/Core/MultiArea/MultiAreaUiReadout.cs",
  "if (recipe is null || !recipe.ClearExtractionRackCorridors) return null;",
  "if (recipe is null || !recipe.ClearExtractionRackCorridors || recipe.Seed > 0) return null;"),
 ("M4 entrance tie goes to the upper index", "src/Core/MultiArea/ForestMaker/RectangularSurroundAnchors.cs",
  "            if (distance < bestDistance)\n", "            if (distance <= bestDistance)\n"),
 ("M5 opt-in not persisted in canonical bytes", "src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs",
  "        if (ClearExtractionRackCorridors)\n            writer.Bool(", "        if (ClearExtractionRackCorridors && WidthM < 0)\n            writer.Bool("),
 ("M6 corridor 1 m off the rack boundary", "src/Core/MultiArea/ForestMaker/Year0RackClearance.cs",
  "var offsets = Array.ConvertAll(centresMm, centreMm => centreMm / 1_000.0);",
  "var offsets = Array.ConvertAll(centresMm, centreMm => centreMm / 1_000.0 + (widthM > 0 ? 1.0 : 0.0));"),
]
dll = os.path.join(lab, "tests/Core.Tests/bin/Release/net8.0")
for name, rel, a, b in M:
    p = os.path.join(lab, rel)
    orig = open(p).read()
    assert orig.count(a) == 1, name
    open(p, "w").write(orig.replace(a, b))
    try:
        r = subprocess.run(["timeout", "180", "/usr/bin/dotnet", "build", "tests/Core.Tests/SitkaP1.Core.Tests.csproj", "-c", "Release", "-nologo"], cwd=lab, capture_output=True, text=True)
        if r.returncode != 0:
            print(name, "BUILD FAILED"); print(r.stdout[-1500:]); continue
        t = subprocess.run(["timeout", "180", "/usr/bin/dotnet", "SitkaP1.Core.Tests.dll"], cwd=dll, capture_output=True, text=True)
        fails = [l[:140] for l in t.stdout.splitlines() if l.startswith("FAIL")]
        print(f"{name}: exit={t.returncode} {'KILLED' if t.returncode != 0 else 'SURVIVED'} :: {t.stdout.strip().splitlines()[-1]}")
        for f in fails: print("    " + f)
    finally:
        open(p, "w").write(orig)
