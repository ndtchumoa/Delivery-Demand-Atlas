"use strict";

// Only resolve official Python-exported values; never recompute Pearson here.
const correlationMeasures = {
  raw: { field: "pearson_raw", status: "raw_status", label: "Số đơn gốc" },
  adjusted: { field: "pearson_adjusted", status: "adjusted_status", label: "Sau điều chỉnh theo thứ" },
};
const correlationReasons = {
  insufficient_observations: "Không đủ ngày ghép (cần ít nhất hai ngày)",
  constant_series: "Ít nhất một chuỗi không biến động (phương sai bằng 0)",
};

function correlationPairKey(first, second) {
  return [String(first), String(second)].sort((a, b) => Number(a) - Number(b)).join(":");
}

function indexCorrelationData(data, mapRegions) {
  if (data?.schema_version !== 1 || data.scope !== "all_recorded_orders") {
    throw new Error("Dữ liệu Pearson thiếu hoặc không đúng phiên bản.");
  }
  const ids = data.region_ids.map(String);
  const positions = new Map(ids.map((id, index) => [id, index]));
  if (positions.size !== ids.length || ids.length < 2 || ids.length !== mapRegions.length
      || mapRegions.some(id => !positions.has(String(id)))) {
    throw new Error("Mã vùng phân tích không khớp bản đồ.");
  }
  const periods = new Map();
  for (const name of ["full", "stable"]) {
    const period = data.periods[name];
    if (!period?.series?.length || !Array.isArray(period.pairs)
        || period.series[0][0] !== period.start || period.series.at(-1)[0] !== period.end) {
      throw new Error("Thiếu lịch phân tích: " + name);
    }
    let previous = "";
    for (const [day, raw, adjusted] of period.series) {
      if (typeof day !== "string" || day <= previous || raw.length !== ids.length
          || adjusted.length !== ids.length || raw.some((v, i) =>
            (v === null) !== (adjusted[i] === null)
            || (v !== null && (!Number.isInteger(v) || v < 0 || !Number.isFinite(adjusted[i]))))) {
        throw new Error("Chuỗi phân tích không hợp lệ: " + name);
      }
      previous = day;
    }
    const pairs = new Map();
    for (const pair of period.pairs) {
      const a = String(pair.region_a);
      const b = String(pair.region_b);
      const key = correlationPairKey(a, b);
      if (a === b || !positions.has(a) || !positions.has(b) || pairs.has(key)
          || !Number.isInteger(pair.paired_days) || pair.paired_days < 0) {
        throw new Error("Cặp vùng không hợp lệ: " + name);
      }
      for (const measure of Object.values(correlationMeasures)) {
        const value = pair[measure.field];
        const status = pair[measure.status];
        if (status === "ok" ? (!Number.isFinite(value) || Math.abs(value) > 1)
          : (value !== null || !(status in correlationReasons))) {
          throw new Error("Hệ số Pearson hoặc trạng thái không hợp lệ: " + name);
        }
      }
      pairs.set(key, pair);
    }
    if (pairs.size !== ids.length * (ids.length - 1) / 2) {
      throw new Error("Thiếu kết quả cặp vùng: " + name);
    }
    periods.set(name, { ...period, pairIndex: pairs });
  }
  return { positions, periods };
}

function correlationPair(model, period, first, second, measure) {
  const pair = model.periods.get(period)?.pairIndex.get(correlationPairKey(first, second));
  const selected = correlationMeasures[measure];
  if (!pair || !selected) return null;
  const status = pair[selected.status];
  return {
    days: pair.paired_days, r: pair[selected.field], status,
    reason: correlationReasons[status] || "",
    raw: pair.pearson_raw, adjusted: pair.pearson_adjusted, delta: pair.delta_r,
    rawReason: correlationReasons[pair.raw_status] || "",
    adjustedReason: correlationReasons[pair.adjusted_status] || "",
  };
}

function correlationPairSeries(model, period, first, second, measure) {
  const a = model.positions.get(String(first));
  const b = model.positions.get(String(second));
  const selected = model.periods.get(period);
  if (a === undefined || b === undefined || !selected || !correlationMeasures[measure]) return [];
  return selected.series.map(([day, raw, adjusted]) => {
    // Both measures use exactly the same complete-case dates, retaining calendar gaps.
    const valid = [raw[a], raw[b], adjusted[a], adjusted[b]].every(Number.isFinite);
    const values = measure === "adjusted" ? adjusted : raw;
    return { day, values: new Map([[String(first), valid ? values[a] : null],
                                  [String(second), valid ? values[b] : null]]) };
  });
}
