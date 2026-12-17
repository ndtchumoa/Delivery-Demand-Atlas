# Atlas UI acceptance checklist

Use this checklist after an approved UI change. Select relevant cases by affected view, keep baseline behavior as a comparison, and record actual outcomes. Do not claim a pass from reading code alone.

## 1. Scope and preflight

- [ ] Read latest proposal, implementation plan and README; confirm the approved task and relevant source files.
- [ ] Inspect git status --short and preserve unrelated edits. Capture current interface or behavior before editing when practical.
- [ ] Confirm that new network dependencies, statistical changes, and edits to exported data are absent or separately approved.
- [ ] Identify expected totals, units, filters, selected analysis period and missing/zero states from authoritative project data.

## 2. Visual and interaction checks

Use a real browser when available. From the project root, serve the existing local Atlas with `python -m http.server 8000 --bind 127.0.0.1 --directory demo`. Use one known local server instance, open http://127.0.0.1:8000/, and stop only the server started for the test. If the port is already in use, confirm the existing server or select another local port. Do not serve the repository root.

| Check | Expected behavior |
| --- | --- |
| Desktop (1440 × 900 and 1280 × 800) | Map prominent; controls, legends and comparisons easy to find. No unintended overlap, clipping or horizontal page overflow. |
| Tablet (768 × 1024) and phone (390 × 844; narrow 320 px if practical) | UI stacks or wraps; map, controls, tables and attribution usable; scroll only where appropriate. |
| Keyboard and focus | Logical tab order; named native controls; selected/disabled states and visible focus preserved. Chart/map interaction has a usable alternative if needed. |
| Contrast and readability | Distinct text, legends, axes, selected and unavailable markers; values and units visible; no meaning conveyed by color alone. |
| Load/error/empty | Status visible and accurate for loading, tile failure, missing observation, empty filters and unavailable analysis; no fabricated visuals. |
| Reduced motion | No distracting new automatic motion; essential interactions accessible. |
| Console and network | No newly introduced console errors, unexpected network endpoints, or failed local assets. Distinguish expected external tile failures from regressions. |

## 3. Data and functional regression checks

- [ ] Map order and cell totals match existing data under the same filter. Verify date range, region, AOI, reset, fit-to-data, cell selection and region-outline toggle as applicable.
- [ ] Heatmap legend and unit agree with established density calculation; observed region outlines and shared H3 cells remain distinct.
- [ ] Check missing sample days, assumed zero recorded orders, and no orders after filtering separately. Verify sample coverage is not confused with the filter.
- [ ] Correlation mode retains region selection, period, raw/adjusted toggle, pair detail, paired-day count, coefficient and reason when unavailable. Demand filters must not silently change official Pearson statistics.
- [ ] Region profile preserves region and period selection, weekday summary, actual-versus-median series, date selection and signed deviation. Check official vs filtered scope.
- [ ] Compare displayed values against current exports and README/proposal benchmarks when applicable. For the approved baseline, full-period region 53 on 08/08 shows 94 recorded orders, median 74, and deviation +20; pair 31–165 shows adjusted r = 0.5393 full period and 0.2401 sensitivity window. Verify against current exports before using these examples as regression anchors.
- [ ] Keep analytical interpretations, labels, units, sample counts and attribution consistent with [data visualization](data_visualization.md).

## 4. Existing automated tests

Run applicable existing tests from the repository root, using the established Python environment and Node installation. Check README if commands have changed. For full regression:

```powershell
python -m unittest discover -s tests -v
node --test tests/test_atlas_correlation.js tests/test_atlas_region_profile.js
```

Do not download dependencies, modify datasets, or change assertions solely to pass. Record command, exit status, test counts if available, and any failure or environment blocker. Automated tests do not replace visual or accessibility checks.

## 5. Evidence and handover

Report the approved approach, files changed, before/after observations, viewport and scenarios actually inspected, automated test results, data reconciliation evidence and security checks. Use PASS, FAIL, NOT RUN (with reason), or N/A for each applicable group. Fix actionable failures within scope; raise remaining failures or scope changes before declaring completion. Do not commit or push without approval.
