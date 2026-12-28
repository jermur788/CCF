#!/usr/bin/env bash
# Installs this commit's Calibration Workbench behind the desktop icon on this computer. A copy that is already open keeps
# running the old version until it is closed. The version before stays in app-previous.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."
HOME_DIR="${CCF_WORKBENCH_HOME:-$HOME/.local/share/ccf-calibration-workbench}"
[ -x "$HOME_DIR/launch.sh" ] || { echo "The workbench is not set up on this computer." >&2; exit 1; }
[ -z "$(git status --porcelain -- .)" ] || { echo "Commit your changes first: what is installed must be a commit." >&2; exit 1; }
COMMIT="$(git rev-parse HEAD)"
TOP="$(git rev-parse --show-toplevel)"
LAB="$(git rev-parse --show-prefix)"
NEW="$(mktemp -d "$HOME_DIR/new-XXXXXX")"
trap 'rm -rf "$NEW"' EXIT

dotnet publish src/Ui/SitkaP1.Ui.csproj -c Release --nodeReuse:false -o "$NEW/app" -v quiet

# The source the chat assistant can read: code and documents, no pictures or other large files.
mkdir "$NEW/source"
git -C "$TOP" archive "HEAD:$LAB" src tests/Core tests/Core.Tests README.md |
  tar -x -C "$NEW/source" --exclude='*.bin' --exclude='*.png' --exclude='*.webp' --exclude='*.woff2' --exclude='vendor'
git -C "$TOP" archive HEAD Docs | tar -x -C "$NEW/source"
find "$NEW/source" -type f \( -size +2M -o -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.webp' -o -iname '*.pdf' -o -iname '*.zip' \) -delete

# Start the new copy once, on a throwaway basis, before it replaces anything.
LOG="$NEW/try.log"
XDG_DATA_HOME="$NEW/data" SITKAP1_CALIBRATION_TEST_MODE=mock-chat-provider dotnet "$NEW/app/sitkap1-ui.dll" "$HOME_DIR/fixtures/derived" >"$LOG" 2>&1 </dev/null &
TRY=$!
PAGE=""
for _ in $(seq 150); do
  PAGE="$(sed -n 's/^Open \(http.*\)$/\1calibration/p' "$LOG" | head -1)"
  [ -n "$PAGE" ] && break
  kill -0 "$TRY" 2>/dev/null || break
  sleep 0.2
done
OK=no
[ -n "$PAGE" ] && curl -fsS "$PAGE" | grep -q 'Calibration Workbench' && OK=yes
kill -TERM "$TRY" 2>/dev/null || true
wait "$TRY" 2>/dev/null || true
[ "$OK" = yes ] || { echo "The new version did not start, so nothing was installed." >&2; tail -5 "$LOG" >&2; exit 1; }

rm -rf "$HOME_DIR/app-previous"
mv "$HOME_DIR/app" "$HOME_DIR/app-previous"
mv "$NEW/app" "$HOME_DIR/app"
rm -rf "$HOME_DIR/source"
mv "$NEW/source" "$HOME_DIR/source"
cp "$HOME_DIR/BUILT-FROM.txt" "$HOME_DIR/app-previous/BUILT-FROM.txt"
echo "$COMMIT" > "$HOME_DIR/BUILT-FROM.txt"
echo "Installed $COMMIT. Close the open workbench and start it again from its icon."
