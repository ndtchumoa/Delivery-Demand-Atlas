"use strict";

function deliveryLinks(stops) {
  const links = [];
  for (let index = 1; index < stops.length; index++) {
    const [startTime, startLat, startLng] = stops[index - 1];
    const [endTime, endLat, endLng] = stops[index];
    if (startLat === null || endLat === null || startTime === endTime) continue;
    // A timestamp shared by multiple stops has no reliable visit order.
    if (stops[index - 2]?.[0] === startTime || stops[index + 1]?.[0] === endTime) continue;
    links.push([[startLat, startLng], [endLat, endLng]]);
  }
  return links;
}

function stopTimeLabel(time, previous) {
  if (!previous) return time;
  const asSeconds = stamp => stamp.split(":").reduce((total, part) => total * 60 + Number(part), 0);
  const seconds = asSeconds(time) - asSeconds(previous);
  if (!seconds) return time + " · cùng thời điểm với đơn trước";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const units = [];
  if (hours) units.push(hours + " giờ");
  if (minutes) units.push(minutes + " phút");
  if (seconds % 60) units.push(seconds % 60 + " giây");
  return time + " · sau đơn trước " + units.join(" ");
}

const deliveryColors = [
  "#6741a5", "#14635d", "#b64a24", "#255ba0", "#9d3164", "#6b5413", "#3f702e", "#6d4942",
];
const deliveryNeutral = "#6f777f";

function clusterDeliveryPoints(points, project, cellSize = 48) {
  const cells = new Map();
  for (const point of points) {
    const { x, y } = project(point);
    const key = Math.floor(x / cellSize) + ":" + Math.floor(y / cellSize);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(point);
  }
  return [...cells.values()];
}

function configureDeliveryStops(map) {
  const layer = L.featureGroup().addTo(map);
  const arrows = L.layerGroup().addTo(map);
  const canvas = L.canvas({ padding: .4 });
  const start = el("delivery_start");
  const end = el("delivery_end");
  const courier = el("delivery_courier");
  const recent = el("delivery_recent");
  const full = el("delivery_all_days");
  const clear = el("delivery_clear_day");
  const dateList = el("delivery_days");
  const status = el("delivery_status");
  const summary = el("delivery_summary");
  const legend = el("delivery_legend_note");
  const stopTitle = el("delivery_stop_title");
  const list = el("delivery_stop_list");
  const fitButton = el("fit_map");
  let active = false;
  let loading = false;
  let routes;
  let allDays = [];
  let range = "recent";
  let series = [];
  let focusedDay = "";
  let overviewPoints = [];
  let focusedLinks = [];
  let focusedColor = "";
  let selectedRow;

  function fit() {
    const selected = series.find(({ day }) => day === focusedDay);
    const points = selected?.stops.filter(([, lat]) => lat !== null).map(([, lat, lng]) => [lat, lng]);
    const bounds = points?.length ? L.latLngBounds(points)
      : courier.value ? layer.getBounds() : L.latLngBounds(overviewPoints);
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  }

  function drawClusters() {
    layer.clearLayers();
    const zoom = Math.floor(map.getZoom());
    const clusters = clusterDeliveryPoints(overviewPoints, point => map.project(point, zoom));
    for (const points of clusters) {
      const bounds = L.latLngBounds(points);
      const label = number.format(points.length) + " đơn hoàn thành";
      const marker = L.circleMarker(bounds.getCenter(), {
        renderer: canvas, radius: Math.min(17, 3 + Math.sqrt(points.length)),
        color: "#fff", weight: .8, fillColor: "#276b68", fillOpacity: .78,
      }).bindTooltip(label).addTo(layer);
      marker.on("click", () => {
        if (points.length > 1 && zoom < map.getMaxZoom() && !bounds.getSouthWest().equals(bounds.getNorthEast())) {
          map.fitBounds(bounds, { padding: [30, 30], maxZoom: Math.min(19, zoom + 3) });
        } else {
          marker.bindPopup(label).openPopup();
        }
      });
    }
  }

  function drawArrows() {
    arrows.clearLayers();
    for (const [from, to] of focusedLinks) {
      const a = map.latLngToLayerPoint(from);
      const b = map.latLngToLayerPoint(to);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.hypot(dx, dy) < 34) continue;
      const center = map.layerPointToLatLng([(a.x + b.x) / 2, (a.y + b.y) / 2]);
      const symbol = document.createElement("span");
      symbol.textContent = "➤";
      symbol.style.setProperty("--arrow-angle", Math.atan2(dy, dx) + "rad");
      symbol.style.setProperty("--route-color", focusedColor);
      L.marker(center, {
        interactive: false, keyboard: false, zIndexOffset: -100,
        icon: L.divIcon({ html: symbol, className: "delivery_arrow", iconSize: [18, 18], iconAnchor: [9, 9] }),
      }).addTo(arrows);
    }
  }

  function selectStop(row) {
    selectedRow?.classList.remove("selected_stop");
    selectedRow = row;
    row.classList.add("selected_stop");
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    const bottom = row.offsetTop + row.offsetHeight;
    if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }

  function drawStops(stops, color) {
    const first = stops.findIndex(([, lat]) => lat !== null);
    const last = stops.findLastIndex(([, lat]) => lat !== null);
    stops.forEach(([time, lat, lng], index) => {
      const label = stopTimeLabel(time, stops[index - 1]?.[0]);
      const row = document.createElement("li");
      list.append(row);
      if (lat === null) {
        row.textContent = label + " · thiếu tọa độ GPS hợp lệ";
        return;
      }
      const endpoint = index === first || index === last;
      const badge = document.createElement("span");
      badge.textContent = index + 1;
      badge.style.setProperty("--route-color", color);
      if (endpoint) badge.className = "delivery_endpoint";
      const popup = document.createElement("span");
      popup.textContent = "Đơn " + (index + 1) + " · " + label;
      const marker = L.marker([lat, lng], {
        title: popup.textContent, alt: popup.textContent,
        icon: L.divIcon({ html: badge, className: "delivery_marker", iconSize: [27, 27], iconAnchor: [14, 14] }),
      }).bindPopup(popup).addTo(layer);
      marker.on("popupopen", () => selectStop(row));
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-label", "Xem đơn " + (index + 1) + " trên bản đồ · " + label);
      button.addEventListener("click", () => marker.openPopup());
      row.append(button);
    });
  }

  function drawRoutes() {
    for (const { day, stops, color } of series) {
      if (day === focusedDay) continue;
      const opacity = focusedDay ? .23 : .8;
      const links = deliveryLinks(stops);
      if (links.length) {
        L.polyline(links, { renderer: canvas, color, weight: 2, opacity, dashArray: "5 5", interactive: false }).addTo(layer);
      }
      for (const [, lat, lng] of stops) {
        if (lat === null) continue;
        L.circleMarker([lat, lng], {
          renderer: canvas, radius: 2.5, stroke: false, fillColor: color, fillOpacity: opacity,
        }).bindTooltip(formatDay(day)).addTo(layer);
      }
    }

    const selected = series.find(({ day }) => day === focusedDay);
    if (!selected) return;
    focusedColor = selected.color === deliveryNeutral ? deliveryColors[0] : selected.color;
    focusedLinks = deliveryLinks(selected.stops);
    if (focusedLinks.length) {
      L.polyline(focusedLinks, {
        renderer: canvas, color: focusedColor, weight: 3, dashArray: "6 6", interactive: false,
      }).addTo(layer);
    }
    stopTitle.textContent = "Thứ tự giao ngày " + formatDay(selected.day);
    stopTitle.hidden = false;
    drawStops(selected.stops, focusedColor);
    drawArrows();
  }

  function renderMap() {
    layer.clearLayers();
    arrows.clearLayers();
    list.replaceChildren();
    stopTitle.hidden = true;
    focusedLinks = [];
    selectedRow = null;
    if (courier.value) drawRoutes();
    else drawClusters();
  }

  function focusDay(day) {
    focusedDay = day;
    for (const button of dateList.querySelectorAll("button")) {
      updateDayButton(button);
    }
    clear.hidden = !day || series.length < 2;
    renderMap();
    fit();
  }

  function updateDayButton(button) {
    const selected = button.dataset.day === focusedDay;
    const color = button.dataset.color;
    button.style.setProperty("--route-color", selected && color === deliveryNeutral ? deliveryColors[0] : color);
    button.setAttribute("aria-pressed", String(selected));
  }

  function renderDateList() {
    dateList.replaceChildren();
    for (const { day, color, stops } of series) {
      const row = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.day = day;
      button.dataset.color = color;
      button.textContent = formatDay(day) + " · " + number.format(stops.length) + " đơn";
      updateDayButton(button);
      button.addEventListener("click", () => focusDay(day));
      row.append(button);
      dateList.append(row);
    }
    clear.hidden = !focusedDay || series.length < 2;
  }

  function render() {
    const valid = start.value >= start.min && end.value <= end.max && start.value <= end.value;
    const days = valid ? allDays.filter(day => day >= start.value && day <= end.value) : [];
    const entries = days.filter(day => courier.value && Object.hasOwn(routes[day], courier.value));
    const useColors = entries.length <= deliveryColors.length;
    series = entries.map((day, index) => ({
      day, stops: routes[day][courier.value], color: useColors ? deliveryColors[index] : deliveryNeutral,
    }));
    if (series.length === 1) focusedDay = series[0].day;
    else if (!entries.includes(focusedDay)) focusedDay = "";
    const groups = courier.value ? series.map(({ stops }) => stops) : days.flatMap(day => Object.values(routes[day]));
    overviewPoints = [];
    let orderCount = 0;
    for (const stops of groups) {
      orderCount += stops.length;
      for (const [, lat, lng] of stops) if (lat !== null) overviewPoints.push([lat, lng]);
    }
    fitButton.disabled = !overviewPoints.length;
    el("delivery_detail_title").textContent = courier.value ? "Đơn hoàn thành theo ngày" : "Tổng quan đơn hoàn thành";
    status.textContent = !valid ? "Chọn khoảng ngày hoàn thành hợp lệ."
      : !orderCount ? "Không có đơn hoàn thành trong khoảng đã chọn." : "";
    const countText = number.format(overviewPoints.length) + "/" + number.format(orderCount) + " đơn có GPS hợp lệ";
    summary.textContent = !orderCount ? ""
      : countText + " · " + number.format(courier.value ? entries.length : days.length) + " ngày có đơn.";
    legend.textContent = !courier.value
      ? "Các cụm thể hiện số đơn hoàn thành trong khoảng chọn. Chọn một cụm để xem gần hơn."
      : (useColors ? "Mỗi ngày có một màu. " : "Chọn một ngày để làm nổi chuỗi tương ứng. ")
        + "Mũi tên trên chuỗi đang chọn chỉ thứ tự hoàn thành giữa các điểm GPS.";
    renderDateList();
    renderMap();
    fit();
  }

  function applyRange() {
    const available = courier.value ? allDays.filter(day => Object.hasOwn(routes[day], courier.value)) : allDays;
    if (range !== "custom") {
      start.value = range === "all" ? allDays[0] : available.at(-Math.min(7, available.length));
      end.value = range === "all" ? allDays.at(-1) : available.at(-1);
    }
    recent.setAttribute("aria-pressed", String(range === "recent"));
    full.setAttribute("aria-pressed", String(range === "all"));
    render();
  }

  async function show() {
    if (active) return;
    active = true;
    if (routes) {
      applyRange();
      return;
    }
    fitButton.disabled = true;
    status.textContent = "Đang tải dữ liệu các điểm giao hàng.";
    if (loading) return;
    loading = true;
    try {
      const data = await loadJSON("./data/delivery_stops.json");
      allDays = Object.keys(data.routes_by_date).sort();
      if (!allDays.length) throw new Error("Không có sự kiện giao hàng.");
      routes = data.routes_by_date;
      const ids = [...new Set(allDays.flatMap(day => Object.keys(routes[day])))].sort((a, b) => Number(a) - Number(b));
      courier.add(new Option("Tất cả nhân viên", ""));
      for (const id of ids) courier.add(new Option("Nhân viên " + id, id));
      const latest = allDays.findLast(day => Object.values(routes[day]).some(stops => deliveryLinks(stops).length));
      if (latest) {
        const candidates = Object.keys(routes[latest]);
        courier.value = candidates.reduce((best, id) => routes[latest][id].length > routes[latest][best].length ? id : best);
      }
      for (const control of [start, end]) {
        control.min = allDays[0];
        control.max = allDays.at(-1);
      }
      for (const control of [start, end, courier, recent, full]) control.disabled = false;
      if (active) applyRange();
    } catch (error) {
      console.error(error);
      status.textContent = "Không tải được dữ liệu điểm giao. Chuyển chế độ bản đồ rồi quay lại để thử lại.";
    } finally {
      loading = false;
    }
  }

  function hide() {
    if (!active) return;
    active = false;
    layer.clearLayers();
    arrows.clearLayers();
  }

  function chooseRange(next) {
    range = next;
    focusedDay = "";
    applyRange();
  }

  start.addEventListener("change", () => chooseRange("custom"));
  end.addEventListener("change", () => chooseRange("custom"));
  recent.addEventListener("click", () => chooseRange("recent"));
  full.addEventListener("click", () => chooseRange("all"));
  courier.addEventListener("change", () => chooseRange(range));
  clear.addEventListener("click", () => {
    focusDay("");
    dateList.querySelector("button")?.focus();
  });
  map.on("zoomend", () => {
    if (!active || !routes) return;
    if (courier.value) drawArrows();
    else drawClusters();
  });
  return { show, hide, fit };
}
