"""Export only destination and filter fields for point KDE."""
import csv
import json
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    days = {}
    with (ROOT / "data/raw/delivery_jl.csv").open(encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            day = datetime.strptime("2022-" + row["accept_time"], "%Y-%m-%d %H:%M:%S").date()
            lat, lng = float(row["lat"]), float(row["lng"])
            if not (-90 < lat < 90 and -180 <= lng <= 180):
                raise ValueError("Invalid destination")
            days.setdefault(day.isoformat(), []).append(
                [lat, lng, int(row["region_id"]), int(row["aoi_type"])]
            )
    (ROOT / "demo/data/order_points.json").write_text(
        json.dumps(days, separators=(",", ":"), sort_keys=True), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
