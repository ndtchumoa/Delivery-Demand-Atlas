"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const root = path.join(__dirname, "..");
const context = vm.createContext({});
for (const file of ["correlation.js", "regional.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, "demo", file), "utf8"), context);
}
const { indexCorrelationData, correlationPair, correlationPairSeries, selectCorrelationColor } = context;
const data = JSON.parse(fs.readFileSync(path.join(root, "demo/data/regional_correlations.json"), "utf8"));
const regions = ["31", "53", "129", "165"];
const model = indexCorrelationData(data, regions);
const csv = fs.readFileSync(path.join(root, "outputs/analysis/regional_weekday_correlations.csv"), "utf8").trim().split(/\r?\n/);
const headers = csv.shift().split(",");
const rows = csv.map(line => Object.fromEntries(line.split(",").map((v, i) => [headers[i], v])));

test("all 12 pair-period rows match CSV in both directions and for both measures", () => {
  assert.equal(rows.length, 12);
  for (const row of rows) {
    for (const [a, b] of [[row.region_a, row.region_b], [row.region_b, row.region_a]]) {
      for (const [measure, field] of [["raw", "pearson_raw"], ["adjusted", "pearson_adjusted"]]) {
        const pair = correlationPair(model, row.period, a, b, measure);
        assert.equal(pair.r, Number(row[field]));
        assert.equal(pair.days, Number(row.paired_days));
        assert.equal(pair.delta, Number(row.delta_r));
      }
    }
  }
});

test("both charts use exactly the same paired calendar days and preserve zero/missing", () => {
  for (const row of rows) {
    const a = row.region_a;
    const b = row.region_b;
    const level = correlationPairSeries(model, row.period, a, b, "raw");
    const adjusted = correlationPairSeries(model, row.period, a, b, "adjusted");
    assert.equal(level.length, row.period === "full" ? 170 : 98);
    const valid = series => Array.from(series.filter(d => Number.isFinite(d.values.get(a))), d => d.day);
    assert.deepEqual(valid(level), valid(adjusted));
    assert.equal(valid(level).length, Number(row.paired_days));
  }
  const s = correlationPairSeries(model, "full", "31", "53", "raw");
  assert.equal(s[0].values.get("31"), 0);
  assert.equal(s.find(day => day.day === "2022-06-20").values.get("31"), null);
});

test("undefined coefficients expose a reason and neutral color", () => {
  const altered = structuredClone(data);
  Object.assign(altered.periods.full.pairs[0], {
    pearson_adjusted: null, adjusted_status: "constant_series", delta_r: null,
  });
  const result = correlationPair(indexCorrelationData(altered, regions), "full", "31", "53", "adjusted");
  assert.equal(result.r, null);
  assert.match(result.reason, /phương sai/);
  assert.equal(selectCorrelationColor(result.r), "#d5dce3");
});

test("rejects missing pairs, mismatched regions and wrong schema", () => {
  assert.throws(() => indexCorrelationData(data, ["31", "53"]), /Mã vùng/);
  const bad = structuredClone(data);
  bad.periods.stable.pairs.pop();
  assert.throws(() => indexCorrelationData(bad, regions), /Thiếu kết quả/);
  assert.throws(() => indexCorrelationData(null, regions), /Dữ liệu Pearson/);
});

test("fixed Pearson color thresholds are unchanged across periods and measures", () => {
  assert.equal(selectCorrelationColor(-1), "#224d85");
  assert.equal(selectCorrelationColor(-0.6), "#82acd5");
  assert.equal(selectCorrelationColor(-0.2), "#edf0ed");
  assert.equal(selectCorrelationColor(0.2), "#edf0ed");
  assert.equal(selectCorrelationColor(0.6), "#de9b79");
  assert.equal(selectCorrelationColor(1), "#91391e");
});
