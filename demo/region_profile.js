"use strict";

// This panel uses only official statistics exported from the CSVs.
function indexRegionProfiles(data, mapRegions) {
  const ids = data?.region_ids?.map(String);
  if (data?.schema_version !== 1 || data.scope !== "all_recorded_orders" ||
      !ids || new Set(ids).size !== ids.length || ids.length !== mapRegions.length ||
      mapRegions.some(id => !ids.includes(String(id)))) {
    throw new Error("Dữ liệu hồ sơ vùng thiếu hoặc không khớp bản đồ.");
  }
  const periods = new Map();
  for (const name of ["full", "stable"]) {
    const period = data.periods?.[name];
    const profiles = new Map();
    for (const id of ids) {
      const profile = period?.regions?.[id];
      if (!profile || profile.weekdays?.length !== 7 || !profile.daily?.length ||
          profile.daily[0].date !== period.start || profile.daily.at(-1).date !== period.end ||
          profile.weekdays.some((row, i) => row.weekday !== i ||
            !Number.isInteger(row.observed_days) || row.observed_days < 0 ||
            ["daily_mean", "daily_median", "daily_q1", "daily_q3", "daily_iqr"].some(key =>
              row.observed_days ? !Number.isFinite(row[key]) : row[key] !== null))) {
        throw new Error("Hồ sơ theo thứ không hợp lệ: " + name + "/" + id);
      }
      let previous = "";
      for (const row of profile.daily) {
        if (row.date <= previous || typeof row.city_observed !== "boolean" ||
            typeof row.zero_assumed !== "boolean" ||
            row.city_observed !== Number.isInteger(row.demand) ||
            row.city_observed !== Number.isFinite(row.deviation) ||
            (!row.city_observed && (row.demand !== null || row.deviation !== null)) ||
            row.zero_assumed !== (row.city_observed && row.demand === 0) ||
            row.weekday_median !== profile.weekdays[row.weekday]?.daily_median) {
          throw new Error("Chuỗi hồ sơ vùng không hợp lệ: " + name + "/" + id);
        }
        previous = row.date;
      }
      profiles.set(id, { ...profile, byDay: new Map(profile.daily.map(row => [row.date, row])) });
    }
    periods.set(name, { start: period.start, end: period.end, profiles });
  }
  return periods;
}

function profileDayStatus(row) {
  if (!row) return "Chọn ngày trong kỳ phân tích.";
  if (!row.city_observed) return "Thiếu quan sát toàn mẫu Jilin; không gán 0.";
  if (row.zero_assumed) return "Gán 0 đơn ghi nhận: ngày có quan sát ở vùng khác.";
  return "Có đơn tiếp nhận được ghi nhận.";
}

function formatProfileNumber(value, signed = false) {
  if (!Number.isFinite(value)) return "—";
  return (signed && value > 0 ? "+" : "") + weekdayMeanNumber.format(value);
}

function drawProfileWeekdays(profile) {
  const body = el("profile_weekdays");
  body.replaceChildren();
  for (const row of profile.weekdays) {
    const tr = document.createElement("tr");
    const label = document.createElement("th");
    label.scope = "row";
    label.textContent = weekdayLabels[row.weekday];
    tr.append(label);
    for (const value of [formatProfileNumber(row.daily_mean), formatProfileNumber(row.daily_median),
      row.daily_q1 === null ? "—" : "[" + formatProfileNumber(row.daily_q1) + "; " +
        formatProfileNumber(row.daily_q3) + "]", formatProfileNumber(row.daily_iqr),
      String(row.observed_days), String(row.zero_days)]) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    }
    body.append(tr);
  }
}

function drawProfileSeries(profile, selectedDay, color, onSelect) {
  const container = el("profile_series");
  container.replaceChildren();
  const rows = profile.daily;
  const max = Math.max(1, ...rows.flatMap(row => [row.demand ?? 0, row.weekday_median ?? 0]));
  const ceiling = Math.ceil(max / 4) * 4;
  const left = 46, right = 584, top = 12, bottom = 158;
  const step = (right - left) / rows.length;
  const x = index => left + (index + .5) * step;
  const y = value => bottom - value * (bottom - top) / ceiling;
  const svg = svgElement("svg", { viewBox: "0 0 600 184", role: "img",
    "aria-label": "Số đơn thực tế và trung vị cùng thứ theo ngày; vạch xám là ngày thiếu quan sát." });
  const label = (text, attrs) => {
    const node = svgElement("text", { fill: "#4e625d", "font-size": 10, ...attrs });
    node.textContent = text;
    svg.append(node);
  };
  for (let i = 0; i <= 4; i++) {
    const value = ceiling * i / 4;
    svg.append(svgElement("line", { x1: left, x2: right, y1: y(value), y2: y(value), stroke: "#d9e5df" }));
    label(formatProfileNumber(value), { x: left - 6, y: y(value) + 3, "text-anchor": "end" });
  }
  rows.forEach((row, i) => {
    if (!row.city_observed) svg.append(svgElement("rect", { x: left + i * step, y: top,
      width: step, height: bottom - top, fill: "#d8dfdc" }));
  });
  for (const [field, stroke, dash] of [["weekday_median", "#91501d", "5 3"], ["demand", color, ""]]) {
    let path = "", preceding = false;
    rows.forEach((row, index) => {
      const value = row[field];
      if (!Number.isFinite(value)) { preceding = false; return; }
      path += (preceding ? " L " : " M ") + x(index) + " " + y(value);
      preceding = true;
    });
    svg.append(svgElement("path", { d: path, fill: "none", stroke, "stroke-width": 1.6,
      "stroke-dasharray": dash, "stroke-linejoin": "round" }));
  }
  for (const index of [...new Set([0, Math.floor((rows.length - 1) / 2), rows.length - 1])]) {
    label(formatDay(rows[index].date), { x: x(index), y: 176, "text-anchor": index === 0 ? "start" :
      index === rows.length - 1 ? "end" : "middle" });
  }
  rows.forEach((row, index) => {
    if (row.zero_assumed) svg.append(svgElement("circle", { cx: x(index), cy: bottom, r: 2.7,
      fill: "#fff", stroke: color, "stroke-width": 1.5 }));
    if (row.date === selectedDay) {
      svg.append(svgElement("line", { x1: x(index), x2: x(index), y1: top, y2: bottom,
        stroke: "#38443f", "stroke-dasharray": "3 3" }));
      if (row.city_observed) svg.append(svgElement("circle", { cx: x(index), cy: y(row.demand),
        r: 3.8, fill: color, stroke: "#fff", "stroke-width": 1.25 }));
    }
    const hit = svgElement("rect", { x: left + index * step, y: top, width: step,
      height: bottom - top, fill: "transparent", class: "profile_day_hit" });
    const title = svgElement("title", {});
    title.textContent = formatDay(row.date) + " · " + profileDayStatus(row) +
      " · Thực tế: " + formatProfileNumber(row.demand) + " · Trung vị: " +
      formatProfileNumber(row.weekday_median) + " · Độ lệch: " + formatProfileNumber(row.deviation, true);
    hit.append(title);
    hit.addEventListener("click", () => onSelect(row.date));
    svg.append(hit);
  });
  container.append(svg);
}

function configureRegionProfile(data, regions, chartRegion, styles) {
  const periodControl = el("profile_period");
  const dayControl = el("profile_date");
  let model;
  try {
    model = indexRegionProfiles(data, regions);
  } catch (error) {
    console.warn("Atlas: không thể mở hồ sơ vùng.", error);
    el("profile_unavailable").hidden = false;
    el("profile_content").hidden = true;
    return { render() {} };
  }

  function render() {
    const period = model.get(periodControl.value);
    const region = chartRegion.value;
    const profile = period.profiles.get(region);
    dayControl.min = period.start;
    dayControl.max = period.end;
    if (!profile.byDay.has(dayControl.value)) dayControl.value = period.start;
    const row = profile.byDay.get(dayControl.value);
    el("profile_scope").textContent = "Vùng " + region + " · " + formatDay(period.start) + "–" +
      formatDay(period.end) + " · Mọi loại AOI · " +
      profile.daily.filter(row => row.city_observed).length + "/" + profile.daily.length + " ngày quan sát";
    drawProfileWeekdays(profile);
    drawProfileSeries(profile, dayControl.value, styles.get(region).color, day => {
      dayControl.value = day;
      render();
    });
    el("profile_actual_key").style.setProperty("--series-color", styles.get(region).color);
    el("profile_day_status").textContent = formatDay(row.date) + " · " + weekdayLabels[row.weekday] + " · " + profileDayStatus(row);
    el("profile_day_status").dataset.state = row.city_observed ? (row.zero_assumed ? "zero" : "observed") : "missing";
    el("profile_actual").textContent = formatProfileNumber(row.demand);
    el("profile_median").textContent = formatProfileNumber(row.weekday_median);
    el("profile_deviation").textContent = formatProfileNumber(row.deviation, true);
  }
  periodControl.addEventListener("change", render);
  dayControl.addEventListener("change", render);
  return { render };
}
