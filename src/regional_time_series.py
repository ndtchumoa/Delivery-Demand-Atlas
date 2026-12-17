"""Descriptive demand statistics and weekday-adjusted Pearson correlations."""
import argparse
import math
from itertools import combinations
from pathlib import Path

import pandas as pd

from . import config
from .data_loader import loadRawDelivery
from .preprocessing import completePanel, validateDemandOrders

DATE = config.DEMAND_DATE_COLUMN
OUTPUT_DIR = config.PROJECT_ROOT / "outputs" / "analysis"
STABLE_PERIOD = (f"{config.ASSUMED_YEAR}-06-27", f"{config.ASSUMED_YEAR}-10-02")
WEEKDAYS = tuple(range(7))  # 0 = Monday, using the assumed calendar year.


def buildRegionalPanel(raw: pd.DataFrame) -> pd.DataFrame:
    orders = validateDemandOrders(raw)
    panel = completePanel(orders, ["region_id"])
    # A zero is assumed only on a day observed elsewhere in the city.
    panel["zero_assumed"] = panel["city_observed"] & panel["demand"].eq(0)
    panel["demand"] = panel["demand"].where(panel["city_observed"]).astype("Int64")
    return panel[["region_id", DATE, "demand", "city_observed", "zero_assumed"]]


def sampleQuartile(values: pd.Series, numerator: int) -> float:
    """Rank k(n+1)/4; average adjacent order statistics for a fractional rank.

    Bound ranks to [1, n] for very small samples. Empty samples return NaN.
    This is deliberately not pandas' default linear quantile interpolation.
    """
    if numerator not in (1, 2, 3):
        raise ValueError("Quartile index must be 1, 2 or 3.")
    ordered = values.dropna().sort_values().to_numpy(dtype=float)
    n = len(ordered)
    if not n:
        return float("nan")
    rank = min(n, max(1, numerator * (n + 1) / 4))
    return float((ordered[math.floor(rank) - 1] + ordered[math.ceil(rank) - 1]) / 2)


def describeDemand(values: pd.Series) -> dict:
    observed = values.dropna()
    n = len(observed)
    q1, q3 = sampleQuartile(observed, 1), sampleQuartile(observed, 3)
    return {
        "calendar_days": len(values),
        "observed_days": n,
        "orders": int(observed.sum()) if n else None,
        "daily_mean": observed.mean() if n else None,
        "daily_median": observed.median() if n else None,
        "daily_q1": q1,
        "daily_q3": q3,
        "daily_iqr": q3 - q1,
        "daily_std": observed.std(ddof=1) if n > 1 else None,
        "zero_days": int(observed.eq(0).sum()),
    }


def summarizeRegions(panel: pd.DataFrame) -> pd.DataFrame:
    return pd.DataFrame([
        {"region_id": region, **describeDemand(group["demand"])}
        for region, group in panel.groupby("region_id", sort=True)
    ])


def summarizeWeekdays(panel: pd.DataFrame) -> pd.DataFrame:
    """Return all seven weekdays per region, including groups with no observations."""
    data = panel.assign(weekday=panel[DATE].dt.dayofweek)
    return pd.DataFrame([
        {"region_id": region, "weekday": weekday,
         **describeDemand(group.loc[group["weekday"].eq(weekday), "demand"])}
        for region, group in data.groupby("region_id", sort=True)
        for weekday in WEEKDAYS
    ])


def addWeekdayDeviations(panel: pd.DataFrame) -> pd.DataFrame:
    """Fit the weekday median within the supplied period and preserve missing demand."""
    data = panel.copy()
    data["weekday"] = data[DATE].dt.dayofweek
    data["weekday_median"] = data.groupby(["region_id", "weekday"])["demand"].transform("median")
    data["deviation"] = data["demand"] - data["weekday_median"]
    return data


def pearsonComponents(x: pd.Series, y: pd.Series) -> dict:
    """Compute Pearson components on aligned, nonmissing paired observations."""
    paired = pd.concat([x.rename("x"), y.rename("y")], axis=1).dropna().astype(float)
    n = len(paired)
    if not n:
        return {"paired_days": 0, "Sxy": None, "Sxx": None, "SST": None,
                "pearson_r": None, "status": "insufficient_observations"}
    centered = paired - paired.mean()
    sxy = float((centered["x"] * centered["y"]).sum())
    sxx = float(centered["x"].pow(2).sum())
    sst = float(centered["y"].pow(2).sum())
    if n < 2:
        r, status = None, "insufficient_observations"
    elif sxx == 0 or sst == 0:
        r, status = None, "constant_series"
    else:
        r, status = max(-1.0, min(1.0, sxy / math.sqrt(sxx * sst))), "ok"
    return {"paired_days": n, "Sxy": sxy, "Sxx": sxx, "SST": sst,
            "pearson_r": r, "status": status}


def pairedRegionDays(deviations: pd.DataFrame, first: int, second: int) -> pd.DataFrame:
    """One common complete-case set, keyed by calendar date, for both coefficients."""
    levels = deviations.pivot(index=DATE, columns="region_id", values="demand")
    adjusted = deviations.pivot(index=DATE, columns="region_id", values="deviation")
    return pd.DataFrame({
        "demand_a": levels[first],
        "demand_b": levels[second],
        "deviation_a": adjusted[first],
        "deviation_b": adjusted[second],
    }).dropna().sort_index()


def compareRegions(panel: pd.DataFrame) -> pd.DataFrame:
    """Compare raw and weekday-adjusted Pearson on the same days for each pair."""
    deviations = addWeekdayDeviations(panel)
    records = []
    for first, second in combinations(sorted(panel["region_id"].unique()), 2):
        paired = pairedRegionDays(deviations, first, second)
        raw = pearsonComponents(paired["demand_a"], paired["demand_b"])
        adjusted = pearsonComponents(paired["deviation_a"], paired["deviation_b"])
        raw_r, adjusted_r = raw["pearson_r"], adjusted["pearson_r"]
        records.append({
            "region_a": first,
            "region_b": second,
            "paired_days": len(paired),
            "pearson_raw": raw_r,
            "pearson_adjusted": adjusted_r,
            "delta_r": adjusted_r - raw_r if raw_r is not None and adjusted_r is not None else None,
            "raw_status": raw["status"],
            "adjusted_status": adjusted["status"],
        })
    return pd.DataFrame(records, columns=[
        "region_a", "region_b", "paired_days", "pearson_raw", "pearson_adjusted",
        "delta_r", "raw_status", "adjusted_status",
    ])


def analysisPeriods(panel: pd.DataFrame) -> dict:
    """The two study periods; each receives its own weekday medians."""
    return {"full": panel, "stable": panel.loc[panel[DATE].between(*STABLE_PERIOD)].copy()}


def buildAnalysisTables(panel: pd.DataFrame) -> dict:
    tables = {"regional_daily_demand.csv": panel}
    procedures = {
        "regional_summary.csv": summarizeRegions,
        "regional_weekday_summary.csv": summarizeWeekdays,
        "regional_daily_deviations.csv": addWeekdayDeviations,
        "regional_weekday_correlations.csv": compareRegions,
    }
    for name, procedure in procedures.items():
        tables[name] = pd.concat([
            procedure(frame).assign(period=period)
            for period, frame in analysisPeriods(panel).items() if not frame.empty
        ], ignore_index=True)
    return tables


def writeAnalysisTables(tables: dict, output_dir: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    options = {"index": False, "lineterminator": "\n", "float_format": "%.6f"}
    for name, table in tables.items():
        table.to_csv(output_dir / name, **options)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="Path to the raw Jilin CSV.")
    parser.add_argument("--output-dir", type=Path, default=OUTPUT_DIR)
    args = parser.parse_args()
    panel = buildRegionalPanel(loadRawDelivery(args.input))
    writeAnalysisTables(buildAnalysisTables(panel), args.output_dir)


if __name__ == "__main__":
    main()
