#!/usr/bin/env bash
# Prepare and check one CCF worktree for 2D simulator work (Linux). Safe to run again: it only ever adds missing .p0ref files.
# Run with --help for usage and exit codes.
set -euo pipefail

readonly DLL="SitkaLab.Core.dll"
readonly DLL_SHA256="9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3"
# The same pins as build-p0-core-ref.sh; 2d-gate.sh requires these exact lines in a seed's provenance.txt.
readonly P0_COMMIT="a7f41983c2f2f233b8fe999d1a5b10e72bdd2866"
readonly P0_TREE="f212c8f64fb28b83aa870c7b5b7c72e03051e46a"
readonly PROTECTED_PORTS="33767 43649 46593 34567"

usage() {
  cat <<'USAGE'
Usage: Tools/MultiRackSitkaP1Lab/build/setup-worktree.sh [--p0ref-source <path>] [--dry-run] [--help]

Checks the worktree this script belongs to, installs the frozen engine file into
Tools/MultiRackSitkaP1Lab/.p0ref/ if it is missing, and checks the .NET SDK and Node.

  --p0ref-source <path>  Copy from this SitkaLab.Core.dll, or from the folder holding it.
                         Without it, the repository's other worktrees are searched, main one first.
  --dry-run              Report what would happen and write nothing.
  --help, -h             Show this help.

The engine file is only ever copied and checked against its pinned SHA-256, and installed
read-only. It is never rebuilt, and an existing file is never replaced.

Exit codes (as in 2d-gate.sh):
  0   Ready (with --dry-run: would be ready)
  2   Refused: not a CCF worktree, or .p0ref is a link or not a folder
  3   Prerequisite missing or wrong: engine file, global.json, .NET SDK (8.0.133 to 8.0.139) or Node
  64  Usage error
USAGE
}

usage_error() { echo "USAGE ERROR: $*" >&2; usage >&2; exit 64; }
refuse() { echo "REFUSED: $*" >&2; exit 2; }

problems=0
problem() { echo "PROBLEM: $*" >&2; problems=$((problems + 1)); }

p0ref_source=""
dry_run=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --p0ref-source)
      [[ $# -ge 2 && -n "$2" ]] || usage_error "--p0ref-source needs a path"
      p0ref_source="$2"; shift 2 ;;
    --dry-run) dry_run=1; shift ;;
    --help|-h) usage; exit 0 ;;
    *) usage_error "unknown argument: $1" ;;
  esac
done

# ---- 1. Worktree -------------------------------------------------------------------------------------------------------
p1_root="$(cd "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
prefix="$(git -C "$p1_root" rev-parse --show-prefix 2>/dev/null)" || refuse "not inside a Git worktree"
[[ "$prefix" == "Tools/MultiRackSitkaP1Lab/" ]] ||
  refuse "this script is not in the Tools/MultiRackSitkaP1Lab/build folder of a CCF worktree"
repo_root="$(cd "$p1_root/../.." && pwd -P)"
head_sha="$(git -C "$repo_root" rev-parse --verify HEAD 2>/dev/null)" || refuse "the worktree has no commit checked out"
branch="$(git -C "$repo_root" branch --show-current)"

echo "Worktree: $repo_root"
echo "Branch:   ${branch:-(detached HEAD)}"
echo "HEAD:     $head_sha"
# --no-optional-locks: a plain status may rewrite the index, which --dry-run must not do.
changes="$(git --no-optional-locks -C "$repo_root" status --porcelain)"
if [[ -z "$changes" ]]; then
  echo "Tree:     clean"
else
  echo "Tree:     NOT CLEAN, $(wc -l <<<"$changes") changed or untracked path(s); 2d-gate.sh refuses a dirty tree"
fi
if [[ -f "$p1_root/global.json" ]]; then
  echo "SDK pin:  Tools/MultiRackSitkaP1Lab/global.json found"
else
  problem "Tools/MultiRackSitkaP1Lab/global.json is missing"
fi

# ---- 2. Frozen engine file ---------------------------------------------------------------------------------------------
p0ref="$p1_root/.p0ref"

sha_of() { sha256sum < "$1" | cut -c1-64; }
is_pinned_dll() { [[ -f "$1" && ! -L "$1" && -r "$1" ]] && [[ "$(sha_of "$1")" == "$DLL_SHA256" ]]; }
# Reads the permission letters, because for root every file counts as writable.
is_read_only() { local mode; mode="$(stat -c %A -- "$1")" && [[ "$mode" != *w* ]]; }

# 2d-gate.sh accepts a seed folder only with a matching checksum file and provenance beside the DLL.
has_valid_companions() {
  local dir="$1" line
  [[ -f "$dir/$DLL.sha256" && ! -L "$dir/$DLL.sha256" && -f "$dir/provenance.txt" && ! -L "$dir/provenance.txt" ]] || return 1
  [[ "$(head -c 64 -- "$dir/$DLL.sha256")" == "$DLL_SHA256" ]] || return 1
  for line in "p0QualifiedCommit=$P0_COMMIT" "p0QualifiedTree=$P0_TREE" "dllSha256=$DLL_SHA256"; do
    grep -qxF -- "$line" "$dir/provenance.txt" || return 1
  done
}

# Sets source_dll to a verified copy. A copy with its companion files wins over a bare DLL found earlier.
source_dll=""
find_source() {
  local line candidate
  while IFS= read -r line; do
    [[ "$line" == "worktree "* ]] || continue
    candidate="${line#worktree }/Tools/MultiRackSitkaP1Lab/.p0ref/$DLL"
    [[ -e "$candidate" || -L "$candidate" ]] || continue
    if ! is_pinned_dll "$candidate"; then
      echo "P0 ref:   skipping $candidate (a link, unreadable, or the wrong checksum)"
      continue
    fi
    [[ -n "$source_dll" ]] || source_dll="$candidate"
    if has_valid_companions "$(dirname -- "$candidate")"; then source_dll="$candidate"; return; fi
  done < <(git -C "$repo_root" worktree list --porcelain)
}

staging=""
created_p0ref=0
cleanup() {
  if [[ -n "$staging" ]]; then rm -rf -- "$staging"; fi
  if [[ "$created_p0ref" -eq 1 ]]; then rmdir -- "$p0ref" 2>/dev/null || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Copies into a private folder first, so a failed or interrupted copy never leaves an unchecked DLL in place.
install_p0ref() {
  local source_dir names=() installed=() name from
  source_dir="$(dirname -- "$source_dll")"
  if has_valid_companions "$source_dir"; then
    for name in "$DLL.sha256" provenance.txt; do
      if [[ -e "$p0ref/$name" || -L "$p0ref/$name" ]]; then
        echo "P0 ref:   keeping the existing .p0ref/$name"
      else
        names+=("$name")
      fi
    done
  else
    echo "P0 ref:   NOTE: the source has no valid $DLL.sha256 and provenance.txt, so only the DLL is copied."
    echo "          That is enough to build. It is not enough for 2d-gate.sh --p0ref-dir, which needs all three."
  fi
  names+=("$DLL")   # last, so the DLL only appears once everything else is in place

  if [[ "$dry_run" -eq 1 ]]; then
    echo "P0 ref:   DRY RUN: would copy ${names[*]} from $source_dir"
    return
  fi
  if [[ ! -d "$p0ref" ]]; then mkdir -- "$p0ref"; created_p0ref=1; fi
  staging="$(mktemp -d -- "$p0ref/.setup.XXXXXXXX")"
  for name in "${names[@]}"; do
    from="$source_dir/$name"
    if [[ "$name" == "$DLL" ]]; then from="$source_dll"; fi   # --p0ref-source may name the file differently
    cp -- "$from" "$staging/$name" || { problem "could not copy $from; nothing was installed"; return; }
  done
  if ! is_pinned_dll "$staging/$DLL"; then
    problem "the copied $DLL does not match the pinned SHA-256; nothing was installed"
    return
  fi
  chmod a-w -- "$staging/$DLL" || true
  if ! is_read_only "$staging/$DLL"; then
    problem "the copied $DLL could not be made read-only; nothing was installed"
    return
  fi
  # A hard link never replaces a file, not even one that another process creates at this moment.
  for name in "${names[@]}"; do
    if ln -T -- "$staging/$name" "$p0ref/$name"; then
      rm -f -- "$staging/$name"
      installed+=("$name")
    else
      problem ".p0ref/$name could not be put in place. If another process has just created it, it was left alone; run this again."
      return
    fi
  done
  if is_pinned_dll "$p0ref/$DLL" && is_read_only "$p0ref/$DLL"; then
    echo "P0 ref:   installed ${installed[*]} from $source_dir; SHA-256 verified, $DLL is read-only"
  else
    problem "the installed .p0ref/$DLL is writable, or does not match the pinned SHA-256 $DLL_SHA256"
  fi
}

[[ ! -L "$p0ref" ]] || refuse ".p0ref is a symbolic link"
[[ ! -e "$p0ref" || -d "$p0ref" ]] || refuse ".p0ref exists and is not a folder"
[[ ! -L "$p0ref/$DLL" ]] || refuse ".p0ref/$DLL is a symbolic link"

if [[ -e "$p0ref/$DLL" ]]; then
  if is_pinned_dll "$p0ref/$DLL"; then
    echo "P0 ref:   already present, SHA-256 matches; left alone"
    has_valid_companions "$p0ref" ||
      echo "          NOTE: its checksum or provenance file is missing or invalid. Builds work; it cannot seed 2d-gate.sh."
  else
    problem ".p0ref/$DLL is not the frozen engine file (expected SHA-256 $DLL_SHA256)." \
      "It was left as it is. Move it away, then run this again."
  fi
elif [[ -n "$p0ref_source" ]]; then
  source_dll="$p0ref_source"
  if [[ -d "$source_dll" ]]; then source_dll="${source_dll%/}/$DLL"; fi
  if is_pinned_dll "$source_dll"; then
    install_p0ref
  else
    problem "--p0ref-source: $source_dll is missing, a link, unreadable, or not the pinned SHA-256 $DLL_SHA256"
  fi
else
  find_source
  if [[ -n "$source_dll" ]]; then
    install_p0ref
  else
    problem "no valid $DLL in any worktree of this repository. Pass --p0ref-source <path>." \
      "Do not rebuild it: a rebuilt file will not have the pinned checksum."
  fi
fi

# ---- 3. Tools ----------------------------------------------------------------------------------------------------------
# Only 8.0.133 to 8.0.139 are accepted. global.json alone would also allow later 8.0.1xx patches. `dotnet --version` run
# beside global.json prints the SDK a build would really use.
dotnet_found=""
dotnet_rejected=""
for candidate in "${DOTNET:-}" "${HOME:-}/.dotnet/dotnet" "$(type -P dotnet || true)"; do
  [[ -n "$candidate" ]] && candidate="$(type -P -- "$candidate")" || continue
  version="$(cd "$p1_root" && DOTNET_NOLOGO=1 DOTNET_CLI_TELEMETRY_OPTOUT=1 "$candidate" --version 2>/dev/null | tr -d '\r')" || version=""
  if [[ "$version" =~ ^8\.0\.13[3-9]$ ]]; then
    dotnet_found="$candidate"
    break
  fi
  dotnet_rejected+=" [$candidate: ${version:-no SDK that satisfies global.json}]"
done
if [[ -n "$dotnet_found" ]]; then
  echo ".NET SDK: $version ($dotnet_found)"
else
  problem ".NET SDK 8.0.133 to 8.0.139 not found. No other version is accepted.${dotnet_rejected:+ Tried:$dotnet_rejected}"
fi

# Ask Node itself which platform it is: under WSL, `node` can be a Windows node.exe or a script that starts one.
node_found="$(type -P -- "${NODE:-node}" || true)"
if [[ -z "$node_found" ]]; then
  problem "node not found on PATH (or at \$NODE)"
else
  node_info="$(NODE_OPTIONS='' "$node_found" -p 'process.platform + " " + process.version' 2>/dev/null | tr -d '\r')" || node_info=""
  if [[ "$node_info" == "linux "* ]]; then
    echo "Node:     ${node_info#linux } ($node_found)"
  else
    problem "$node_found is not a Linux Node (it reports: ${node_info:-nothing}). Install a Linux Node or set NODE."
  fi
fi

# ---- 4. Reminders ------------------------------------------------------------------------------------------------------
echo
echo "Recommended for this shell:"
if [[ -n "$dotnet_found" ]]; then
  printf '  export DOTNET=%q PATH=%q:"$PATH"\n' "$dotnet_found" "$(dirname -- "$dotnet_found")"
fi
echo "  export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl"
echo "Protected ports, never stop or reuse their listeners: $PROTECTED_PORTS"
echo

if [[ "$problems" -gt 0 ]]; then
  echo "NOT READY: $problems problem(s), listed above." >&2
  exit 3
fi
if [[ "$dry_run" -eq 1 ]]; then echo "DRY RUN OK: nothing was written."; else echo "READY"; fi
