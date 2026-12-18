"""Build a separate, pseudonymized delivery sequence export for the local Atlas."""

import csv
import json
import secrets
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def build_routes(rows):
    codes = {}
    days = {}
    for row in rows:
        courier = row["courier_id"].strip()
        if not courier:
            raise ValueError("Missing courier")
        if courier not in codes:
            code = secrets.token_hex(2).upper()
            while code in codes.values():
                code = secrets.token_hex(2).upper()
            codes[courier] = code
        timestamp = datetime.strptime("2022-" + row["delivery_time"], "%Y-%m-%d %H:%M:%S")
        lat, lng = float(row["lat"]), float(row["lng"])
        if not (-90 <= lat <= 90 and -180 <= lng <= 180):
            raise ValueError("Invalid destination")
        day = days.setdefault(timestamp.date().isoformat(), {})
        day.setdefault(codes[courier], []).append([
            timestamp.time().isoformat(), lat, lng, int(row["region_id"]), int(row["aoi_type"])
        ])
    for day in days.values():
        for stops in day.values():
            stops.sort(key=lambda stop: stop[0])
            if len({stop[0] for stop in stops}) != len(stops):
                raise ValueError("Ambiguous delivery sequence")
    return {"version": 1, "fields": ["time", "lat", "lng", "region", "aoi"], "days": days}


if __name__ == "__main__":
    with (ROOT / "data/raw/delivery_jl.csv").open(encoding="utf-8-sig", newline="") as source:
        routes = build_routes(csv.DictReader(source))
    target = ROOT / "demo/data/delivery_routes.json"
    target.write_text(json.dumps(routes, separators=(",", ":"), sort_keys=True), encoding="utf-8")
