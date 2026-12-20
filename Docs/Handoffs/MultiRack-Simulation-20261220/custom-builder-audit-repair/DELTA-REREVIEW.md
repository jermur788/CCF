# Custom Woodland Builder final delta review

**Both prior blockers are closed.** The original paired probe now fails eight checks, four for each fault. Both clean viewports pass all 132 checks. I found no new blocker or weakened assertion in this delta.

| G2 acceptance and G3 measurement integrity | Revision |
|---|---|
| Reviewed branch | `feat/multi-2d-custom-builder-audit-repair-20261220` |
| Reviewed commit | `95be09326d03d25d9e311002d5201bca1d722782` |
| Code commit | `4a2be53b8c342af63bac7e8c7f021bcf908f5c13` |
| Previous candidate | `c5f097cfeb1cba4ca5eb1ce9009968d90d4d8c66` |
| [Prior review](REREVIEW.md) | `79896149fd71c8faff2083b143bc996e1a7fc0f6` |
| Base and integration target | `04d98d117fdd85c71f767c7abbb0830246081281` on `integration/2d-sim` |
| Project context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |

## Independent evidence

I replayed the paired injection from the prior review with `CWB_E2E_FAULTS` unset. All eight lines bordering the four insertions match the previous candidate exactly, each now 22 lines later. The probe streams the original browser actions into Node and leaves the candidate files and assertions intact. I inspected both captured screenshots.

**1. Transparent veil — fixed.** With `filter: opacity(0)` on the veil, the screenshot showed empty planting ground between the hedges. The independent observer counted 58 frames with hidden pine over 936 ms. CWB-02 recorded 74 frames with a veil present, **zero** with veil coverage, 58 visible frames with hidden pine and a run of 58 pixel mismatches. The held-pack coverage check and the oak, pine and Sitka switch checks failed.

In `tests/custom-woodland-builder-e2e/e2e.mjs:146–178`, a filter on the covering element or any ancestor disqualifies it at each sampled point. The same applies to blending, clip paths and masks. The nine sampling positions, 0.98 opacity and background thresholds, 900 ms hold and two-frame pixel threshold remain unchanged.

**2. Work Plan body overflow — fixed.** With `#plan-metrics` at a minimum width of 900 px, the visible summary was cut off. The body reported 922 px of content in 288 px, computed horizontal scrolling of `auto` and an actual 200 px scroll. After restoring scroll position, the open and approved checks and both save checkpoints each reported **634 px excess in `#plan-sheet-body`**. The pane had zero excess and both document and page were 1280 px wide. Lines 200–207 now include the body alongside every prior box, with the same 1 px tolerance. The separate control at lines 732–750 requires a fit before and after the wide child and detects the overflow with the pane and page still fitting.

## Results

| Run | Viewport | Passed | Failed | Exit |
|---|---|---:|---:|---:|
| Original paired probe | 1280×720 | 124 | 8 | 1 |
| Clean | 1280×720 | 132 | 0 | 0 |
| Clean | 1920×1080 | 132 | 0 | 0 |
| `veil-filter` | 1280×720 | 128 | 4 | 1 |
| `plan-body-overflow` | 1280×720 | 127 | 5 | 1 |

The filter-only run failed the same four CWB-02 checks as the paired probe, including 57 frames with hidden pine, a 57-frame mismatch run and zero covered frames. The body-only run failed the same four layout checkpoints plus Quick-Mark. Only the body overflowed, by 634 px each time.

Each clean run sampled six switches with no exposed hidden species and no frames exceeding the pixel mismatch threshold. The held pine switch credited 62 covered frames at 1280×720 and 63 at 1920×1080. The table shows visible hidden-pine frames in each deliberate control. In every case the longest pixel mismatch run equalled the count shown, with zero veil coverage.

| Control | 1280×720 | 1920×1080 |
|---|---:|---:|
| Removed | 59 | 58 |
| `display:none` | 58 | 59 |
| `opacity:0` | 58 | 58 |
| Filter on veil | 56 | 57 |
| Filter on parent | 58 | 59 |

The diff retains the earlier checks and adds 15. Each new veil control adds six and the Work Plan control adds three. The original page and dialog overflow controls still fired. Comparing logged check names across all five runs after normalizing variable frame counts showed the same 132 checks, with no fatal errors.

**Coverage limits.** The current veil is a plain status `div` with a gradient over solid `#102c28` and an opacity transition (`adapter.js:2345–2352`, `multi.css:1389–1397`). I found no realistic path in that implementation for text-only background clipping, an SVG or canvas overlay, content visibility or a backface transform to expose the stand. The ancestor test changes the common host of canvas and veil, so it proves conservative rejection of coverage. The independent veil-only screenshot establishes actual visible ground.

## Reproduction

Run serially from `Tools/MultiRackSitkaP1Lab` on the reviewed commit with Node 22.22.1, Chromium, SDK 8.0.134 and the supplied read-only `.p0ref/SitkaLab.Core.dll` (SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`). The Release build had zero warnings and zero errors. Use a shell that continues after the expected exit 1 results.

```bash
export W="$(mktemp -d "$HOME/ccfdelta.XXXXXXXX")"
export TMPDIR="$W" NODE_OPTIONS=--no-warnings CCF_ANGLE=gl
export DOTNET="$(command -v dotnet)" CHROMIUM="$(command -v chromium-browser)"
unset CWB_E2E_FAULTS
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false

report=Docs/Handoffs/MultiRack-Simulation-20261220/custom-builder-audit-repair/REREVIEW.md
git show "79896149fd71c8faff2083b143bc996e1a7fc0f6:$report" > "$W/rereview.md"
sed -n '/^<summary>Missed flash/,/^<\/details>/p' "$W/rereview.md" |
  sed -n '/^(cd tests/,/1280x720)/p' |
  sed -e 's/410 e2e/432 e2e/' -e 's/411,432p/433,454p/' \
      -e 's/433,439p/455,461p/' -e 's/440,564p/462,586p/' \
      -e 's/+565/+587/' > "$W/probe.sh"
bash "$W/probe.sh"

driver=tests/custom-woodland-builder-e2e/e2e.mjs
for view in 1280x720 1920x1080; do
  env CWB_E2E_OUT="$W/$view" timeout 300s node "$driver" "$view"
done
for fault in veil-filter plan-body-overflow; do
  env CWB_E2E_OUT="$W/$fault" CWB_E2E_FAULTS="$fault" timeout 300s node "$driver" 1280x720
done
```

This review covers only the two repairs and regression checks in the E2E suite. Separate UI controls and CDP unit suites, Core, save tests, module graph and Unity were outside this rerun. The lab source matches the base. All 35 review servers stopped cleanly. No integration or dashboard publication was performed. The report is the only tracked review change.

INTEGRATION DECISION: APPROVE
