"use strict";

const el = id => document.getElementById(id);
const number = new Intl.NumberFormat("vi-VN");
const bins = [
  { max: 5, label: "1–5", color: "#f9e5c5" },
  { max: 25, label: "6–25", color: "#edbb87" },
  { max: 100, label: "26–100", color: "#d7895c" },
  { max: 500, label: "101–500", color: "#b05a3c" },
  { max: Infinity, label: "Trên 500", color: "#743327" },
];

function formatDay(iso) {
  const [, month, day] = iso.split("-");
  return day + "/" + month;
}

async function loadJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("HTTP " + response.status + " — " + path);
  return response.json();
}

function summarize(demand, calendar, filters) {
  const days = calendar.filter(day => day >= filters.start && day <= filters.end);
  const cells = new Map();
  const selectedDaily = [];
  let orders = 0;
  let observed = 0;

  for (const day of days) {
    if (!demand.calendar[day]) {
      selectedDaily.push({ day, orders: null });
      continue;
    }
    observed += 1;
    let selectedOrders = 0;
    for (const [cell, region, aoi, count] of demand.orders_by_date[day] || []) {
      if (filters.region && String(region) !== filters.region) continue;
      if (filters.aoi && String(aoi) !== filters.aoi) continue;
      cells.set(cell, (cells.get(cell) || 0) + count);
      orders += count;
      if (cell === filters.selectedCell) selectedOrders += count;
    }
    selectedDaily.push({ day, orders: selectedOrders });
  }
  return { days, observed, cells, orders, selectedDaily };
}

function status(state, message, onMap = true) {
  const label = el("filter_status");
  label.dataset.state = state;
  label.textContent = message;
  el("map_notice").textContent = message;
  el("map_notice").hidden = !onMap;
}

function svgElement(name, attributes) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function drawChart(series) {
  const chart = el("chart");
  chart.replaceChildren();
  if (!series.length) return;

  const max = Math.max(1, ...series.map(day => day.orders || 0));
  const plotted = series.filter(day => day.orders !== null).length;
  const baseline = 105;
  const step = 600 / series.length;
  const svg = svgElement("svg", {
    viewBox: "0 0 600 112", preserveAspectRatio: "none", role: "img",
    "aria-label": "Biểu đồ số đơn mỗi ngày của ô đã chọn",
  });
  svg.append(svgElement("line", { x1: 0, x2: 600, y1: 8, y2: 8, stroke: "#e6ddd4" }));
  series.forEach(({ day, orders }, index) => {
    const missing = orders === null;
    const height = missing ? 97 : orders * 97 / max;
    const bar = svgElement("rect", {
      x: index * step, y: baseline - Math.max(1, height), width: step * .87,
      height: Math.max(1, height), fill: missing ? "var(--chart-missing)" : "var(--chart-primary)",
    });
    const title = svgElement("title", {});
    title.textContent = formatDay(day) + " · " +
      (missing ? "Thiếu quan sát" : number.format(orders) + " đơn");
    bar.append(title);
    svg.append(bar);
  });
  svg.append(svgElement("line", { x1: 0, x2: 600, y1: baseline, y2: baseline, stroke: "#a38d80" }));
  const labels = document.createElement("div");
  labels.className = "chart_labels";
  for (const label of [formatDay(series[0].day),
    plotted ? "Trục dọc 0–" + number.format(max) + " đơn" : "Thiếu quan sát",
    formatDay(series.at(-1).day)]) {
    const span = document.createElement("span");
    span.textContent = label;
    labels.append(span);
  }
  chart.append(svg, labels);
}

function monitorTiles(layer) {
  const failed = new Set();
  const retry = el("tile_retry");
  let slowTimer;
  function show(message) {
    el("tile_status").hidden = false;
    el("tile_message").textContent = message + " Lưới H3 toàn kỳ hiển thị ở nơi thiếu nền.";
  }
  layer.on("loading", () => {
    clearTimeout(slowTimer);
    slowTimer = setTimeout(() => {
      retry.disabled = false;
      if (!failed.size) show("OpenStreetMap đang tải chậm.");
    }, 4000);
  });
  layer.on("tileerror", ({tile}) => {
    failed.add(tile);
    tile.style.visibility = "hidden";
    retry.disabled = false;
    show("Không tải được một số ô nền OpenStreetMap. Kiểm tra kết nối hoặc DNS.");
  });
  layer.on("tileunload", ({tile}) => {
    if (failed.delete(tile) && !failed.size && !layer.isLoading()) el("tile_status").hidden = true;
  });
  layer.on("load", () => {
    clearTimeout(slowTimer);
    retry.disabled = false;
    el("tile_status").hidden = !failed.size;
  });
  function reload() {
    retry.disabled = true;
    failed.clear();
    show("Đang tải lại OpenStreetMap.");
    layer.redraw();
  }
  retry.addEventListener("click", reload);
  window.addEventListener("online", () => {
    if (failed.size) reload();
  });
}

function initialize(geometry, demand, correlationData, profileData) {
  const calendar = Object.keys(demand.calendar).sort();
  if (!calendar.length || !geometry.features.length) throw new Error("Dữ liệu bản đồ trống.");

  const begin = calendar[0];
  const end = calendar.at(-1);
  const features = new Map(geometry.features.map(feature => [feature.id, feature]));
  const map = L.map("map", { scrollWheelZoom: true, touchZoom: true, minZoom: 3, zoomSnap: .25 });
  // Keep the local observation grid below opaque OSM tiles and all analysis layers.
  const backdrop = map.createPane("observationGrid");
  backdrop.style.zIndex = "190";
  backdrop.style.pointerEvents = "none";
  const grid = L.geoJSON(geometry, {
    pane: "observationGrid", interactive: false,
    style: {color: "#a69988", weight: 1, opacity: 0.55, fillColor: "#ffffff", fillOpacity: 0.48},
  }).addTo(map);
  const tileLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    updateWhenIdle: true, updateWhenZooming: false,
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  });
  monitorTiles(tileLayer);
  tileLayer.addTo(map);

  const bounds = grid.getBounds();
  function fitMap() {
    map.fitBounds(bounds, { padding: [22, 22], maxZoom: 14 });
  }
  fitMap();
  el("fit_map").addEventListener("click", fitMap);
  el("fit_map").disabled = false;

  const surface = configureSurface(map,features,demand);
  const isSurface = () => mode.value === "density" && !regional.modeIsHeatmap();
  let covered = new Set();
  const visible = L.geoJSON().addTo(map);
  let selectedCell = null;
  const form = el("filters");
  const start = el("start_date");
  const finish = el("end_date");
  const region = el("region");
  const aoi = el("aoi");
  for (const input of [start, finish]) {
    input.min = begin;
    input.max = end;
  }
  start.defaultValue = begin;
  finish.defaultValue = end;
  start.value = begin;
  finish.value = end;
  const regions = new Set();
  const types = new Set();
  for (const rows of Object.values(demand.orders_by_date)) {
    for (const [, regionId, aoiType] of rows) {
      regions.add(regionId);
      types.add(aoiType);
    }
  }
  for (const id of [...regions].sort((a, b) => a - b)) region.add(new Option("Vùng " + id, id));
  for (const type of [...types].sort((a, b) => a - b)) aoi.add(new Option("Loại " + type, type));
  const regional = configureRegions(map, features, demand, calendar, { region, aoi }, update, correlationData, profileData);
  const footprints = indexDensity(features);
  el("filter_fields").disabled = false;
  el("map_subtitle").textContent = "Lưới H3 mức " + demand.h3_resolution;

  for (const [id, entries] of [["legend", bins], ["heat_legend", densityBins]]) {
    for (const bin of entries) {
      const item = document.createElement("li");
      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.style.backgroundColor = bin.color;
      swatch.setAttribute("aria-hidden", "true");
      item.append(swatch, bin.label);
      el(id).append(item);
    }
  }

  function updateDetail(result) {
    el("clear_cell").hidden = !selectedCell;
    el("chart_area").hidden = !selectedCell || !result;
    const sharedNote = selectedCell && regional.showsBoundaries() ? regional.sharedDescription(selectedCell) : "";
    el("shared_cell_note").hidden = !sharedNote || !result;
    el("shared_cell_note").textContent = sharedNote ? "Đơn trong ô theo vùng · Toàn kỳ · " + sharedNote : "";
    if (!selectedCell) {
      el("cell_label").textContent = "Chọn một ô trên bản đồ để xem chuỗi ngày.";
      return;
    }
    let label = "Ô " + selectedCell;
    if (result && result.observed) label += " · " + number.format(result.cells.get(selectedCell) || 0) + " đơn";
    if (result && !result.observed) label += " · Không có ngày quan sát";
    el("cell_label").textContent = label;
    drawChart(result ? result.selectedDaily : []);
  }

  function styleCell(cell, value, heatmap) {
    const active = selectedCell === cell;
    const zero = isSurface() && !value && el("zero_cells").checked;
    const bin = (heatmap ? densityBins : bins).find(entry => value <= entry.max);
    return {
      color: active ? "#172f40" : "#59463d",
      dashArray: zero && !active ? "3 3" : null,
      weight: active ? 3 : zero ? 1.5 : isSurface() ? Number(el("grid_lines").checked) : heatmap && value ? 0 : 1,
      fillColor: bin.color,
      fillOpacity: isSurface() ? 0 : value ? (heatmap ? .9 : .82) : 0,
      opacity: 1,
    };
  }

  function updateSelection(cell) {
    const previous = selectedCell;
    selectedCell = cell;
    if (cell) focusCell = cell;
    update();
    if (previous !== cell && cell) el("cell_label").scrollIntoView({ block: "nearest" });
  }

  const search = el("cell_search");
  let focusCell;
  search.addEventListener("input", () => search.setCustomValidity(""));
  search.addEventListener("change", () => {
    const id = search.value.trim().toLowerCase();
    if (!id) return updateSelection(null);
    if (!Array.from(el("cell_options").options).some(option => option.value === id)) {
      search.setCustomValidity("Chọn mã ô đang hiển thị trên bản đồ.");
      search.reportValidity();
      return;
    }
    updateSelection(id);
    map.panTo(L.geoJSON(features.get(id)).getBounds().getCenter(), { animate: false });
  });

  function renderCells(result) {
    visible.clearLayers();
    if (regional.modeIsCorrelation()) return;
    const heatmap = regional.modeIsHeatmap();
    const values = heatmap ? smoothDensity(footprints, result) : result?.cells;
    const ids = isSurface() ? new Set(covered) : new Set(values?.keys() || []);
    if (!isSurface() && regional.showsBoundaries()) for (const cell of regional.shared) ids.add(cell.id);
    if (selectedCell && result?.observed) ids.add(selectedCell);
    const cells = [...ids].sort();
    if (!ids.has(focusCell)) focusCell = cells[0];
    search.value = selectedCell || "";
    search.setCustomValidity("");
    el("cell_options").replaceChildren(...cells.map(id => new Option(id, id)));
    visible.addData([...ids].map(id => features.get(id)));
    visible.eachLayer(layer => {
      const id = layer.feature.id;
      const count = result?.cells.get(id) || 0;
      const value = values?.get(id) || 0;
      layer.setStyle(styleCell(id, value, heatmap));
      const densityLabel = heatmap && result?.observed
        ? " · " + (value > 0 && value < .01 ? "<0,01" : densityNumber.format(value)) + " đơn/km²/ngày" : "";
      const label = "Ô " + id + (result?.observed
        ? " · " + number.format(count) + " đơn theo bộ lọc" : "") + densityLabel
        + (regional.showsBoundaries() && regional.sharedDescription(id) ? " · Ô dùng chung" : "");
      const tip = document.createElement("span");
      tip.textContent = label;
      if (!isSurface()) layer.bindTooltip(tip);
      layer.on("click", () => updateSelection(id));
      const path = layer.getElement();
      path.setAttribute("data-cell-id", id);
      path.setAttribute("tabindex", id === focusCell ? "0" : "-1");
      path.setAttribute("role", "button");
      path.setAttribute("aria-pressed", String(selectedCell === id));
      path.setAttribute("aria-label", label);
      path.addEventListener("keydown", event => {
        const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
        if (step) {
          event.preventDefault();
          event.stopPropagation();
          focusCell = cells[(cells.indexOf(id) + step + cells.length) % cells.length];
          const next = map.getContainer().querySelector('[data-cell-id="' + focusCell + '"]');
          path.setAttribute("tabindex", "-1");
          next.setAttribute("tabindex", "0");
          next.focus();
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          updateSelection(id);
          map.getContainer().querySelector('[data-cell-id="' + id + '"]')?.focus();
        }
      });
    });
  }

  function update() {
    const correlation = regional.modeIsCorrelation();
    const route = mode.value === "route";
    routes.setActive(route);
    surface.clear();
    covered = new Set();
    el("cell_detail").hidden = dashboard.dataset.view !== "map" || route;
    el("filter_fields").disabled = correlation || route;
    el("demand_summary").hidden = correlation || route;
    el("correlation_filter_hint").hidden = !correlation;
    if (correlation || route) {
      el("map_notice").hidden = true;
      visible.clearLayers();
      regional.render(null);
      return;
    }
    if (!start.value || !finish.value || start.value < begin || finish.value > end || start.value > finish.value) {
      status("invalid", "Chọn khoảng ngày hợp lệ từ " + formatDay(begin) + " đến " + formatDay(end) + ".", !regional.modeIsCorrelation());
      for (const id of ["order_total", "cell_total", "day_total"]) el(id).textContent = "—";
      renderCells(null);
      updateDetail(null);
      regional.render(null);
      return;
    }

    const result = summarize(demand, calendar, {
      start: start.value, end: finish.value, region: region.value, aoi: aoi.value, selectedCell,
    });
    const { days, observed, cells, orders } = result;
    el("order_total").textContent = observed ? number.format(orders) : "—";
    el("cell_total").textContent = observed ? number.format(cells.size) : "—";
    el("day_total").textContent = observed + "/" + days.length;

    const missing = days.length - observed;
    const missingNote = missing ? " " + missing + " ngày thiếu quan sát." : "";
    if (!observed) {
      status("unobserved", "Khoảng ngày này thiếu quan sát.", !regional.modeIsCorrelation());
    } else if (!orders) {
      status("empty", "Không có đơn theo bộ lọc đã chọn." + missingNote, !regional.modeIsCorrelation());
    } else {
      status("ready", missing ? missingNote.trim() : "Tất cả ngày trong khoảng đều có dữ liệu.", false);
    }
    if (isSurface() && dashboard.dataset.view === "map") {
      if (result.observed) {
        covered = coverage(demand,region.value);
        if (!covered.has(selectedCell)) selectedCell = null;
      }
      surface.render(result,region.value,aoi.value,covered);
    }
    renderCells(result);
    updateDetail(result);
    regional.render(result);
  }

  const dashboard = el("dashboard");
  const mode = el("map_mode");
  for (const id of ["method","band","scale_mode","palette","grid_lines","zero_cells","contours"])
    el(id).addEventListener("change",update);
  const routes = configureRoutes(map);
  const views = document.querySelectorAll(".views button");
  let demandMode = mode.value;
  for (const button of views) {
    const view = button.dataset.view;
    if (view === "correlation" && mode.querySelector('[value="correlation"]').disabled) {
      button.textContent = "Tương quan (thiếu dữ liệu)";
      continue;
    }
    button.disabled = false;
    button.addEventListener("click", () => {
      if (dashboard.dataset.view === view) return;
      if (dashboard.dataset.view === "map") demandMode = mode.value;
      mode.value = view === "correlation" ? "correlation" :
        view === "profile" && demandMode === "route" ? "demand" : demandMode;
      dashboard.dataset.view = view;
      for (const item of views) item.setAttribute("aria-pressed", String(item === button));
      el("region_detail").hidden = view !== "profile";
      el("cell_detail").hidden = view !== "map";
      if (view !== "profile") map.invalidateSize({ animate: false });
      update();
    });
  }
  const toggle = el("toggle_filters");
  toggle.addEventListener("click", () => {
    form.hidden = !form.hidden;
    toggle.setAttribute("aria-expanded", String(!form.hidden));
    toggle.textContent = form.hidden ? "Mở bộ lọc" : "Thu gọn bộ lọc";
  });
  form.addEventListener("change", update);
  form.addEventListener("submit", event => event.preventDefault());
  form.addEventListener("reset", () => setTimeout(update, 0));
  el("clear_cell").addEventListener("click", () => updateSelection(null));
  update();
}

(async function run() {
  try {
    if (!window.L) throw new Error("Không tải được Leaflet.");
    const [geometry, demand, correlationData, profileData] = await Promise.all([
      loadJSON("./data/h3_cells.geojson"),
      loadJSON("./data/daily_cell_demand.json"),
      loadJSON("./data/regional_correlations.json").catch(error => {
        console.warn("Không tải được dữ liệu Pearson.", error);
        return null;
      }),
      loadJSON("./data/regional_profiles.json").catch(error => {
        console.warn("Không tải được dữ liệu hồ sơ vùng.", error);
        return null;
      }),
    ]);
    initialize(geometry, demand, correlationData, profileData);
  } catch (error) {
    console.error(error);
    status("error", "Không tải được bản đồ. Kiểm tra kết nối và mở trang qua máy chủ HTTP.");
  }
}());
