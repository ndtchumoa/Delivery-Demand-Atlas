# Design system

## Design direction

- Present the Atlas as a geographic analysis workstation: compact header, clear filters and summary, prominent map, then the relevant time-series, profile and correlation evidence. Preserve meaningful information density; avoid a marketing hero, full-screen sections, promotional banners, decorative illustrations and unnecessary animations.
- Prioritize the analyst's path: choose scope → inspect spatial distribution → select a cell or regions → compare time-series/statistics → interpret the result. Keep controls and their consequences visually adjacent. Do not add copy that merely repeats a heading or label.
- Derive decisions from `demo/index.html` and `demo/styles.css` instead of imposing an unrelated design kit. Use familiar patterns consistently across map modes and analysis panels.

## Visual tokens

Use the existing CSS custom properties as the baseline. At version 1.0.0, the checked repository uses the following tokens; verify them against the current stylesheet before editing.

| Token | Existing value | Role |
| --- | --- | --- |
| `--ink` | `#112d29` | Main text and strong labels |
| `--muted` | `#4e625d` | Secondary information |
| `--line` | `#d9e5df` | Dividers and subtle boundaries |
| `--surface` | `#fff` | Panel and control surface |
| `--accent` | `#145c4a` | Primary action and selection |
| `--map-bg` | `#edf3ec` | Basemap fallback |

- Use the existing system-font stack (Segoe UI, system-ui, sans-serif); do not download fonts. Prefer tabular numerals for comparable metrics; keep decimal precision and Vietnamese formatting consistent with project helpers.
- Align peer panels, consistent margins, gutters, radii and border treatments. Use a small spacing scale, avoiding arbitrary per-component offsets. Preserve whitespace where it clarifies grouping rather than forcing all content into equal cards.
- Use strong typography for hierarchy and concise labels in Vietnamese consistent with the project. Keep important units and qualifications close to figures. Do not encode statistical meaning via the UI accent color alone.
- Use semantic map/chart palettes as described in [data visualization](data_visualization.md). If a palette needs adjustment, preserve category identity, ordering, domain, and matching legend/popup labels; obtain approval for changed visual interpretation.

## Layout and interaction

- Desktop: retain a compact filter/summary column alongside the main map and analytical content when space allows. Keep the primary map usable without unnecessary scrolling; place related analytical results close together.
- Narrow screens: stack or wrap controls/panels in reading order; size the map to a usable height, preserve zoom and attribution, and make legends wrap. Confine horizontal scrolling to an appropriate wide table or chart container, not the entire page. Avoid sticky UI that covers controls or map evidence.
- Keep labels associated with inputs and buttons named by their action. Maintain disabled, selected, loading, error and empty states. Use consistent focus, hover and active feedback, and preserve keyboard interaction.
- Preserve `id`, `aria-*`, label associations, and event/data dependencies unless an approved change updates all consumers. For custom interactive SVG/chart targets, provide equivalent keyboard-operable controls or readable data in a table. Do not treat a tooltip as the sole source of important information.
- Verify normal text contrast at least 4.5:1, large text at least 3:1, and visible focus and meaningful control boundaries at least 3:1 against adjacent colors. Aim for touch targets around 44 × 44 CSS px where feasible. Keep map controls and legends usable without color alone.
- Respect `prefers-reduced-motion`; do not introduce automatic looping, scroll-jacking or motion that obscures data. Keep state transitions brief and explanatory.

## Component conventions

| Component | Design convention |
| --- | --- |
| Filters and period controls | Persistent visible labels, logical grouping, clear active scope and reset behavior. Show which analysis the filter affects. |
| Map and legend | One identified active map mode, nearby units and matching swatches, distinct status messages, visible OpenStreetMap attribution. |
| Metrics | Descriptive label, formatted value, unit/denominator or period where necessary; distinguish unavailable from zero. |
| Analysis tables | Semantic header/body, numeric alignment, stable ordering, units and counts, readable horizontal scrolling on narrow screens. |
| Time series | Shared time context, unambiguous series labels, distinct line styles and gaps; accessible alternative or summary. |
| Error/empty/loading states | Explain what is unavailable and what the user can do. Do not fabricate chart data or silently reset a filter. |
