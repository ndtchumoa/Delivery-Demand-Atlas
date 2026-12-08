import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from src.delivery_stops import readDeliveryStops, writeDeliveryStops


COLUMNS = "courier_id,delivery_time,delivery_gps_lat,delivery_gps_lng,ds\n"


class DeliveryStopsTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.source = self.root / "delivery_jl.csv"

    def test_completion_date_order_and_unmapped_gap(self):
        self.source.write_text(COLUMNS + (
            "5,06-02 11:00:00,43.9,126.6,0601\n"
            "5,06-02 10:00:00,0.001,0.002,0601\n"
            "6,06-02 10:00:00,43.8,126.7,0601\n"
            "5,06-01 12:00:00,43.7,126.5,0601\n"
            "5,06-02 09:00:00,43.8,126.5,0601\n"
        ), encoding="utf-8")
        routes = readDeliveryStops(self.source)
        self.assertEqual(list(routes), ["2022-06-01", "2022-06-02"])
        self.assertEqual(list(routes["2022-06-02"]), ["5", "6"])
        self.assertEqual(routes["2022-06-02"]["5"], [
            ("09:00:00", 43.8, 126.5), ("10:00:00", None, None), ("11:00:00", 43.9, 126.6),
        ])
        output = self.root / "data" / "delivery_stops.json"
        writeDeliveryStops(routes, output)
        self.assertIsNone(json.loads(output.read_text(encoding="utf-8"))["routes_by_date"]["2022-06-02"]["5"][1][1])

    def test_rejects_unparseable_completion_time(self):
        self.source.write_text(COLUMNS + "5,bad,43.9,126.6,0601\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Invalid delivery_time at CSV line 2"):
            readDeliveryStops(self.source)


if __name__ == "__main__":
    unittest.main()
