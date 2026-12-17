import unittest

import pandas as pd

from src.config import DEMAND_DATE_COLUMN as DATE
from src.regional_time_series import (
    addWeekdayDeviations, analysisPeriods, buildAnalysisTables, buildRegionalPanel,
    compareRegions, pairedRegionDays, pearsonComponents, sampleQuartile,
    summarizeRegions, summarizeWeekdays,
)


class RegionalTimeSeriesTests(unittest.TestCase):
    def setUp(self):
        self.raw = pd.DataFrame({
            "order_id": list(range(5)),
            "region_id": [31, 53, 31, 31, 53],
            "ds": ["0512", "0512", "0513", "0515", "0515"],
            "accept_time": ["05-12 10:00:00", "05-12 10:00:00", "05-13 10:00:00",
                            "05-15 10:00:00", "05-15 10:00:00"],
            "delivery_time": ["05-14 12:00:00", "05-12 12:00:00", "05-13 12:00:00",
                              "05-15 12:00:00", "05-15 12:00:00"],
            "accept_gps_lng": [0.0] * 5,
            "accept_gps_lat": [0.0] * 5,
            "delivery_gps_lng": [0.0] * 5,
            "delivery_gps_lat": [0.0] * 5,
        })

    def test_preserves_orders_and_distinguishes_missing_from_zero(self):
        panel = buildRegionalPanel(self.raw)
        demand = panel.pivot(index=DATE, columns="region_id", values="demand")
        self.assertEqual(int(panel["demand"].sum()), len(self.raw))
        self.assertEqual(demand[53].iloc[1], 0)
        self.assertTrue(demand.iloc[2].isna().all())
        self.assertEqual(summarizeRegions(panel)["zero_days"].tolist(), [0, 1])
        self.assertEqual(int(panel["zero_assumed"].sum()), 1)
        self.assertFalse(panel.loc[~panel["city_observed"], "zero_assumed"].any())

    def test_same_days_for_both_pearson_coefficients(self):
        panel = buildRegionalPanel(self.raw)
        result = compareRegions(panel).iloc[0]
        self.assertEqual(result["paired_days"], 3)
        self.assertEqual(result["raw_status"], "constant_series")
        self.assertEqual(result["adjusted_status"], "constant_series")
        self.assertTrue(pd.isna(result["pearson_adjusted"]))
        self.assertTrue(pd.isna(result["delta_r"]))
        days = addWeekdayDeviations(panel)
        paired = pairedRegionDays(days, 31, 53)
        self.assertEqual(len(paired), 3)
        self.assertNotIn(pd.Timestamp("2022-05-14"), paired.index)

    def test_quartile_rank_convention(self):
        monday = pd.Series([0, 0, 1, 1, 8, 40, 56, 70, 73, 73, 74, 74,
                            76, 78, 79, 81, 88, 94, 95, 102, 116, 134, None])
        self.assertEqual(sampleQuartile(monday, 1), 24)
        self.assertEqual(sampleQuartile(monday, 2), 74)
        self.assertEqual(sampleQuartile(monday, 3), 91)
        self.assertEqual(sampleQuartile(pd.Series([5]), 1), 5)
        self.assertEqual(sampleQuartile(pd.Series([5, 9]), 3), 9)
        self.assertTrue(pd.isna(sampleQuartile(pd.Series([None]), 1)))

    def test_weekday_summary_keeps_empty_groups_and_observed_zeros(self):
        data = buildRegionalPanel(self.raw)
        summary = summarizeWeekdays(data).set_index(["region_id", "weekday"])
        self.assertEqual(len(summary), 14)
        self.assertEqual(summary.loc[(53, 4), "observed_days"], 1)
        self.assertEqual(summary.loc[(53, 4), "daily_median"], 0)
        self.assertEqual(summary.loc[(53, 5), "observed_days"], 0)
        self.assertTrue(pd.isna(summary.loc[(53, 5), "daily_median"]))

    def test_medians_are_refit_within_each_period(self):
        dates = pd.date_range("2022-06-20", periods=4, freq="7D")
        panel = pd.DataFrame({
            "region_id": [31] * 4 + [53] * 4,
            DATE: list(dates) * 2,
            "demand": [100, 10, 20, 30, 50, 5, 10, 15],
            "city_observed": True,
            "zero_assumed": False,
        })
        periods = analysisPeriods(panel)
        full = addWeekdayDeviations(periods["full"])
        stable = addWeekdayDeviations(periods["stable"])
        self.assertEqual(full.loc[full.region_id.eq(31), "weekday_median"].unique().tolist(), [25])
        self.assertEqual(stable.loc[stable.region_id.eq(31), "weekday_median"].unique().tolist(), [20])
        self.assertEqual(stable.loc[stable.region_id.eq(31), "deviation"].tolist(), [-10, 0, 10])
        result = compareRegions(periods["stable"]).iloc[0]
        self.assertEqual(result["paired_days"], 3)
        self.assertAlmostEqual(result["pearson_raw"], 1)
        self.assertAlmostEqual(result["pearson_adjusted"], 1)

    def test_pearson_components_and_undefined_status(self):
        result = pearsonComponents(pd.Series([1, 2, 3]), pd.Series([6, 4, 2]))
        self.assertEqual(result["Sxy"], -4)
        self.assertEqual(result["Sxx"], 2)
        self.assertEqual(result["SST"], 8)
        self.assertEqual(result["pearson_r"], -1)
        self.assertEqual(pearsonComponents(pd.Series([1]), pd.Series([2]))["status"],
                         "insufficient_observations")
        self.assertEqual(pearsonComponents(pd.Series([1, 1]), pd.Series([2, 3]))["status"],
                         "constant_series")

    def test_missing_pair_day_excluded_from_both_coefficients(self):
        dates = pd.date_range("2022-06-27", periods=4, freq="7D")
        panel = pd.DataFrame({
            "region_id": [31] * 4 + [53] * 4,
            DATE: list(dates) * 2,
            "demand": [1, 2, 4, None, 3, 6, None, 9],
        })
        paired = pairedRegionDays(addWeekdayDeviations(panel), 31, 53)
        self.assertEqual(paired.index.tolist(), dates[:2].tolist())
        result = compareRegions(panel).iloc[0]
        self.assertEqual(result["paired_days"], 2)
        self.assertAlmostEqual(result["pearson_raw"], 1)
        self.assertAlmostEqual(result["pearson_adjusted"], 1)

    def test_rejects_duplicate_ids_and_conflicting_dates(self):
        with self.assertRaisesRegex(ValueError, "order_id"):
            buildRegionalPanel(pd.concat([self.raw, self.raw.iloc[:1]]))
        self.raw.loc[0, "ds"] = "0513"
        with self.assertRaisesRegex(ValueError, "acceptance date"):
            buildRegionalPanel(self.raw)
