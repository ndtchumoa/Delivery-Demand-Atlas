import unittest

import pandas as pd

from src.config import DEMAND_DATE_COLUMN as DATE
from src.data_loader import loadRawDelivery
from src.regional_time_series import buildAnalysisTables, buildRegionalPanel


class JilinAnalysisTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = loadRawDelivery()
        cls.panel = buildRegionalPanel(cls.raw)
        cls.tables = buildAnalysisTables(cls.panel)

    def test_panel_counts_and_flags(self):
        self.assertEqual(len(self.raw), 31415)
        self.assertEqual(len(self.panel), 680)
        self.assertEqual(int(self.panel.demand.sum()), len(self.raw))
        self.assertEqual(int(self.panel.demand.isna().sum()), 28)
        self.assertEqual(int(self.panel.zero_assumed.sum()), 38)
        self.assertEqual(self.panel.region_id.unique().tolist(), [31, 53, 129, 165])
        self.assertFalse(self.panel.duplicated(["region_id", DATE]).any())

    def test_statistics_and_weekday_example(self):
        summary = self.tables["regional_summary.csv"]
        weekday = self.tables["regional_weekday_summary.csv"]
        self.assertEqual(len(summary), 8)
        self.assertEqual(len(weekday), 56)
        full = summary.loc[summary.period.eq("full")]
        self.assertEqual(full.orders.tolist(), [8818, 10365, 8653, 3579])
        for period, expected in [("full", 163), ("stable", 98)]:
            count = weekday.loc[weekday.period.eq(period)].groupby("region_id").observed_days.sum()
            self.assertTrue(count.eq(expected).all())
        example = weekday.query("period == 'full' and region_id == 53 and weekday == 0").iloc[0]
        self.assertEqual(example.observed_days, 22)
        self.assertEqual(example.orders, 1413)
        self.assertEqual(example.daily_median, 74)
        self.assertEqual(example.daily_q1, 24)
        self.assertEqual(example.daily_q3, 91)
        self.assertEqual(example.daily_iqr, 67)

    def test_deviations_and_correlations(self):
        deviations = self.tables["regional_daily_deviations.csv"]
        self.assertEqual(len(deviations), 1072)
        self.assertTrue(deviations.loc[~deviations.city_observed, "deviation"].isna().all())
        day = deviations.query("period == 'full' and region_id == 53")
        day = day.loc[day[DATE].eq(pd.Timestamp("2022-08-08"))].iloc[0]
        self.assertEqual((day.demand, day.weekday_median, day.deviation), (94, 74, 20))
        corr = self.tables["regional_weekday_correlations.csv"]
        self.assertEqual(len(corr), 12)
        self.assertTrue(corr.query("period == 'full'").paired_days.eq(163).all())
        self.assertTrue(corr.query("period == 'stable'").paired_days.eq(98).all())
        self.assertTrue(corr.raw_status.eq("ok").all())
        self.assertTrue(corr.adjusted_status.eq("ok").all())
        self.assertTrue(corr.delta_r.abs().lt(0.012).all())
        pair = corr.query("region_a == 31 and region_b == 165").set_index("period")
        self.assertAlmostEqual(pair.loc["full", "pearson_adjusted"], 0.539348, places=6)
        self.assertAlmostEqual(pair.loc["stable", "pearson_raw"], 0.251825, places=6)
        self.assertAlmostEqual(pair.loc["stable", "pearson_adjusted"], 0.240078, places=6)
