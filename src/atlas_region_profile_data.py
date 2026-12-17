"""Publish regional weekday profiles from the official analysis CSVs."""
import argparse
import json
from datetime import date, timedelta
from pathlib import Path

from . import config
from .atlas_correlation_data import ANALYSIS_DIR, PERIODS, numberOrNone, readRows

OUTPUT_PATH = config.PROJECT_ROOT / "demo" / "data" / "regional_profiles.json"
METRICS = ("daily_mean", "daily_median", "daily_q1", "daily_q3", "daily_iqr")


def parseFlag(value: str) -> bool:
    if value not in ("True", "False"):
        raise ValueError(f"Invalid observation flag: {value}")
    return value == "True"


def buildRegionProfileData(weekday_rows: list[dict], deviation_rows: list[dict]) -> dict:
    """Copy official statistics and validate the keys, counts and observation flags.

    Medians and quartiles come from Python's analysis tables, not the browser.
    A missing day may still have a weekday median, but never a demand/deviation.
    """
    if any({row["period"] for row in rows} != set(PERIODS)
           for rows in (weekday_rows, deviation_rows)):
        raise ValueError("Expected both study periods.")
    regions = sorted({int(row["region_id"]) for row in weekday_rows})
    if not regions or {int(row["region_id"]) for row in deviation_rows} != set(regions):
        raise ValueError("Region mismatch between analysis tables.")

    periods = {}
    for period in PERIODS:
        profiles = {}
        for region in regions:
            summary = {}
            for row in weekday_rows:
                if row["period"] != period or int(row["region_id"]) != region:
                    continue
                weekday = int(row["weekday"])
                if weekday not in range(7) or weekday in summary:
                    raise ValueError(f"Invalid or duplicate weekday: {period}/{region}/{weekday}")
                n, calendar_days, zeros = (int(row[key]) for key in
                                           ("observed_days", "calendar_days", "zero_days"))
                metrics = {key: numberOrNone(row[key]) for key in METRICS}
                if not 0 <= zeros <= n <= calendar_days or any(
                        (value is None) != (n == 0) or (value is not None and value < 0)
                        for value in metrics.values()):
                    raise ValueError(f"Invalid weekday statistics: {period}/{region}/{weekday}")
                if n and not metrics["daily_q1"] <= metrics["daily_median"] <= metrics["daily_q3"]:
                    raise ValueError("Invalid quartile order.")
                summary[weekday] = {"weekday": weekday, "calendar_days": calendar_days,
                                    "observed_days": n, "zero_days": zeros, **metrics}
            if set(summary) != set(range(7)):
                raise ValueError(f"Incomplete weekdays: {period}/{region}")

            records = {}
            for row in deviation_rows:
                if row["period"] != period or int(row["region_id"]) != region:
                    continue
                day = date.fromisoformat(row["ds_date"])
                weekday = int(row["weekday"])
                if day in records or weekday != day.weekday():
                    raise ValueError(f"Invalid or duplicate day: {period}/{region}/{day}")
                raw = numberOrNone(row["demand"])
                median = numberOrNone(row["weekday_median"])
                deviation = numberOrNone(row["deviation"])
                observed = parseFlag(row["city_observed"])
                zero = parseFlag(row["zero_assumed"])
                if (observed != (raw is not None) or observed != (deviation is not None)
                        or zero != (observed and raw == 0)
                        or (observed and (raw < 0 or not raw.is_integer() or median is None
                                         or abs(raw - median - deviation) > 0.000001))
                        or median != summary[weekday]["daily_median"]):
                    raise ValueError(f"Invalid daily record: {period}/{region}/{day}")
                records[day] = {"date": day.isoformat(), "weekday": weekday,
                                "demand": int(raw) if observed else None,
                                "weekday_median": median, "deviation": deviation,
                                "city_observed": observed, "zero_assumed": zero}

            days = sorted(records)
            if not days or days != [days[0] + timedelta(days=i)
                                    for i in range((days[-1] - days[0]).days + 1)]:
                raise ValueError(f"Incomplete calendar: {period}/{region}")
            for weekday, info in summary.items():
                daily = [v for v in records.values() if v["weekday"] == weekday]
                if (len(daily) != info["calendar_days"]
                        or sum(v["city_observed"] for v in daily) != info["observed_days"]
                        or sum(v["zero_assumed"] for v in daily) != info["zero_days"]):
                    raise ValueError(f"Weekday counts disagree: {period}/{region}/{weekday}")
            profiles[str(region)] = {"weekdays": [summary[w] for w in range(7)],
                                     "daily": [records[day] for day in days]}

        calendar = [row["date"] for row in profiles[str(regions[0])]["daily"]]
        if any([row["date"] for row in p["daily"]] != calendar for p in profiles.values()):
            raise ValueError(f"Region calendars disagree in {period}.")
        periods[period] = {"start": calendar[0], "end": calendar[-1], "regions": profiles}
    return {"schema_version": 1, "scope": "all_recorded_orders", "region_ids": regions,
            "periods": periods}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--analysis-dir", type=Path, default=ANALYSIS_DIR)
    parser.add_argument("--output", type=Path, default=OUTPUT_PATH)
    args = parser.parse_args()
    data = buildRegionProfileData(
        readRows(args.analysis_dir / "regional_weekday_summary.csv"),
        readRows(args.analysis_dir / "regional_daily_deviations.csv"),
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False,
                                      separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
