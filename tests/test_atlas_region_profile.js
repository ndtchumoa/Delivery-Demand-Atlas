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
