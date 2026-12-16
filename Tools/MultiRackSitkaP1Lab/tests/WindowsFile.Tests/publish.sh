#!/usr/bin/env bash
# From the Linux checkout with the verified .p0ref already installed.
set -euo pipefail
cd "$(dirname "$0")/../.."
archive="$(realpath -m "${1:?supply an absolute output zip path}")"
[[ ! -e "$archive" && "$archive" == *.zip ]] || { echo "Choose a new .zip file"; exit 1; }
scratch="$(mktemp -d)"
trap 'rm -rf -- "$scratch"' EXIT
runner=tests/WindowsFile.Tests
bundle="$scratch/bundle"
dotnet run -c Release --project "$runner" -- --write-linux "$scratch/linux"
dotnet publish "$runner" -c Release -r win-x64 --self-contained true -o "$bundle"
dotnet publish src/Ui -c Release -r win-x64 --self-contained true -o "$bundle/server"
mv "$scratch/linux" "$bundle/linux"
printf '%s\r\n' '@echo off' 'setlocal' 'cd /d "%~dp0" || exit /b 1' \
    'echo Checking the simulator. Please wait until the summary appears.' \
    'echo If this is the only line, the checks did not finish.>Results.txt' \
    'WindowsFile.Tests.exe >Results.tmp 2>nul' \
    'if errorlevel 1 echo Checks failed or stopped early.>>Results.tmp' \
    'move /y Results.tmp Results.txt >nul' 'type Results.txt' 'echo.' \
    'echo Please return Results.txt to the developer.' 'pause' > "$bundle/Run checks.cmd"
(cd "$bundle" && zip -q -r "$scratch/checks.zip" .)
mv "$scratch/checks.zip" "$archive"
sha256sum "$archive"
