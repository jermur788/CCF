#!/usr/bin/env bash
# From the Linux checkout with the verified .p0ref already installed.
set -euo pipefail
cd "$(dirname "$0")/../.."
archive="$(realpath -m "${1:?supply an absolute output zip path}")"
[[ ! -e "$archive" && "$archive" == *.zip ]] || { echo "Choose a new .zip file"; exit 1; }
[[ -z "$(git status --porcelain)" ]] || { echo "Commit changes before publishing"; exit 1; }
revision="$(git rev-parse HEAD)"
scratch="$(mktemp -d)"
trap 'rm -rf -- "$scratch"' EXIT
runner=tests/WindowsFile.Tests
bundle="$scratch/bundle"
dotnet run -c Release --project "$runner" -- --write-linux "$scratch/linux"
dotnet publish "$runner" -c Release -r win-x64 --self-contained true -p:SourceRevisionId="$revision" -o "$bundle"
dotnet publish src/Ui -c Release -r win-x64 --self-contained true -p:SourceRevisionId="$revision" -o "$bundle/server"
mv "$scratch/linux" "$bundle/linux"
sed 's/$/\r/' "$runner/RunChecks.cmd" > "$bundle/Run checks.cmd"
printf '%s\r\n' "$revision" > "$bundle/Source.txt"
(cd "$bundle" && find . -type f -printf '%P\n' | LC_ALL=C sort | sed 's|/|\\|g;s/$/\r/') > "$scratch/Required.txt"
mv "$scratch/Required.txt" "$bundle/"
(cd "$bundle" && zip -q -r "$scratch/checks.zip" .)
mv "$scratch/checks.zip" "$archive"
sha256sum "$archive"
