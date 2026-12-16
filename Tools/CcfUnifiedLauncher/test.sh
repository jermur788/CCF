#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
lab=../MultiRackSitkaP1Lab
dotnet build "$lab/src/Ui" -c Release
dotnet run --project Tests -c Release -- "$lab/src/Ui/bin/Release/net8.0" "$lab/fixtures/derived"
