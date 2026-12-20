#!/usr/bin/env bash
# Custom Woodland Builder end-to-end suite at both viewports, one after the other (never in parallel).
# Needs a Release build of the UI (dotnet build src/Ui -c Release), Node 22 and Chromium.
# DOTNET and CHROMIUM may point at the binaries; CCF_ANGLE defaults to gl (WebGL2 on the GPU's GL driver).
set -u
here="$(cd "$(dirname "$0")" && pwd)"
export CCF_ANGLE="${CCF_ANGLE:-gl}"
export NODE_OPTIONS="${NODE_OPTIONS:---no-warnings}"
status=0
for viewport in 1920x1080 1280x720; do
  timeout 900s node "$here/e2e.mjs" "$viewport" || status=1
done
exit $status
