#!/usr/bin/env bash
# Scenario 2 screen picker, server end-to-end: starts the BUILT Release UI process on an OS-assigned loopback port, checks
# that the served dialog module offers the Scenario 2 card, then POSTs the exact create body that
# tests/woodland-picker/scenario2-picker.test.mjs asserts the dialog builds, and reads back the 3-rack woodland.
# Usage: tests/woodland-picker/run-scenario2-picker-edge.sh
#   Build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers   (the test never builds)
# Needs bash, curl, python3. Exit 0 only if every check passes.
set -euo pipefail

p1_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
repo="$(git -C "$p1_root" rev-parse --show-toplevel)"
dotnet_bin="${DOTNET:-${DOTNET_ROOT:-$HOME/.dotnet}/dotnet}"
[[ -x "$dotnet_bin" ]] || dotnet_bin="$HOME/.dotnet/dotnet"
ui_dll="$p1_root/src/Ui/bin/Release/net8.0/sitkap1-ui.dll"
fixture_name="p1d-30m-sitka-adult-v1.sitkap1fx.json"

[[ -x "$dotnet_bin" ]] || { echo "STOP: dotnet not executable (set DOTNET)" >&2; exit 2; }
[[ -f "$ui_dll" ]] || { echo "STOP: build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers" >&2; exit 2; }
command -v curl > /dev/null && command -v python3 > /dev/null || { echo "STOP: curl and python3 are required" >&2; exit 2; }

scratch="$(mktemp -d "${TMPDIR:-/tmp}/ccf-s2-picker.XXXXXXXX")"
case "$(cd "$scratch" && pwd -P)/" in "$repo"/*) echo "STOP: TMPDIR is inside the repository" >&2; rm -rf -- "$scratch"; exit 2 ;; esac
server_pid=""
cleanup() {
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2> /dev/null; then kill -INT "$server_pid" 2> /dev/null || true; sleep 1; fi
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2> /dev/null; then kill -KILL "$server_pid" 2> /dev/null || true; fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT

fail=0
pass() { echo "PASS $*"; }
bad() { echo "FAIL $*"; fail=1; }
check() { local label="$1"; shift; if "$@"; then pass "$label"; else bad "$label"; fi; }
git_status() { git -C "$repo" status --porcelain --untracked-files=all -- Tools/MultiRackSitkaP1Lab; }
status_before="$(git_status)"

mkdir -p "$scratch/work/fixtures/derived" "$scratch/xdg"
cat -- "$p1_root/fixtures/derived/$fixture_name" > "$scratch/work/fixtures/derived/$fixture_name"

# Job control gives the process its own process group with the default SIGINT action, as in an interactive terminal.
set -m
( cd "$scratch/work" && exec env XDG_DATA_HOME="$scratch/xdg" ASPNETCORE_ENVIRONMENT=Development \
    "$dotnet_bin" "$ui_dll" "$scratch/work/fixtures/derived" --multi-experiment=ma-1 ) > "$scratch/server.out" 2> "$scratch/server.err" &
server_pid=$!
set +m
url=""
for _ in $(seq 1 300); do
  url="$(grep -oE 'http://127\.0\.0\.1:[0-9]+/s/[0-9a-f]{64}/' "$scratch/server.out" | head -1 || true)"
  [[ -n "$url" ]] && break
  kill -0 "$server_pid" 2> /dev/null || break
  sleep 0.1
done
if [[ -z "$url" ]]; then bad "S01 the process printed no launch URL"; sed 's/^/    /' "$scratch/server.err"; exit 1; fi
port="${url#http://127.0.0.1:}"; port="${port%%/*}"
origin="http://127.0.0.1:$port"
pass "S01 server up on ephemeral loopback port $port (pid $server_pid)"

# The fence the page's currentFence() sends: view.sessionId, view.source, view.planStateRevision.
curl -sS --max-time 20 -H "Origin: $origin" "${url}api/multi/view" -o "$scratch/view0.json" -w '%{http_code}' > "$scratch/view0.code"
check "F01 GET api/multi/view answers 200" test "$(cat "$scratch/view0.code")" = 200
python3 - "$scratch/view0.json" "$scratch/fence.json" << 'PY'
import json, sys
doc = json.load(open(sys.argv[1]))
v = doc["view"] if "view" in doc else doc
fence = {"sessionId": v["sessionId"], "source": v["source"], "planStateRevision": v["planStateRevision"]}
json.dump(fence, open(sys.argv[2], "w"))
print("fence: " + json.dumps(fence))
PY

# W: the served module carries the card.
curl -sS --max-time 20 "${url}multi/dialogs/woodland.js" -o "$scratch/woodland.served.js" -w '%{http_code}' > "$scratch/js.code"
check "W01 the served multi/dialogs/woodland.js answers 200" test "$(cat "$scratch/js.code")" = 200
check "W02 served module contains the preset id" grep -qF 'working-mixed-forest-v1' "$scratch/woodland.served.js"
check "W03 served module contains the exact title" grep -qF 'Scenario 2 — Working Mixed Forest' "$scratch/woodland.served.js"
check "W04 served module contains the exact description" python3 - "$scratch/woodland.served.js" << 'PY'
import sys
t = open(sys.argv[1], encoding="utf-8").read()
# The description is written as two joined string literals in source; compare after removing the join.
flat = t.replace("' +\n    '", "")
want = "A 60×80 m (0.48 ha) 3-rack developing mixed stand: 50% Sitka spruce, 20% Scots pine, 15% Sessile oak, and 15% European beech arranged in realistic spatial pockets."
sys.exit(0 if want in flat else 1)
PY

# C: the create call with the exact body the dialog builds (see scenario2-picker.test.mjs expectedBody()).
python3 - "$scratch/fence.json" "$scratch/body.json" << 'PY'
import json, sys
fence = json.load(open(sys.argv[1]))
body = {"fence": fence, "choice": "preset", "presetId": "working-mixed-forest-v1", "recipe": None, "builder": None,
        "economyEnabled": True, "confirmDiscardUnsaved": False, "jayAcornDispersal": True, "nearbyOakWoodland": False,
        "stormModel": 0, "standingDeadwood": True}
json.dump(body, open(sys.argv[2], "w"))
print("POST body: " + json.dumps(body))
PY
curl -sS --max-time 60 -X POST -H "Origin: $origin" -H 'Content-Type: application/json' --data-binary "@$scratch/body.json" \
  "${url}api/multi/woodland/new" -o "$scratch/new.json" -w '%{http_code}' > "$scratch/new.code"
echo "create status: $(cat "$scratch/new.code")"
check "C01 POST api/multi/woodland/new answers 200" test "$(cat "$scratch/new.code")" = 200
check "C02 reply facts: 3 racks MA-A..MA-C, experiment mad-fm-working-mixed-forest-v1, non-empty trees per rack" python3 - "$scratch/new.json" << 'PY'
import json, sys
d = json.load(open(sys.argv[1]))
print("top-level keys: " + ", ".join(sorted(d.keys())))
v = d["view"]
areas = v["areas"]
ids = [a["areaId"] for a in areas]
print("view.areas ids: " + json.dumps(ids))
exp = v.get("experiment", {}).get("experimentId")
print("view.experiment.experimentId: " + str(exp))
counts = [len(a["trees"]) for a in areas]
print("trees per rack: " + json.dumps(counts))
ok = ids == ["MA-A", "MA-B", "MA-C"] and exp == "mad-fm-working-mixed-forest-v1" and all(c > 0 for c in counts)
sys.exit(0 if ok else 1)
PY

# Z: clean shutdown, nothing left behind.
kill -INT "$server_pid" 2> /dev/null || true
for _ in $(seq 1 150); do kill -0 "$server_pid" 2> /dev/null || break; sleep 0.1; done
if kill -0 "$server_pid" 2> /dev/null; then
  bad "Z01 still running 15 s after SIGINT (sending SIGKILL so the checks below can finish)"
  kill -KILL "$server_pid" 2> /dev/null || true
else
  pass "Z01 the process ended after SIGINT"
fi
rc=0; wait "$server_pid" 2> /dev/null || rc=$?
server_pid=""
check "Z02 exit status 0 (got $rc)" test "$rc" = 0
check "Z03 tracked tree unchanged (git status of Tools/MultiRackSitkaP1Lab identical before and after)" test "$(git_status)" = "$status_before"
trap - EXIT
rm -rf -- "$scratch"
check "Z04 scratch directory removed" test ! -e "$scratch"
check "Z05 no leftover server process for this scratch dir" bash -c '! pgrep -f "$1" > /dev/null' _ "$(basename "$scratch" | sed 's/./[&]/1')"

if [[ "$fail" == 0 ]]; then echo "SCENARIO2-PICKER-EDGE PASS"; exit 0; fi
echo "SCENARIO2-PICKER-EDGE FAIL"; exit 1
