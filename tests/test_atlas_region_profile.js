"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const root = path.join(__dirname, "..");
const context = vm.createContext({});
for (const file of ["region_profile.js", "regional.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, "demo", file), "utf8"), context);
}
const { indexRegionProfiles, profileDayStatus, formatProfileNumber } = context;
const data = JSON.parse(fs.readFileSync(path.join(root, "demo/data/regional_profiles.json"), "utf8"));
const regions = ["31", "53", "129", "165"];
const model = indexRegionProfiles(data, regions);

function chartContext() {
  function node(tag) {
    return {
      tag, children: [], dataset: {}, value: "", style: { setProperty() {} },
      append(...children) { this.children.push(...children); },
      replaceChildren() { this.children = []; },
      setAttribute(name, value) { this[name] = value; },
      addEventListener(name, fn) { this[name] = fn; },
    };
  }
  const elements = {};
  const get = id => elements[id] ??= node(id);
  const ui = vm.createContext({ document: {
    getElementById: get, createElement: node, createElementNS: (_, tag) => node(tag),
  } });
  for (const file of ["region_profile.js", "regional.js", "app.js"]) {
    const js = fs.readFileSync(path.join(root, "demo", file), "utf8");
    vm.runInContext(js.split("(async function run()")[0], ui);
  }
  return { ui, get };
}

test("filtered peak, gaps, paired lines, weekday bars and cell missing days", () => {
  const { ui, get } = chartContext();
  const demand = require("../demo/data/daily_cell_demand.json");
  const days = Object.keys(demand.calendar).sort();
  const series = ui.regionalSeries(demand, days, ["31", "53"]);
  const peaks = ui.peakDays(series, "31");
  assert.equal(peaks[0].day, "2022-06-18");
  assert.equal(peaks[0].values.get("31"), 175);
  const colors = vm.runInContext("seriesStyles", ui);
  for (const ids of [["31"], ["31", "53"]]) {
    const chart = get(ids.length === 1 ? "region_chart" : "pair_chart");
    const styles = new Map(ids.map((id, i) => [id, colors[i]]));
    ui.drawRegionalChart(chart, series, ids, styles, false, ids.length === 1 ? peaks : []);
    const [lines, points] = chart.children[0].children.filter(n => n.tag === "g");
    assert.equal(lines.children.length, ids.length);
    assert.ok(lines.children[0].d.split(" M ").length > 2);
    if (ids.length === 1) assert.ok(points.children.some(n => n.class === "chart_peak" && n.fill === colors[1].color));
    else assert.equal(lines.children[1]["stroke-dasharray"], "7 3");
  }
  ui.drawWeekdayChart(get("weekday_chart"), ui.weekdaySummary(series, "31"));
  assert.equal(get("weekday_chart").children.length, 7);
  ui.drawChart([0, null, 5].map((orders, i) => ({ day: days[i], orders })));
  const bars = get("chart").children[0].children.filter(n => n.tag === "rect");
  assert.equal(bars[1].fill, "var(--chart-missing)");
  assert.notEqual(bars[0].fill, bars[1].fill);
});

test("region 31 renders both curves and the selected day metrics on opening", () => {
  const { ui, get } = chartContext();
  get("profile_period").value = "full";
  ui.configureRegionProfile(data, regions, { value: "31" }).render();
  const svg = get("profile_series").children[0];
  assert.equal(svg.tag, "svg");
  assert.equal(svg.children.filter(child => child.tag === "path" && child.d.includes(" L ")).length, 2);
  assert.equal(get("profile_date").value, "2022-05-12");
  assert.equal(get("profile_actual").textContent, "0");
  assert.equal(get("profile_median").textContent, "47");
  assert.equal(get("profile_deviation").textContent, "-47");
});
function readCsv(file) {
  const lines = fs.readFileSync(path.join(root, "outputs/analysis", file), "utf8").trim().split(/\r?\n/);
  const headers = lines.shift().split(",");
  return lines.map(line => Object.fromEntries(line.split(",").map((v, i) => [headers[i], v])));
}

test("all 56 region-weekday profiles match official statistics", () => {
  const rows = readCsv("regional_weekday_summary.csv");
  assert.equal(rows.length, 56);
  for (const row of rows) {
    const profile = model.get(row.period).profiles.get(row.region_id);
    const summary = profile.weekdays[Number(row.weekday)];
    for (const key of ["daily_mean", "daily_median", "daily_q1", "daily_q3", "daily_iqr",
      "observed_days", "calendar_days", "zero_days"]) {
      assert.equal(summary[key], row[key] === "" ? null : Number(row[key]));
    }
  }
});

test("all 1072 day records retain official median, deviation and flags", () => {
  const rows = readCsv("regional_daily_deviations.csv");
  assert.equal(rows.length, 1072);
  for (const row of rows) {
    const day = model.get(row.period).profiles.get(row.region_id).byDay.get(row.ds_date);
    for (const key of ["demand", "weekday_median", "deviation"]) {
      assert.equal(day[key], row[key] === "" ? null : Number(row[key]));
    }
    for (const key of ["city_observed", "zero_assumed"]) assert.equal(day[key], row[key] === "True");
  }
});

test("acceptance cases show 94/74/+20, missing, and assigned zero distinctly", () => {
  const full = model.get("full").profiles;
  const stable = model.get("stable").profiles;
  const row = full.get("53").byDay.get("2022-08-08");
  assert.deepEqual([row.demand, row.weekday_median, row.deviation], [94, 74, 20]);
  assert.equal(formatProfileNumber(row.deviation, true), "+20");
  const newPeriod = stable.get("53").byDay.get("2022-08-08");
  assert.deepEqual([newPeriod.demand, newPeriod.weekday_median, newPeriod.deviation], [94, 78.5, 15.5]);
  const missing = full.get("53").byDay.get("2022-06-20");
  assert.match(profileDayStatus(missing), /Thiếu quan sát/);
  assert.equal(formatProfileNumber(missing.demand), "—");
  assert.equal(formatProfileNumber(missing.deviation), "—");
  const zero = full.get("31").byDay.get("2022-05-12");
  assert.match(profileDayStatus(zero), /Gán 0/);
  assert.equal(formatProfileNumber(zero.demand), "0");
  assert.equal(zero.deviation, -47);
});

test("wrong region set and corrupt observation flags are rejected", () => {
  assert.throws(() => indexRegionProfiles(data, ["31"]), /khớp bản đồ/);
  const altered = structuredClone(data);
  altered.periods.full.regions["31"].daily[0].zero_assumed = false;
  assert.throws(() => indexRegionProfiles(altered, regions), /Chuỗi hồ sơ/);
  altered.periods.full.regions["31"].weekdays.pop();
  assert.throws(() => indexRegionProfiles(altered, regions), /Hồ sơ theo thứ/);
});
