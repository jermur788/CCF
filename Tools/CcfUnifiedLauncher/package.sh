#!/usr/bin/env bash
# Linux, .NET SDK 8, Python 3, zip. Optional argument: unpacked S1B tester build.
set -euo pipefail
unity=${1:+$(realpath "$1")}
cd "$(dirname "$0")"
lab=../MultiRackSitkaP1Lab
pin=9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
ref=$lab/.p0ref
if [[ ! -e $ref && ! -L $ref ]]; then
    seed=${P0_SEED:?Set P0_SEED to the folder holding the frozen SitkaLab.Core.dll, SitkaLab.Core.dll.sha256 and provenance.txt}
    mkdir "$ref"
    cp "$seed"/{SitkaLab.Core.dll,SitkaLab.Core.dll.sha256,provenance.txt} "$ref/"
fi
if [[ -L $ref || $(sha256sum "$ref/SitkaLab.Core.dll" | cut -d' ' -f1) != "$pin" ||
      $(cut -d' ' -f1 "$ref/SitkaLab.Core.dll.sha256") != "$pin" ]] ||
   ! grep -Fxq "dllSha256=$pin" "$ref/provenance.txt" ||
   ! grep -Fq "<P0CoreExpectedSha256>$pin</P0CoreExpectedSha256>" "$lab/src/Core/SitkaP1.Core.csproj"; then
    echo "STOP: frozen reference mismatch" >&2
    exit 1
fi

if [[ -n $unity ]]; then
    for part in CCF.exe UnityPlayer.dll CCF_Data Notices package-manifest.json; do
        [[ -e "$unity/$part" ]] || { echo "Missing tester build item: $part" >&2; exit 1; }
    done
    [[ -z $(find "$unity" -type l -print -quit) ]] || { echo "Unexpected symlink in Unity build" >&2; exit 1; }
fi

mkdir -p output
stage=$(mktemp -d "$PWD/output/package.XXXXXX")
trap 'rm -rf "$stage"' EXIT
out=$stage/CCFSimulator
mkdir -p "$out"/{Server/fixtures,Notices,UnityPlayer}
publish=(-c Release -r win-x64 --self-contained true -warnaserror -p:DebugType=None)
dotnet publish Desktop/Desktop.csproj "${publish[@]}" -o "$stage/desktop"
cp "$stage/desktop/CCFSimulator.exe" "$out/"
cp -r "$stage/desktop/Browser" "$out/"
dotnet publish "$lab/src/Ui/SitkaP1.Ui.csproj" "${publish[@]}" -o "$out/Server"
cp -r "$lab/fixtures/derived" "$out/Server/fixtures/"
echo "$pin  $out/Server/SitkaLab.Core.dll" | sha256sum -c -
if [[ -n $unity ]]; then cp -r "$unity/." "$out/UnityPlayer/"; fi
cp README.txt "$out/"

# Use the actual runtime pack versions chosen by restore.
python3 - "$out" <<'PY'
from pathlib import Path
import json, shutil, struct, sys
out = Path(sys.argv[1])
dest = out / 'Notices'
assets = json.loads(Path('Desktop/obj/project.assets.json').read_text())
packages = [Path(p) for p in assets['packageFolders']]
for name in ['Microsoft.NETCore.App.Runtime.win-x64', 'Microsoft.WindowsDesktop.App.Runtime.win-x64',
             'Microsoft.AspNetCore.App.Runtime.win-x64', 'Microsoft.Web.WebView2']:
    source = assets if 'AspNetCore' not in name else json.loads(
        Path('../MultiRackSitkaP1Lab/src/Ui/obj/project.assets.json').read_text())
    versions = [item.split('/')[1] for item in source['libraries'] if item.startswith(name + '/')]
    for framework in source['project']['frameworks'].values():
        for dep in framework.get('downloadDependencies', []):
            if dep['name'].lower() == name.lower():
                versions.append(dep['version'].strip('[]').split(',')[0])
    version, = set(versions)
    pack = next(root/name.lower()/version for root in packages if (root/name.lower()/version).is_dir())
    files = [p for p in pack.iterdir() if p.name.upper().startswith(('LICENSE','NOTICE','THIRD-PARTY-NOTICES'))]
    if not files: raise RuntimeError('No notices for ' + name)
    folder = dest / (name + '-' + version)
    folder.mkdir()
    for path in files: shutil.copy(path, folder)

for file, subsystem in [('CCFSimulator.exe', 2), ('Browser/WebView2Loader.dll', 3), ('Server/sitkap1-ui.exe', 3)]:
    with (out / file).open('rb') as binary:
        header = binary.read(4096)
    offset = struct.unpack_from('<I', header, 60)[0]
    if (header[:2] != b'MZ' or header[offset:offset+6] != b'PE\0\0\x64\x86' or
        bool(struct.unpack_from('<H', header, offset+22)[0] & 0x2000) != file.endswith('.dll') or
        struct.unpack_from('<H', header, offset+24)[0] != 0x20b or
        struct.unpack_from('<H', header, offset+24+68)[0] != subsystem):
        raise RuntimeError('Unexpected PE header: ' + file)
    print(file, 'PE32+ x64', 'DLL' if file.endswith('.dll') else 'GUI' if subsystem == 2 else 'console')
for file in ['coreclr.dll','hostfxr.dll','Microsoft.AspNetCore.Server.Kestrel.Core.dll','sitkap1-ui.dll']:
    if not (out/'Server'/file).is_file(): raise RuntimeError('Missing ' + file)
PY
multi=$lab/src/Ui/multi
cp "$multi"/intro/fonts/OFL-*.txt "$out/Notices/"
cp "$multi/map/view25d/vendor/LICENSE.txt" "$out/Notices/three.js-LICENSE.txt"
cp "$lab/tests/Core/WoodlandImport/Fixtures/Qualified/ATTRIBUTION.json" "$out/Notices/"
cp "$multi/map/view25d/assets/README.md" "$out/Notices/Map-assets.md"
(cd "$stage" && zip -qr CCFSimulator.zip CCFSimulator)
# Replace only the named generated output, never merge stale files into a fresh publish.
if [[ -e output/CCFSimulator ]]; then
    previous=$(mktemp -d "$PWD/output/previous.XXXXXX")
    mv output/CCFSimulator "$previous/"
    echo "Previous unpacked folder preserved under $previous"
fi
mv "$out" "$stage/CCFSimulator.zip" output/
du -sh output/CCFSimulator{,.zip}
sha256sum output/CCFSimulator.zip
