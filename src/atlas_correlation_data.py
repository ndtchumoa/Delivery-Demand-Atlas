"""Publish the official regional Pearson CSVs for the Atlas (no recomputation)."""
import argparse
import csv
import json
import math
from datetime import date, timedelta
from itertools import combinations
from pathlib import Path

from . import config

ANALYSIS_DIR = config.PROJECT_ROOT / "outputs" / "analysis"
OUTPUT_PATH = config.PROJECT_ROOT / "demo" / "data" / "regional_correlations.json"
PERIODS = ("full", "stable")
STATUSES = {"ok", "insufficient_observations", "constant_series"}


def numberOrNone(value: str) -> float | None:
    if value == "":
        return None
    result = float(value)
    if not math.isfinite(result):
        raise ValueError("Nonfinite CSV value; use an empty field for missing data.")
    return result


def buildCorrelationData(correlation_rows: list[dict], deviation_rows: list[dict]) -> dict:
    """Package the official coefficients and their calendar-aligned source series."""
    if {row["period"] for row in correlation_rows} != set(PERIODS):
        raise ValueError("Expected both research periods in the correlation table.")
    if {row["period"] for row in deviation_rows} != set(PERIODS):
        raise ValueError("Expected both research periods in the deviation table.")
    regions = sorted({int(row["region_id"]) for row in deviation_rows})
    expected_pairs = set(combinations(regions, 2))
    if len(regions) < 2:
        raise ValueError("At least two regions are required.")

    periods = {}
    for period in PERIODS:
        records = {}
        for row in deviation_rows:
            if row["period"] != period:
                continue
            day = date.fromisoformat(row["ds_date"]).isoformat()
            region = int(row["region_id"])
            key = (day, region)
            if key in records:
                raise ValueError(f"Duplicate region-day in {period}: {key}")
            raw = numberOrNone(row["demand"])
            adjusted = numberOrNone(row["deviation"])
            if raw is not None and (raw < 0 or not raw.is_integer()):
                raise ValueError(f"Invalid demand count: {key}")
            if (raw is None) != (adjusted is None):
                raise ValueError(f"Missing raw/adjusted mismatch in {period}: {key}")
            records[key] = (int(raw) if raw is not None else None, adjusted)

        days = sorted({key[0] for key in records})
        if not days:
            raise ValueError(f"Empty calendar for {period}")
        start = date.fromisoformat(days[0])
        end = date.fromisoformat(days[-1])
        calendar = [(start + timedelta(days=i)).isoformat() for i in range((end - start).days + 1)]
        if days != calendar or set(records) != {(day, region) for day in days for region in regions}:
            raise ValueError(f"Incomplete calendar or region panel in {period}")

        pairs = []
        seen = set()
        for row in correlation_rows:
            if row["period"] != period:
                continue
            a, b = int(row["region_a"]), int(row["region_b"])
            if (a, b) not in expected_pairs or (a, b) in seen:
                raise ValueError(f"Unexpected or duplicate pair in {period}: {(a, b)}")
            seen.add((a, b))
            n = int(row["paired_days"])
            paired = sum(all(value is not None for region in (a, b)
                             for value in records[day, region]) for day in days)
            if n != paired:
                raise ValueError(f"Paired-day count mismatch in {period}: {(a, b)}")
            raw = numberOrNone(row["pearson_raw"])
            adjusted = numberOrNone(row["pearson_adjusted"])
            delta = numberOrNone(row["delta_r"])
            raw_status, adjusted_status = row["raw_status"], row["adjusted_status"]
            for value, status in ((raw, raw_status), (adjusted, adjusted_status)):
                if (status not in STATUSES or (value is not None) != (status == "ok")
                        or (value is not None and not -1 <= value <= 1)
                        or (n < 2 and status != "insufficient_observations")
                        or (n >= 2 and status == "insufficient_observations")):
                    raise ValueError(f"Invalid Pearson value/status in {period}: {(a, b)}")
            if raw is not None and adjusted is not None:
                # All three values were rounded independently to six decimals.
                if delta is None or abs(delta - (adjusted - raw)) > 0.0000015:
                    raise ValueError(f"Invalid delta in {period}: {(a, b)}")
            elif delta is not None:
                raise ValueError(f"Unexpected delta for undefined Pearson in {period}: {(a, b)}")
            pairs.append({
                "region_a": a, "region_b": b, "paired_days": n,
                "pearson_raw": raw, "pearson_adjusted": adjusted, "delta_r": delta,
                "raw_status": raw_status, "adjusted_status": adjusted_status,
            })

        if seen != expected_pairs:
            raise ValueError(f"Missing pairs in {period}")
        periods[period] = {
            "start": days[0], "end": days[-1],
            "pairs": sorted(pairs, key=lambda pair: (pair["region_a"], pair["region_b"])),
            "series": [[day, [records[day, region][0] for region in regions],
                        [records[day, region][1] for region in regions]] for day in days],
        }

    return {"schema_version": 1, "scope": "all_recorded_orders", "region_ids": regions,
            "series_fields": ["date", "raw", "adjusted"], "periods": periods}


def readRows(path: Path) -> list[dict]:
    with path.open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--analysis-dir", type=Path, default=ANALYSIS_DIR)
    parser.add_argument("--output", type=Path, default=OUTPUT_PATH)
    args = parser.parse_args()
    result = buildCorrelationData(
        readRows(args.analysis_dir / "regional_weekday_correlations.csv"),
        readRows(args.analysis_dir / "regional_daily_deviations.csv"),
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, allow_nan=False,
                                     separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
