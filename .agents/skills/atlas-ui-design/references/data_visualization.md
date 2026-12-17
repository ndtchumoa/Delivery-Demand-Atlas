# Data visualization and research semantics

## Authoritative sources

Read `docs/project_proposal.md` and `README.md` for the approved methodology and scope. Inspect the current exported data in `demo/data/` and presentation logic in `demo/app.js`, `demo/density.js`, `demo/correlation.js`, `demo/regional.js`, and `demo/region_profile.js` as needed. Do not use hard-coded example values instead of actual exports.

- The observed quantity is orders accepted by a courier that have a record in the Jilin sample of LaDe-D, counted by the day of `accept_time`. Do not describe these counts as citywide demand, delivery capacity, or completed orders.
- The four research regions are 31, 53, 129, 165. The full period is 12/05–28/10; the sensitivity window is 27/06–02/10. The year 2022 is a calendar convention for assigning weekdays, not a verified observation year. Preserve this qualification.
- The approved baseline contains 31,415 unique orders, 293 resolution-8 H3 cells, 680 region-day rows, 163 observed sample days, seven days missing across the sample (28 region-day rows), and 38 region-day assumed zeros. Treat these as reconciliation anchors for the approved baseline, not constants to force on any filtered or newer dataset.

## Map modes and scope

| View | Encoding and interpretation |
| --- | --- |
| Orders per H3 cell | Sequential color scale; express the unit as orders per cell and preserve current binning and counts. |
| Smoothed density heatmap | Sequential density scale. Keep the actual unit, orders/km²/observed day, separate from cell order count; use the established density computation. |
| Observed region outline | Region category color + boundary or pattern, not a continuous statistic. Mark cells shared by regions explicitly. Label as observed H3 spatial extent, not administrative boundaries. |
| Correlation | Diverging scale over −1 to +1 with neutral near zero; selected reference region and not-calculable results use clearly distinct non-correlation encodings. |

Keep date range, region and AOI filters, map totals, legends, popups and selection state synchronized with their existing scope. Keep the initial viewport and fit control focused on observed Jilin data without altering coordinates. Keep zoom and OpenStreetMap attribution accessible. If tiles fail, distinguish basemap failure from missing data; preserve local analysis layers where they still work.

The official correlation and regional profile analyses use precomputed research-period exports. Do not apply arbitrary demand-map date/AOI filters to these results; show their own period and region controls and clearly communicate this difference. For any separate filtered-region view, label the filtered scope without implying it changes the official profile.

## Descriptive statistics and time series

- Retain the number of valid observations, mean, median, quartiles and IQR where present. Show [Q1; Q3] and IQR as distinct quantities, both in orders.
- Order weekday categories Monday–Sunday according to the established calendar; preserve the calendar convention of 2022.
- Show actual daily orders and same-weekday median with distinct color and line styles on a common scale. Preserve calendar gaps, meaningful peak annotations and the chosen day. Deviation is actual count minus the median of that region and weekday in the selected research period; retain explicit positive/negative signs and units in orders, not percent.
- For matched comparisons, align dates, units, scales and legend identities. Preserve the complete-case dates and gaps defined in the export. Do not normalize or rescale series independently to manufacture visual agreement.

## Pearson correlation

- Show selected reference and comparison regions, research period, measure (raw counts or weekday-median-adjusted deviations), r within [−1, +1], and paired observation count n. Keep raw and adjusted coefficients and their difference available together where the existing view supports them.
- Adjustment means subtracting the median of the same weekday, computed separately by region and research period. Δr = r_adjusted − r_raw; do not label the adjusted coefficient as partial correlation, forecast, causal effect, or strength of influence.
- Use official Python-exported results. Preserve the same matched valid dates for raw and adjusted values; do not recompute Pearson in display code or treat an undefined result as zero. Retain the reason (insufficient pairs or constant series).
- Keep the color scale symmetric and consistent between periods/measures; do not exaggerate small differences by rescaling separately. Distinguish reference region, unavailable coefficient, and zero coefficient visually and textually.

## Missing and empty states

| State | Display |
| --- | --- |
| Sample day missing | Gap or clearly marked unavailable date; show missing-value symbol/message, never zero or interpolated continuous line. |
| Assumed zero recorded orders | Numeric 0 with its marker and explanation that the sample has observations in another region that day; not proof of zero real demand. |
| Filter yields no orders | Clear empty result for chosen filters; preserve date-coverage context and allow reset. Do not infer missing observations solely from zero filtered count. |
| Analysis unavailable | Explicit status/reason and no misleading coefficient, aggregate, or chart. |

Use neutral/patterned marks, legends and text labels to preserve distinctions even without color. Never substitute illustrative data for an unavailable source.
