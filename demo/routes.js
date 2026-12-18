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

function configureRoutes(map) {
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

  function render() {
    progress = 0;
    stop();
    map.closePopup();
    layer.clearLayers();
    const rows = days[day.value]?.[driver.value] || [];
    const valid = day.validity.valid && from.validity.valid && to.validity.valid;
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
    const available = days[day.value] || {};
    const codes = Object.keys(available).sort((a,b) => available[b].length - available[a].length || a.localeCompare(b));
    driver.replaceChildren(...codes.map(code => new Option(code + " · " + available[code].length + " lượt cả ngày", code)));
    driver.disabled = !codes.length;
    if (codes.includes(preferred)) driver.value = preferred;
    render();
  }

  function reset() {
    const dates = Object.keys(days).sort();
    day.min = dates[0];
    day.max = dates.at(-1);
    day.value = days["2022-08-08"] ? "2022-08-08" : day.min;
    from.value = "00:00";
    to.value = "23:59";
    vertices.checked = edges.checked = numbers.checked = true;
    chooseDay();
  }

  day.addEventListener("change", () => chooseDay(driver.value));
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
    el("route_fields").disabled = false;
    if (active) reset();
  }
  return { setActive };
}
