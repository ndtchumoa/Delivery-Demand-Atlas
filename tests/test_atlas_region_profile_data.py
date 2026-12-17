import copy
import json
import unittest

from src.atlas_region_profile_data import (
    ANALYSIS_DIR, OUTPUT_PATH, METRICS, buildRegionProfileData, readRows,
)


class AtlasRegionProfileDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.weekdays = readRows(ANALYSIS_DIR / "regional_weekday_summary.csv")
        cls.deviations = readRows(ANALYSIS_DIR / "regional_daily_deviations.csv")
        cls.data = buildRegionProfileData(cls.weekdays, cls.deviations)

    def test_all_official_weekday_rows_and_export(self):
        self.assertEqual(len(self.weekdays), 56)
        self.assertEqual(self.data["region_ids"], [31, 53, 129, 165])
        self.assertEqual(self.data["scope"], "all_recorded_orders")
        for row in self.weekdays:
            profile = self.data["periods"][row["period"]]["regions"][row["region_id"]]
            summary = profile["weekdays"][int(row["weekday"])]
            for field in METRICS:
                self.assertEqual(summary[field], float(row[field]))
            for field in ("calendar_days", "observed_days", "zero_days"):
                self.assertEqual(summary[field], int(row[field]))
        self.assertEqual(json.loads(OUTPUT_PATH.read_text(encoding="utf-8")), self.data)

    def test_all_daily_rows_and_flags_match_csv(self):
        self.assertEqual(len(self.deviations), 1072)
        for row in self.deviations:
            profile = self.data["periods"][row["period"]]["regions"][row["region_id"]]
            day = next(day for day in profile["daily"] if day["date"] == row["ds_date"])
            for key in ("demand", "weekday_median", "deviation"):
                self.assertEqual(day[key], float(row[key]) if row[key] else None)
            for key in ("city_observed", "zero_assumed"):
                self.assertEqual(day[key], row[key] == "True")
        full = self.data["periods"]["full"]["regions"].values()
        self.assertEqual(sum(not row["city_observed"] for p in full for row in p["daily"]), 28)
        self.assertEqual(sum(row["zero_assumed"] for p in full for row in p["daily"]), 38)

    def test_acceptance_examples_and_period_specific_median(self):
        periods = self.data["periods"]
        full = periods["full"]["regions"]["53"]
        stable = periods["stable"]["regions"]["53"]
        self.assertEqual((len(full["daily"]), len(stable["daily"])), (170, 98))
        for profile, median, deviation in ((full, 74, 20), (stable, 78.5, 15.5)):
            row = next(r for r in profile["daily"] if r["date"] == "2022-08-08")
            self.assertEqual((row["demand"], row["weekday_median"], row["deviation"]), (94, median, deviation))
        missing = next(r for r in full["daily"] if r["date"] == "2022-06-20")
        self.assertEqual((missing["demand"], missing["deviation"], missing["city_observed"], missing["zero_assumed"]),
                         (None, None, False, False))
        zero = periods["full"]["regions"]["31"]["daily"][0]
        self.assertEqual((zero["demand"], zero["weekday_median"], zero["deviation"], zero["zero_assumed"]), (0, 47, -47, True))

    def test_rejects_missing_weekday_or_corrupted_daily_record(self):
        with self.assertRaisesRegex(ValueError, "Incomplete weekdays"):
            buildRegionProfileData(self.weekdays[1:], self.deviations)
        rows = copy.deepcopy(self.deviations)
        rows[0]["zero_assumed"] = "False"
        with self.assertRaisesRegex(ValueError, "Invalid daily record"):
            buildRegionProfileData(self.weekdays, rows)
        rows = copy.deepcopy(self.deviations)
        rows[0]["weekday_median"] = "99"
        with self.assertRaisesRegex(ValueError, "Invalid daily record"):
            buildRegionProfileData(self.weekdays, rows)
        with self.assertRaisesRegex(ValueError, "Weekday counts disagree|Incomplete calendar"):
            buildRegionProfileData(self.weekdays, self.deviations[1:])
