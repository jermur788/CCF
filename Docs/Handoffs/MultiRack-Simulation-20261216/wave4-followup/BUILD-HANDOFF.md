# Wave 4 bounded follow-up

## Reproduction

Run from `Tools/MultiRackSitkaP1Lab` on Linux. Use a fresh external output folder for each run. The browser drivers use Chromium with ANGLE GL. The two Playwright drivers use the existing runtime through `PLAYWRIGHT_MODULE`. Set `DOTNET` and `CHROMIUM` to the installed executables and `UI_DLL` to the absolute path of the Release UI DLL.

Finish both builds before starting smoke. Keep the entire lab unchanged until smoke exits. Z03 checks timestamps and sizes, including generated files. During the first smoke on `68a65841`, a concurrent build wrote 48 files in the two projects' bin and obj directories. Z03 failed, Z04 passed and the total was 384 passed and 1 failed. See `68a65841-smoke.log` and `smoke-overlap.log`.

```bash
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/intro-three-page/check-intro-contract.mjs
find tests -type f \( -name '*.test.mjs' -o -name 'test-*.mjs' \) | sort |
  while read -r file; do MG_UNITS_VERBOSE=1 node "$file" || exit 1; done
bash tests/ui-smoke-multiarea.sh "$OUT/smoke"
```
