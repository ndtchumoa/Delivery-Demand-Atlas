"use strict";

const regionalStyles = [
  { color: "#35635c", dash: "" },
  { color: "#405b78", dash: "9 4" },
  { color: "#885d22", dash: "3 4" },
  { color: "#80445a", dash: "9 4 3 4" },
];
const sharedColor = "#493a32";
const correlationColors = ["#224d85", "#82acd5", "#edf0ed", "#de9b79", "#91391e"];
const correlationNumber = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 4,
  minimumFractionDigits: 4,
});

// Keep dashes continuous across H3 vertices, including islands and holes.
function boundaryPaths(edges) {
  const adjacent = new Map();
  for (const [a, b] of edges) {
    for (const [from, to] of [[a, b], [b, a]]) {
      const key = from.join(",");
      if (!adjacent.has(key)) adjacent.set(key, new Map());
      adjacent.get(key).set(to.join(","), to);
    }
  }
  const paths = [];
  for (const [a] of edges) {
    const path = [a];
    let key = a.join(",");
    while (adjacent.get(key).size) {
      const [next, point] = adjacent.get(key).entries().next().value;
      adjacent.get(key).delete(next);
      adjacent.get(next).delete(key);
      path.push(point);
      key = next;
    }
    if (path.length > 1) paths.push(path);
  }
  return paths;
}

function indexRegions(features, demand) {
  const counts = new Map();
  const regionIds = new Set();
  for (const rows of Object.values(demand.orders_by_date)) {
    for (const [cell, region, , orders] of rows) {
      const id = String(region);
      regionIds.add(id);
      if (!counts.has(cell)) counts.set(cell, new Map());
      const membership = counts.get(cell);
      membership.set(id, (membership.get(id) || 0) + orders);
    }
  }

  const regions = [...regionIds].sort((a, b) => Number(a) - Number(b));
  const shared = [];
  const exclusive = [];
  const boundaries = new Map();
  for (const cell of features.values()) {
    const membership = counts.get(cell.id);
    if (membership.size > 1) shared.push(cell);
    else exclusive.push(cell);
  }

  for (const region of regions) {
    const edges = new Map();
    for (const cell of features.values()) {
      if (!counts.get(cell.id).has(region)) continue;
      const ring = cell.geometry.coordinates[0];
      for (let index = 1; index < ring.length; index++) {
        const start = ring[index - 1];
        const end = ring[index];
        const key = [start.join(","), end.join(",")].sort().join("|");
        // Edges between two cells of the same region are interior.
        if (edges.has(key)) edges.delete(key);
        else edges.set(key, [start, end]);
      }
    }
    boundaries.set(region, {
      type: "MultiLineString", coordinates: boundaryPaths([...edges.values()]),
    });
  }
  return { regions, counts, shared, exclusive, boundaries };
}

function regionalSeries(demand, days, regions, aoi = "") {
  return days.map(day => {
    const values = new Map(regions.map(id => [id, 0]));
    if (!demand.calendar[day]) {
      for (const id of regions) values.set(id, null);
    } else {
      for (const [, region, type, count] of demand.orders_by_date[day] || []) {
        const id = String(region);
        if (values.has(id) && (!aoi || String(type) === aoi)) {
          values.set(id, values.get(id) + count);
        }
      }
    }
    return { day, values };
  });
}

const weekdayLabels = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];
const weekdayMeanNumber = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

function weekdaySummary(series, region) {
  const weekdays = weekdayLabels.map(label => ({ label, total: 0, days: 0 }));
  for (const { day, values } of series) {
    const value = values.get(region);
    if (!Number.isFinite(value)) continue;
    const index = (new Date(day).getUTCDay() + 6) % 7;
    weekdays[index].total += value;
    weekdays[index].days++;
  }
  return weekdays.map(({ label, total, days }) => ({
    label, days, mean: days ? total / days : null,
  }));
}

function drawWeekdayChart(container, weekdays) {
  const max = Math.max(1, ...weekdays.map(({ mean }) => mean ?? 0));
  container.replaceChildren();
  for (const { label, days, mean } of weekdays) {
    const column = document.createElement("li");
    const weekday = document.createElement("span");
    weekday.textContent = label;
    const amount = document.createElement("strong");
    amount.textContent = mean === null ? "—" : weekdayMeanNumber.format(mean);
    const track = document.createElement("span");
    track.className = "weekday_track";
    track.setAttribute("aria-hidden", "true");
    if (mean > 0) {
      const bar = document.createElement("span");
      bar.className = "weekday_bar";
      bar.style.setProperty("--bar-height", (mean / max * 100) + "%");
      track.append(bar);
    }
    const count = document.createElement("span");
    count.className = "weekday_count";
    count.textContent = number.format(days) + " ngày";
    column.append(weekday, amount, track, count);
    container.append(column);
  }
}

function peakDays(series, region) {
  const peak = Math.max(0, ...series.map(({ values }) => values.get(region) ?? 0));
  return peak ? series.filter(({ values }) => values.get(region) === peak) : [];
}

function selectCorrelationColor(r) {
  if (r === null) return "#d5dce3";
  if (r < -.6) return correlationColors[0];
  if (r < -.2) return correlationColors[1];
  if (r <= .2) return correlationColors[2];
  if (r <= .6) return correlationColors[3];
  return correlationColors[4];
}

// The pair chart encodes reference and comparison roles independently of map colors.
const seriesStyles = [{ color: "var(--chart-primary)" }, { color: "var(--chart-secondary)", dash: "7 3" }];

function drawRegionalChart(container, series, regions, styles, adjusted, peaks = []) {
  container.replaceChildren();
  const data = series.flatMap(({ values }) => regions.map(id => values.get(id)))
    .filter(Number.isFinite);
  if (!data.length) return false;
  const valuesMin = Math.min(0, ...data);
  const valuesMax = Math.max(1, ...data);
  const x = index => 42 + (series.length === 1 ? 264 : index * 528 / (series.length - 1));
  const y = value => 126 - (value - valuesMin) * 109 / (valuesMax - valuesMin);
  const svg = svgElement("svg", {
    viewBox: "0 0 600 155", role: "img",
    "aria-label": adjusted ? "Biểu đồ độ lệch khỏi trung vị cùng thứ" : "Biểu đồ số đơn theo ngày của vùng",
  });
  const addLabel = (text, attributes) => {
    const label = svgElement("text", { fill: "#59463d", "font-size": 11, ...attributes });
    label.textContent = text;
    svg.append(label);
  };
  for (const value of [...new Set([valuesMin, 0, valuesMax])]) {
    svg.append(svgElement("line", {
      x1: 42, x2: 570, y1: y(value), y2: y(value), stroke: value ? "#e6ddd4" : "#a38d80",
    }));
    addLabel(number.format(value), { x: 36, y: y(value) + 4, "text-anchor": "end" });
  }
  const ticks = [...new Set([0, Math.floor((series.length - 1) / 2), series.length - 1])];
  for (const index of ticks) {
    addLabel(formatDay(series[index].day), { x: x(index), y: 145, "text-anchor": "middle" });
  }

  const peakSet = new Set(peaks.map(({ day }) => day));
  const lines = svgElement("g", {});
  const points = svgElement("g", {});
  svg.append(lines, points);
  for (const id of regions) {
    const color = styles.get(id).color;
    let path = "";
    let preceding = false;
    series.forEach(({ values, day }, index) => {
      const value = values.get(id);
      if (!Number.isFinite(value)) {
        preceding = false;
        return;
      }
      const px = x(index);
      const py = y(value);
      path += (preceding ? " L " : " M ") + px + " " + py;
      if (!preceding || peakSet.has(day)) {
        const point = svgElement("circle", {
          cx: px, cy: py, r: peakSet.has(day) ? 4 : 2,
          class: peakSet.has(day) ? "chart_peak" : "series_start",
          fill: peakSet.has(day) ? seriesStyles[1].color : color,
        });
        const tip = svgElement("title", {});
        tip.textContent = formatDay(day) + " · Vùng " + id + " · " + number.format(value) + " đơn";
        point.append(tip);
        points.append(point);
      }
      preceding = true;
    });
    lines.append(svgElement("path", {
      d: path, fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round",
      "stroke-dasharray": regions.length === 2 && styles.get(id).dash || "none",
    }));
  }
  container.append(svg);
  return true;
}

function configureRegions(map, features, demand, calendar, controls, update, correlationData, profileData) {
  // Convert CSS pixels to the 600-unit SVG coordinate system as the chart resizes.
  const chartObserver = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      const scale = 600 / Math.max(720, contentRect.width);
      target.style.setProperty("--axis-size", 13 * scale + "px");
      target.style.setProperty("--dot-radius", 2.5 * scale + "px");
    }
  });
  chartObserver.observe(el("region_chart"));
  chartObserver.observe(el("pair_chart"));
  chartObserver.observe(el("profile_series"));
  const indexed = indexRegions(features, demand);
  const { regions, shared, exclusive, boundaries, counts } = indexed;
  const styles = new Map(regions.map((id, index) => [id, regionalStyles[index % regionalStyles.length]]));
  const mode = el("map_mode");
  const outline = el("show_regions");
  const reference = el("reference_region");
  const period = el("correlation_period");
  const transform = el("correlation_transform");
  const chartRegion = el("chart_region");
  for (const id of regions) {
    reference.add(new Option("Vùng " + id, id));
    chartRegion.add(new Option("Vùng " + id, id));
  }
  // Older cached profile renderers still read the fourth argument before drawing.
  const profile = configureRegionProfile(profileData, regions, chartRegion, styles);
  let correlationModel = null;
  try {
    correlationModel = indexCorrelationData(correlationData, regions);
  } catch (error) {
    console.warn("Atlas: không thể mở chế độ Pearson.", error);
    const option = mode.querySelector('option[value="correlation"]');
    option.disabled = true;
    option.textContent = "Tương quan (chưa có dữ liệu)";
  }
  let pairRegion = "";
  const fills = L.geoJSON().addTo(map);
  const decorations = L.layerGroup().addTo(map);
  let sharedHatch;

  function modeIsCorrelation() {
    return mode.value === "correlation" && correlationModel !== null;
  }

  function modeIsHeatmap() {
    return mode.value === "density" && el("method").value === "heatmap";
  }

  function showsBoundaries() {
    return modeIsCorrelation() || outline.checked;
  }

  function sharedDescription(cell) {
    const membership = counts.get(cell);
    if (!membership || membership.size <= 1) return "";
    return regions.filter(id => membership.has(id))
      .map(id => "Vùng " + id + " " + number.format(membership.get(id)) + " đơn").join(" · ");
  }

  function renderBoundaries(active) {
    decorations.clearLayers();
    if (!showsBoundaries()) return;
    // Paint all casings first so a shared edge cannot erase another region's stroke.
    const order = regions.filter(id => id !== active);
    if (regions.includes(active)) order.push(active);
    for (const casing of [true, false]) {
      for (const id of order) {
        const { color, dash } = styles.get(id);
        const weight = id === active ? 3.4 : 2.2;
        L.geoJSON(boundaries.get(id), { interactive: false, smoothFactor: 0, style: {
          color: casing ? "#fffaf3" : color, weight: casing ? weight + 2.6 : weight,
          dashArray: casing ? null : dash, opacity: casing ? .9 : 1,
          lineCap: "round", lineJoin: "round", fill: false,
        } }).addTo(decorations);
      }
    }
    const hatch = L.geoJSON(shared, { interactive: false, style: {
      color: sharedColor, weight: 1.6, dashArray: "3 3",
      fillColor: "url(#shared_region_hatch)", fillOpacity: 1,
    } }).addTo(decorations);
    const svg = hatch.getLayers()[0]?.getElement()?.ownerSVGElement;
    if (svg && sharedHatch?.parentNode !== svg) {
      sharedHatch = svgElement("defs", {});
      const pattern = svgElement("pattern", {
        id: "shared_region_hatch", width: 7, height: 7, patternUnits: "userSpaceOnUse",
      });
      pattern.append(svgElement("path", {
        d: "M -2 2 L 2 -2 M 0 7 L 7 0 M 5 9 L 9 5",
        stroke: sharedColor, "stroke-width": 1.35, opacity: .88,
      }));
      sharedHatch.append(pattern);
      svg.prepend(sharedHatch);
    }
  }

  function renderRegionalChart(result) {
    const region = chartRegion.value;
    const series = result ? regionalSeries(demand, result.days, [region], controls.aoi.value) : [];
    const peaks = peakDays(series, region);
    const visible = drawRegionalChart(el("region_chart"), series, [region], new Map([[region, seriesStyles[0]]]), false, peaks);
    let note = result ? "Khoảng ngày này thiếu quan sát." : "Chọn khoảng ngày hợp lệ để xem biểu đồ.";
    if (visible) {
      note = "Vùng " + region + " · " + formatDay(result.days[0]) + "–" + formatDay(result.days.at(-1))
        + " · " + (controls.aoi.value ? "AOI " + controls.aoi.value : "Tất cả loại AOI");
      if (!peaks.length) note += " · 0 đơn trong các ngày có dữ liệu.";
      else {
        const first = peaks[0];
        note += " · Đỉnh " + number.format(first.values.get(region)) + " đơn ngày " + formatDay(first.day);
        if (peaks.length > 1) note += " và " + (peaks.length - 1) + " ngày đồng hạng";
        note += ".";
      }
    }
    el("region_chart_status").textContent = note;
    el("region_chart_key").hidden = !visible;
    el("weekday_section").hidden = !result;
    if (result) drawWeekdayChart(el("weekday_chart"), weekdaySummary(series, region));
  }

  function renderCorrelation() {
    const active = reference.value;
    const measure = transform.value;
    const selectedPeriod = correlationModel.periods.get(period.value);
    const periodName = period.value === "full" ? "Toàn kỳ" : "Cửa sổ đối chiếu";
    const span = formatDay(selectedPeriod.start) + "–" + formatDay(selectedPeriod.end);
    const scope = periodName + " " + span + " · " + correlationMeasures[measure].label;
    const otherRegions = regions.filter(id => id !== active);
    if (!otherRegions.includes(pairRegion)) pairRegion = otherRegions[0] || "";
    const pairs = new Map(otherRegions.map(id => [id,
      correlationPair(correlationModel, period.value, active, id, measure)]));
    const list = el("correlation_pairs");
    const focused = list.contains(document.activeElement);
    const resultLabel = result => result.r === null
      ? "Không tính được r · " + result.reason
      : "r = " + correlationNumber.format(result.r);
    list.replaceChildren();
    for (const [id, result] of pairs) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.region = id;
      button.setAttribute("aria-pressed", String(id === pairRegion));
      button.textContent = "Vùng " + id + " · " + resultLabel(result) + " · " + result.days + " ngày ghép";
      button.addEventListener("click", () => selectPair(id));
      list.append(button);
    }
    if (focused) list.querySelector('[aria-pressed="true"]')?.focus();

    function selectPair(id) {
      if (!pairs.has(id)) return;
      pairRegion = id;
      renderCorrelation();
      renderBoundaries(active);
    }

    fills.clearLayers();
    fills.addData([...exclusive, ...shared]);
    fills.eachLayer(layer => {
      const cell = layer.feature.id;
      if (counts.get(cell).size > 1) {
        layer.setStyle({ color: sharedColor, opacity: 0, fillOpacity: 0 });
        const sharedTip = document.createElement("span");
        sharedTip.textContent = "Ô dùng chung · Toàn kỳ · Không gán một hệ số riêng · " + sharedDescription(cell);
        layer.bindTooltip(sharedTip).bindPopup(sharedTip.cloneNode(true));
        return;
      }
      const id = counts.get(cell).keys().next().value;
      const result = pairs.get(id);
      const color = result ? selectCorrelationColor(result.r) : "#c3ded3";
      layer.setStyle({
        fillColor: color, fillOpacity: .82,
        color: id === pairRegion ? "#293f39" : color, weight: id === pairRegion ? 1.3 : .6,
      });
      const tip = document.createElement("span");
      tip.textContent = "Vùng " + id + " · " + scope + (result
        ? " · " + resultLabel(result) + " · " + result.days + " ngày ghép" : " · Vùng mốc");
      layer.bindTooltip(tip).on("click", () => selectPair(id));
    });
    const pair = pairs.get(pairRegion);
    el("map_subtitle").textContent = "Pearson · " + scope;
    el("correlation_scope").textContent = scope + " · Tất cả đơn tiếp nhận có bản ghi (mọi loại AOI)";
    el("pair_chart_status").textContent = pair
      ? "Vùng " + active + " và vùng " + pairRegion + " · " + pair.days + " ngày ghép chung"
        + (pair.r === null ? " · " + pair.reason + "." : ".")
      : "Cần ít nhất hai vùng để so sánh.";
    const metrics = el("pair_metrics");
    metrics.hidden = !pair;
    if (pair) {
      for (const [id, value, reason] of [
        ["pair_raw_r", pair.raw, pair.rawReason],
        ["pair_adjusted_r", pair.adjusted, pair.adjustedReason],
        ["pair_delta_r", pair.delta, ""],
      ]) {
        const item = el(id);
        item.textContent = value === null ? "—" : (id === "pair_delta_r" && value > 0 ? "+" : "")
          + correlationNumber.format(value);
        item.title = reason;
      }
      metrics.dataset.measure = measure;
    }

    const series = pair ? correlationPairSeries(correlationModel, period.value, active, pairRegion, measure) : [];
    const pairKeys = new Map([[active, seriesStyles[0]], [pairRegion, seriesStyles[1]]]);
    const pairVisible = pair && drawRegionalChart(el("pair_chart"), series,
      [active, pairRegion], pairKeys, measure === "adjusted");
    if (!pair) el("pair_chart").replaceChildren();
    const key = el("pair_chart_key");
    key.replaceChildren();
    key.hidden = !pairVisible;
    el("pair_chart_note").hidden = !pairVisible;
    if (pairVisible) {
      for (const [id, style] of pairKeys) {
        const item = document.createElement("span");
        item.style.setProperty("--series-color", style.color);
        item.style.setProperty("--series-line", style.dash ? "dashed" : "solid");
        item.textContent = "Vùng " + id;
        key.append(item);
      }
      el("pair_chart_note").textContent = (measure === "adjusted"
        ? "Độ lệch so với trung vị cùng thứ, tính riêng trong kỳ (đơn). "
        : "Số đơn tiếp nhận có bản ghi (đơn). ")
        + "Hai cách đo dùng cùng tập ngày ghép; ngày khuyết tạo khoảng ngắt.";
    }
  }

  function render(result) {
    const correlation = modeIsCorrelation();
    const route = mode.value === "route";
    const heatmap = modeIsHeatmap();
    const titles = {
      demand: "Phân bố số đơn",
      density: "Mật độ giao hàng",
      route: "Hành trình giao hàng",
      correlation: "Tương quan giữa các vùng",
    };
    el("map_title").textContent = titles[mode.value];
    map.getContainer().setAttribute("aria-label", "Bản đồ · " + titles[mode.value]);
    el("map_subtitle").textContent = correlation ? "Pearson theo vùng mốc" : "Lưới H3 mức " + demand.h3_resolution;
    const density = mode.value === "density";
    el("method_label").hidden = !density;
    el("surface_controls").hidden = el("surface_info").hidden = !density || heatmap;
    if (density && !heatmap) {
      const method = el("method").value;
      el("band_label").hidden = method === "idw";
      el("split_label").hidden = method !== "compare";
      const kde = "Gaussian KDE · σ = " + el("band").value + " m";
      const idw = "IDW · p = 2 · bán kính 2,25 km";
      el("map_subtitle").textContent = method === "compare" ? kde + " / " + idw : method === "idw" ? idw : kde;
    }
    el("demand_legend").hidden = density || correlation || route;
    el("density_legend").hidden = !heatmap;
    el("outline_control").hidden = correlation || route;
    for (const id of ["correlation_controls", "correlation_legend", "pair_detail"]) el(id).hidden = !correlation;
    el("boundary_legend").hidden = !showsBoundaries();
    fills.clearLayers();
    if (route) {
      decorations.clearLayers();
      el("boundary_legend").hidden = true;
      el("map_subtitle").textContent = "Nối các điểm giao liên tiếp theo từng shipper trong ngày. Không phải đường đi GPS thực tế.";
      return;
    }
    if (correlation) renderCorrelation();
    else {
      profile.render();
      renderRegionalChart(result);
    }
    renderBoundaries(correlation ? reference.value : controls.region.value);
  }

  for (const id of regions) {
    const item = document.createElement("li");
    const { color, dash } = styles.get(id);
    const sample = svgElement("svg", { width: 38, height: 12, "aria-hidden": "true" });
    sample.append(svgElement("path", {
      d: "M2 6 H36", stroke: color, "stroke-width": 2.2,
      "stroke-linecap": "round", "stroke-dasharray": dash || "none",
    }));
    item.append(sample, "Vùng " + id);
    el("region_legend").append(item);
  }
  for (const [index, label] of ["−1 đến < −0,6", "−0,6 đến < −0,2", "−0,2 đến 0,2", "> 0,2 đến 0,6", "> 0,6 đến 1"].entries()) {
    const item = document.createElement("li");
    const sample = document.createElement("span");
    sample.className = "swatch";
    sample.style.backgroundColor = correlationColors[index];
    item.append(sample, label);
    el("r_legend").append(item);
  }

  for (const control of [mode, outline, reference, period, transform, chartRegion]) {
    control.addEventListener("change", update);
  }
  controls.region.addEventListener("change", () => {
    if (controls.region.value) chartRegion.value = controls.region.value;
  });
  el("map_mode").disabled = false;
  outline.disabled = false;
  chartRegion.disabled = false;
  return { render, modeIsCorrelation, modeIsHeatmap, showsBoundaries, shared, sharedDescription };
}
