"use strict";

function routeWindow(stops, from, to) {
  if (!from || !to || from > to) return null;
  return stops.filter(([time]) => time >= from + ":00" && time <= to + ":59");
}

function routeDuration(start, end) {
  const seconds = time => time.split(":").reduce((sum, value) => sum * 60 + Number(value), 0);
  const delta = seconds(end) - seconds(start);
  return Math.floor(delta / 60) + " phút " + delta % 60 + " giây";
}

function validateRoutes(data) {
  if (data?.version !== 1 || data.fields?.join() !== "time,lat,lng,region,aoi" ||
      !Object.keys(data.days).length) throw new Error("Invalid route export");
  for (const [date, drivers] of Object.entries(data.days)) {
    if (!/^2022-\d\d-\d\d$/.test(date) || !Object.keys(drivers).length) throw new Error("Invalid day");
    for (const [code, rows] of Object.entries(drivers)) {
      if (!/^[0-9A-F]{4}$/.test(code) || !Array.isArray(rows) || !rows.length) throw new Error("Invalid driver");
      rows.forEach(([time, lat, lng, region, aoi], i) => {
        if (!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time) || (i && rows[i-1][0] >= time) ||
            !Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lng) || Math.abs(lng) > 180 ||
            ![31, 53, 129, 165].includes(region) || !Number.isInteger(aoi)) throw new Error("Invalid stop");
      });
    }
  }
  return data.days;
}

function routeCalendar(days, start, end, weekday) {
  return Object.fromEntries(Object.entries(days).filter(([date]) =>
    date >= start && date <= end &&
    (weekday === "" || new Date(date).getUTCDay() === Number(weekday))));
}

function routeGroups(days, driver, from, to) {
  const groups = [];
  for (const [day, drivers] of Object.entries(days)) {
    for (const [code, rows] of Object.entries(drivers)) {
      if (driver !== "*" && driver !== code) continue;
      const stops = routeWindow(rows, from, to);
      if (stops?.length) groups.push({day, code, stops});
    }
  }
  return groups;
}

// Alternate warm and cool Atlas tones before reusing a hue in another shade.
const routePalette = [
  "#b05a3c", "#22675b", "#a87836", "#17658a",
  "#93445a", "#63703c", "#665884", "#803d2e",
  "#347e89", "#855d38", "#445780", "#876078",
];

function courierColor(index) {
  const base = routePalette[index % routePalette.length];
  const shades = [0, -0.29, 0.21, -0.15, 0.1];
  const shade = shades[Math.floor(index / routePalette.length) % shades.length];
  const target = shade < 0 ? 0 : 255;
  return base.replace(/[a-f0-9]{2}/g, hex => {
    const channel = parseInt(hex, 16);
    return Math.round(channel + (target - channel) * Math.abs(shade)).toString(16).padStart(2, "0");
  });
}

function configureRoutes(map) {
  const scope = el("route_scope"), legend = el("route_colors");
  const start = el("route_start"), end = el("route_end"), weekday = el("route_weekday");
  const colors = new Map();
  let calendar;
  let renderer;
  const layer = L.layerGroup().addTo(map);
  const day = el("route_day"), driver = el("route_driver");
  const from = el("route_from"), to = el("route_to"), play = el("route_play");
  const vertices = el("route_vertices"), edges = el("route_edges"), numbers = el("route_numbers");
  const item = el("route_item"), message = el("route_status");
  let days, active = false, loading = false, points = [], timer, progress = 0, previousView;
  const position = row => L.latLng(row[1], row[2]);

  function stop() {
    clearInterval(timer);
    timer = null;
    play.textContent = progress > 0 && progress < points.length ? "Tiếp tục" : "Phát hành trình";
  }

  function describe(value, popup = false) {
    item.value = value;
    const i = Number(value.slice(1)), row = points[i];
    const edge = value.startsWith("e");
    const text = edge
      ? "E" + i + " · V" + i + " → V" + (i+1) + " · " + points[i-1][0] + " – " + row[0]
        + " · Cách nhau " + routeDuration(points[i-1][0], row[0])
      : "V" + (i+1) + " · " + row[0] + " · Vùng " + row[3] + " · AOI " + row[4];
    el("route_description").textContent = text;
    if (popup) {
      const label = document.createElement("span");
      label.textContent = text;
      const center = edge ? L.latLngBounds(position(points[i-1]), position(row)).getCenter() : position(row);
      L.popup().setLatLng(center).setContent(label).openOn(map);
    }
  }

  function drawStop(i) {
    const point = position(points[i]);
    if (edges.checked && i) {
      const start = position(points[i-1]);
      const line = [start, point];
      const inspect = () => describe("e" + i, true);
      L.polyline(line, { color: "#fffaf3", weight: 7, interactive: false }).addTo(layer);
      L.polyline(line, { color: "#803d2e", weight: 3.5 }).on("click", inspect).addTo(layer);
      if (!start.equals(point)) {
        const a = map.project(start), b = map.project(point);
        const arrow = document.createElement("span");
        arrow.className = "route_arrow";
        arrow.style.transform = "rotate(" + Math.atan2(b.y-a.y, b.x-a.x) + "rad)";
        L.marker(map.unproject(a.add(b).divideBy(2)), {
          icon: L.divIcon({ html: arrow, className: "route_direction", iconSize: [16,16] }),
          keyboard: false, zIndexOffset: -1000,
        }).on("click", inspect).addTo(layer);
      }
    }
    if (!vertices.checked) return;
    const dot = document.createElement("span");
    dot.className = "route_dot " + (!i ? "route_first" : i === points.length-1 ? "route_last" : "route_middle");
    dot.textContent = numbers.checked ? String(i+1) : "";
    const size = numbers.checked ? 26 : 14;
    L.marker(point, {
      icon: L.divIcon({ html: dot, className: "route_marker", iconSize: [size,size] }),
      title: "V" + (i+1) + " · " + points[i][0], riseOnHover: true,
    }).on("click", () => describe("v" + i, true)).addTo(layer);
  }

  function overview(valid) {
    const groups = valid ? routeGroups(calendar, driver.value, from.value, to.value) : [];
    const totals = new Map();
    const bounds = L.latLngBounds([]);
    renderer ??= L.canvas({padding: 0.3});
    let n = 0;
    for (const group of groups) {
      const {code, stops} = group;
      n += stops.length;
      totals.set(code, (totals.get(code) || 0) + stops.length);
      const path = stops.map(position);
      for (const p of path) bounds.extend(p);
      const color = colors.get(code);
      const label = code + " · " + group.day + " · " + stops.length + " lượt";
      function openDay() {
        scope.value = "day";
        day.value = group.day;
        chooseDay(code);
      }
      if (edges.checked && path.length > 1) {
        L.polyline(path, {renderer, color, weight: 2.5, opacity: 0.7, smoothFactor: 0})
          .bindTooltip(label).on("click", openDay).addTo(layer);
      }
      if (vertices.checked) {
        const interactive = !edges.checked || path.length === 1;
        for (const p of path) {
          const dot = L.circleMarker(p, {renderer, radius: 3, stroke: false, fillColor: color, fillOpacity: 0.8, interactive});
          if (interactive) dot.bindTooltip(label).on("click", openDay);
          dot.addTo(layer);
        }
      }
    }
    if (n) map.fitBounds(bounds, {padding: [34,34], maxZoom: 16, animate: false});
    el("route_totals").textContent = valid ? n + " điểm giao · " + (n-groups.length) + " chặng" : "—";
    el("route_span").textContent = n ? totals.size + " shipper · " + groups.length + " hành trình theo ngày" : "";
    message.textContent = !valid ? "Chọn ngày và giờ hợp lệ. Ngày bắt đầu không được sau ngày kết thúc, giờ bắt đầu không được sau giờ kết thúc."
      : !Object.keys(calendar).length ? "Không có bản ghi giao hàng vào các ngày đã chọn."
      : !n ? "Không có lượt giao trong khoảng đã chọn."
      : !vertices.checked && !edges.checked ? "Cả hai lớp đang ẩn."
      : "Mỗi màu ứng với một shipper. Chọn mã để lọc hoặc chọn một chặng để xem và phát lại hành trình trong ngày.";
    for (const [code, count] of [...totals].sort((a,b) => b[1]-a[1])) {
      const button = document.createElement("button");
      button.textContent = code + " · " + count + " lượt";
      button.style.setProperty("--courier", colors.get(code));
      button.onclick = () => {
        driver.value = code;
        render();
        driver.focus();
      };
      legend.append(button);
    }
  }

  function render() {
    progress = 0;
    stop();
    map.closePopup();
    layer.clearLayers();
    const rows = days[day.value]?.[driver.value] || [];
    const valid = calendar !== null && from.validity.valid && to.validity.valid && from.value <= to.value;
    const multi = scope.value !== "day" || driver.value === "*";
    legend.replaceChildren();
    legend.hidden = !multi;
    el("route_legend").hidden = multi;
    const skip = document.querySelector(".skip_map");
    skip.href = multi ? "#route_colors" : "#route_detail";
    skip.textContent = multi ? "Đến bảng màu shipper" : "Đến chi tiết hành trình";
    if (multi) {
      points = [];
      play.disabled = numbers.disabled = true;
      el("route_detail").hidden = true;
      return overview(valid);
    }
    const selected = valid ? routeWindow(rows, from.value, to.value) : null;
    points = selected || [];
    const n = points.length;
    numbers.disabled = !vertices.checked;
    play.disabled = n < 2 || (!vertices.checked && !edges.checked);
    el("route_detail").hidden = !n;
    el("route_totals").textContent = !selected || !rows.length ? "|V| — · |E| —" :
      "|V| " + n + " điểm giao · |E| " + Math.max(0,n-1) + " chặng";
    el("route_span").textContent = n ? points[0][0] + " – " + points[n-1][0] : "";
    message.textContent = !selected ? "Chọn ngày hợp lệ và giờ bắt đầu không muộn hơn giờ kết thúc."
      : !rows.length ? "Không có bản ghi giao hàng ngày này. Hãy chọn ngày khác."
      : !n ? "Không có lượt giao trong khoảng giờ đã chọn."
      : !vertices.checked && !edges.checked ? "Cả hai lớp đang ẩn."
      : n === 1 ? "Chỉ có một điểm giao, không có cạnh."
      : "Chọn điểm hoặc cạnh để xem chi tiết. Phát lại từng lượt theo thứ tự, mỗi giây một lượt.";
    item.replaceChildren();
    if (!n) return;
    map.fitBounds(L.latLngBounds(points.map(position)), { padding: [34,34], maxZoom: 16, animate: false });
    points.forEach(([time], i) => {
      if (i) item.add(new Option("E" + i + " · V" + i + " → V" + (i+1), "e" + i));
      item.add(new Option("V" + (i+1) + " · " + time, "v" + i));
      drawStop(i);
    });
    describe("v0");
  }

  function chooseDay(preferred) {
    const single = scope.value === "day", range = scope.value === "range";
    el("route_single").hidden = day.disabled = !single;
    el("route_start_label").hidden = start.disabled = !range;
    el("route_end_label").hidden = end.disabled = !range;
    el("route_week_label").hidden = weekday.disabled = single;
    const first = single ? day.value : range ? start.value : day.min;
    const last = single ? day.value : range ? end.value : day.max;
    const valid = single ? day.validity.valid : !range || (start.validity.valid && end.validity.valid && first <= last);
    calendar = valid ? routeCalendar(days, first, last, single ? "" : weekday.value) : null;
    const counts = new Map();
    for (const drivers of Object.values(calendar || {})) {
      for (const [code, rows] of Object.entries(drivers)) {
        counts.set(code, (counts.get(code) || 0) + rows.length);
      }
    }
    const dateLabel = iso => iso.split("-").reverse().join("/");
    const summary = el("route_calendar");
    summary.hidden = single || !valid;
    summary.textContent = valid ? dateLabel(first) + " – " + dateLabel(last) + " · " +
      Object.keys(calendar).length + " ngày có dữ liệu" : "";
    const codes = [...counts.keys()].sort((a,b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
    driver.replaceChildren(...codes.map(code => new Option(code + " · " + counts.get(code) + (single ? " lượt cả ngày" : " lượt trước lọc giờ"), code)));
    driver.add(new Option("Tất cả shipper", "*"));
    driver.disabled = !codes.length;
    if (preferred === "*" || codes.includes(preferred)) driver.value = preferred;
    else if (!single) driver.value = "*";
    render();
  }

  function reset() {
    scope.value = "day";
    weekday.value = "";
    const dates = Object.keys(days).sort();
    day.min = start.min = end.min = start.value = dates[0];
    day.max = start.max = end.max = end.value = dates.at(-1);
    day.value = days["2022-08-08"] ? "2022-08-08" : day.min;
    from.value = "00:00";
    to.value = "23:59";
    vertices.checked = edges.checked = numbers.checked = true;
    chooseDay();
  }

  scope.addEventListener("change", () => chooseDay(scope.value === "day" ? driver.value : "*"));
  for (const input of [day, start, end, weekday]) input.addEventListener("change", () => chooseDay(driver.value));
  for (const input of [driver, from, to, vertices, edges, numbers]) input.addEventListener("change", render);
  el("route_reset").addEventListener("click", reset);
  item.addEventListener("change", () => describe(item.value, true));
  play.addEventListener("click", () => {
    if (timer) return stop();
    if (!progress || progress === points.length) {
      layer.clearLayers();
      map.closePopup();
      progress = 0;
    }
    function step() {
      drawStop(progress);
      describe("v" + progress);
      progress++;
      message.textContent = "Lượt " + progress + "/" + points.length + " · " + points[progress-1][0];
      if (progress === points.length) stop();
    }
    play.textContent = "Tạm dừng";
    timer = setInterval(step, 1000);
    step();
  });

  async function setActive(enabled) {
    if (active === enabled) return;
    active = enabled;
    for (const id of ["route_panel","route_info","route_legend"]) el(id).hidden = !active;
    el("demand_filters").hidden = el("cell_keys").hidden = active;
    const skip = document.querySelector(".skip_map");
    skip.href = active ? "#route_detail" : "#cell_detail";
    skip.textContent = active ? "Đến chi tiết hành trình" : "Bỏ qua bản đồ, đến chi tiết ô";
    if (!active) {
      legend.hidden = true;
      stop();
      layer.clearLayers();
      map.closePopup();
      el("route_detail").hidden = true;
      map.setView(previousView.center, previousView.zoom, { animate: false });
      return;
    }
    previousView = { center: map.getCenter(), zoom: map.getZoom() };
    if (days) return day.min ? render() : reset();
    if (loading) return;
    loading = true;
    message.textContent = "Đang tải hành trình…";
    try {
      days = validateRoutes(await loadJSON("./data/delivery_routes.json"));
    } catch {
      message.textContent = "Không tải được hành trình. Chọn lại lớp để thử lại.";
      return;
    } finally {
      loading = false;
    }
    const codes = new Set(Object.values(days).flatMap(Object.keys));
    [...codes].sort().forEach((code, i) => {
      colors.set(code, courierColor(i));
    });
    el("route_fields").disabled = false;
    if (active) reset();
  }
  return { setActive };
}
