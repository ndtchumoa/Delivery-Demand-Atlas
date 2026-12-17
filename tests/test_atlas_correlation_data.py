import copy
import json
import unittest

from src.atlas_correlation_data import ANALYSIS_DIR, OUTPUT_PATH, buildCorrelationData, readRows


class AtlasCorrelationDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.correlations = readRows(ANALYSIS_DIR / "regional_weekday_correlations.csv")
        cls.deviations = readRows(ANALYSIS_DIR / "regional_daily_deviations.csv")
        cls.data = buildCorrelationData(cls.correlations, cls.deviations)

    def test_export_matches_all_official_coefficients(self):
        self.assertEqual(self.data["region_ids"], [31, 53, 129, 165])
        self.assertEqual(self.data["scope"], "all_recorded_orders")
        for row in self.correlations:
            period = self.data["periods"][row["period"]]
            pair = next(p for p in period["pairs"]
                        if (p["region_a"], p["region_b"]) == (int(row["region_a"]), int(row["region_b"])))
            self.assertEqual(pair["paired_days"], int(row["paired_days"]))
            for field in ["pearson_raw", "pearson_adjusted", "delta_r"]:
                self.assertEqual(pair[field], float(row[field]))
            for field in ["raw_status", "adjusted_status"]:
                self.assertEqual(pair[field], row[field])
        self.assertEqual(sum(len(p["pairs"]) for p in self.data["periods"].values()), 12)
        self.assertEqual(json.loads(OUTPUT_PATH.read_text(encoding="utf-8")), self.data)

    def test_export_preserves_both_period_calendars_and_missing_days(self):
        full = self.data["periods"]["full"]
        stable = self.data["periods"]["stable"]
        self.assertEqual((full["start"], full["end"], len(full["series"])),
                         ("2022-05-12", "2022-10-28", 170))
        self.assertEqual((stable["start"], stable["end"], len(stable["series"])),
                         ("2022-06-27", "2022-10-02", 98))
        self.assertEqual(sum(all(v is None for v in row[1]) for row in full["series"]), 7)
        self.assertEqual(sum(all(v is None for v in row[2]) for row in full["series"]), 7)
        full_first = full["series"][0]
        self.assertEqual(full_first[1][0], 0)
        self.assertEqual(full_first[2][0], -47.0)

    def test_undefined_coefficient_has_null_and_reason(self):
        rows = copy.deepcopy(self.correlations)
        rows[0]["pearson_adjusted"] = ""
        rows[0]["adjusted_status"] = "constant_series"
        rows[0]["delta_r"] = ""
        data = buildCorrelationData(rows, self.deviations)
        pair = data["periods"]["full"]["pairs"][0]
        self.assertIsNone(pair["pearson_adjusted"])
        self.assertEqual(pair["adjusted_status"], "constant_series")
        self.assertIsNone(pair["delta_r"])

    def test_rejects_mismatched_paired_days_or_missing_pair(self):
        rows = copy.deepcopy(self.correlations)
        rows[0]["paired_days"] = "162"
        with self.assertRaisesRegex(ValueError, "Paired-day count"):
            buildCorrelationData(rows, self.deviations)
        with self.assertRaisesRegex(ValueError, "Missing pairs"):
            buildCorrelationData(self.correlations[1:], self.deviations)

    def test_rejects_incomplete_panel(self):
        with self.assertRaisesRegex(ValueError, "Incomplete calendar"):
            buildCorrelationData(self.correlations, self.deviations[1:])
